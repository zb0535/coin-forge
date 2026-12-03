/**
 * 게임 로직 + HTTP 계층 테스트.
 * 실제 D1 대신 node:sqlite 기반 D1 호환 어댑터로 같은 SQL/배치를 실행한다.
 *   npm test
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { D1Shim } from './d1-shim.js';
import worker from '../src/index.js';
import * as G from '../src/game.js';
import * as C from '../src/catalog.js';
import { first, all, q, guardStmt } from '../src/db.js';

const SCHEMA = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8');

function makeEnv(cooldownMs = 0) {
  const db = new D1Shim();
  db.db.exec(SCHEMA);
  return { DB: db, PIN_PEPPER: 'test-pepper', ACTION_COOLDOWN_MS: String(cooldownMs) };
}

/** 배열을 순환하는 결정적 난수기 */
function rng(seq = [0.5]) {
  let i = 0;
  return {
    random() {
      const v = seq[i % seq.length];
      i += 1;
      return v;
    },
  };
}

const getUser = (env, id) => first(env, 'SELECT * FROM users WHERE id=?', id);
const getTool = (env, id) => first(env, 'SELECT * FROM tools WHERE id=?', id);

async function giveItem(env, userId, key, qty) {
  await q(env, 'INSERT INTO inventory(user_id, item_key, qty) VALUES(?,?,?) ON CONFLICT(user_id,item_key) DO UPDATE SET qty=qty+excluded.qty', userId, key, qty).run();
}

/** 도구 제작 레시피(대장장이 광석 + 타 직업 재료)를 그대로 채워 준다. */
async function giveCraftKit(env, userId, toolType) {
  for (const [key, qty] of Object.entries(C.CRAFT_RECIPES[toolType])) {
    await giveItem(env, userId, key, qty);
  }
}

async function newUser(env, nickname, job, now = 1_700_000_000_000) {
  const { token, user } = await G.register(env, { nickname, pin: '1234', job }, now);
  return { token, user };
}

/* ================================================================== 가입/로그인 */

test('가입하면 500코인과 직업 도구 +0을 받는다', async () => {
  const env = makeEnv();
  const { token, user } = await newUser(env, '대장이', 'blacksmith');
  assert.ok(token.length >= 24);
  assert.equal(user.coins, C.START_COINS);
  assert.equal(user.job, 'blacksmith');
  const tools = await all(env, 'SELECT * FROM tools WHERE owner_id=?', user.id);
  assert.equal(tools.length, 1);
  assert.equal(tools[0].tool_type, 'hammer');
  assert.equal(tools[0].level, 0);
  const session = await first(env, 'SELECT * FROM sessions WHERE token=?', token);
  assert.equal(session.user_id, user.id);
});

test('PIN이 맞아야 로그인되고, 틀리면 401', async () => {
  const env = makeEnv();
  await newUser(env, '낚시왕', 'fisher');
  const ok = await G.login(env, { nickname: '낚시왕', pin: '1234' }, 1_700_000_100_000);
  assert.equal(ok.user.job, 'fisher');
  await assert.rejects(
    () => G.login(env, { nickname: '낚시왕', pin: '9999' }, 1_700_000_100_000),
    (err) => err instanceof G.GameError && err.status === 401 && err.code === 'bad_credentials',
  );
  await assert.rejects(
    () => G.login(env, { nickname: '없는사람', pin: '1234' }, 1_700_000_100_000),
    (err) => err.status === 401,
  );
});

test('닉네임 중복·형식·PIN 검증', async () => {
  const env = makeEnv();
  await newUser(env, '중복이', 'farmer');
  await assert.rejects(() => newUser(env, '중복이', 'warrior'), (e) => e.code === 'nickname_taken' && e.status === 409);
  await assert.rejects(() => newUser(env, '가', 'warrior'), (e) => e.code === 'bad_nickname');
  await assert.rejects(() => newUser(env, '공백 닉', 'warrior'), (e) => e.code === 'bad_nickname');
  await assert.rejects(
    () => G.register(env, { nickname: '핀오류', pin: '12a4', job: 'warrior' }, 1),
    (e) => e.code === 'bad_pin',
  );
  await assert.rejects(
    () => G.register(env, { nickname: '직업오류', pin: '1234', job: 'mage' }, 1),
    (e) => e.code === 'bad_job',
  );
});

/* ================================================================== 직업별 순환 자원 */

test('가입·전직할 때 직업별 스타터 키트를 5개씩 준다', async () => {
  const env = makeEnv();
  const kit = async (userId, key) => (await first(env, 'SELECT qty FROM inventory WHERE user_id=? AND item_key=?', userId, key) || {}).qty;
  const fisher = await newUser(env, '낚시왕', 'fisher');
  assert.equal(await kit(fisher.user.id, 'bait'), C.STARTER_SUPPLY_QTY);
  const farmer = await newUser(env, '수확왕', 'farmer');
  assert.equal(await kit(farmer.user.id, 'monster_dung'), C.STARTER_SUPPLY_QTY);
  const warrior = await newUser(env, '용사님', 'warrior');
  assert.equal(await kit(warrior.user.id, 'potion'), C.STARTER_SUPPLY_QTY);
  const smith = await newUser(env, '대장이', 'blacksmith');
  assert.equal((await all(env, 'SELECT * FROM inventory WHERE user_id=?', smith.user.id)).length, 0);

  await q(env, 'UPDATE users SET coins=2500 WHERE id=?', fisher.user.id).run();
  await G.changeJob(env, await getUser(env, fisher.user.id), 'warrior', 2000);
  assert.equal(await kit(fisher.user.id, 'potion'), C.STARTER_SUPPLY_QTY);
});

test('소모 자원이 없으면 활동이 차단된다', async () => {
  const env = makeEnv();
  const fisher = await newUser(env, '낚시왕', 'fisher');
  await q(env, "DELETE FROM inventory WHERE user_id=? AND item_key='bait'", fisher.user.id).run();
  await assert.rejects(
    () => G.doActivity(env, fisher.user, 1000, rng([0]), { hits: 3 }),
    (e) => e.code === 'not_enough_materials' && e.extra.item_key === 'bait' && /미끼/.test(e.message),
  );
  const farmer = await newUser(env, '수확왕', 'farmer');
  await q(env, "DELETE FROM inventory WHERE user_id=? AND item_key='monster_dung'", farmer.user.id).run();
  await assert.rejects(
    () => G.doActivity(env, farmer.user, 1000, rng([0]), {}),
    (e) => e.code === 'not_enough_materials' && e.extra.item_key === 'monster_dung' && /비료/.test(e.message),
  );
  const warrior = await newUser(env, '용사님', 'warrior');
  await q(env, "DELETE FROM inventory WHERE user_id=? AND item_key='potion'", warrior.user.id).run();
  await assert.rejects(
    () => G.doActivity(env, warrior.user, 1000, rng([0]), {}),
    (e) => e.code === 'not_enough_materials' && e.extra.item_key === 'potion' && /포션/.test(e.message),
  );
});

test('농부는 수확하며 미끼를 남기고, 밭 작물·미끼가 함께 들어온다', async () => {
  const env = makeEnv();
  const farmer = await newUser(env, '수확왕', 'farmer');
  const res = await G.doActivity(env, farmer.user, 1000, rng([0, 0.5, 0.1, 0.5]), {});
  assert.ok(res.returns.some((r) => r.key === 'wheat'));
  assert.ok(res.returns.some((r) => r.key === 'bait' && r.qty >= 1));
  assert.equal(res.supply.left, C.STARTER_SUPPLY_QTY - 1);
});

/* ================================================================== 직업별 미니게임 */

test('대장장이 타이밍 채굴 — perfect는 보너스, miss는 철 1개/빈손', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '광부', 'blacksmith');
  const keys = (res) => res.returns.map((r) => [r.key, r.qty]);

  const good = await G.doActivity(env, user, 1000, rng([0, 0]), { grade: 'good' });
  assert.equal(good.grade, 'good');
  assert.deepEqual(keys(good), [['stone', 1]]);

  const perfect = await G.doActivity(env, user, 2000, rng([0, 0, 0.1]), { grade: 'perfect' });
  assert.equal(perfect.grade, 'perfect');
  assert.deepEqual(keys(perfect), [['stone', 2], ['mithril', 1]]);

  const miss = await G.doActivity(env, user, 3000, rng([0, 0]), { grade: 'miss' });
  assert.deepEqual(keys(miss), [['iron', 1]]);

  // 빈 광맥에서 MISS면 아무것도 없다.
  const blank = await G.doActivity(env, user, 4000, rng([0.99]), { grade: 'miss' });
  assert.deepEqual(blank.returns, []);

  // 알 수 없는 판정은 good으로 처리한다.
  const fallback = await G.doActivity(env, user, 5000, rng([0, 0]), { grade: 'nope' });
  assert.equal(fallback.grade, 'good');
});

test('낚시꾼 줄다리기 — 3/3이면 대어 보너스, 0/3이면 놓친다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '낚시왕', 'fisher');
  const miss = await G.doActivity(env, user, 1000, rng([0.5]), { hits: 0 });
  assert.equal(miss.hits, 0);
  assert.equal(miss.missed, true);
  assert.deepEqual(miss.returns, []);
  assert.equal(miss.supply.left, C.STARTER_SUPPLY_QTY - 1);

  const big = await G.doActivity(env, user, 2000, rng([0.999, 0.5]), { hits: 3 });
  assert.equal(big.hits, 3);
  assert.equal(big.returns[0].key, 'treasure_box');
  assert.equal(big.returns[0].qty, 2); // 3/3 보너스 +1
});

test('용사 사냥은 포션을 1개 쓰고 배설물·전리품을 남긴다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '용사님', 'warrior');
  const before = await getUser(env, user.id);
  const res = await G.doActivity(env, user, 1000, rng([0.9, 0.5, 0.99, 0.99, 0.99, 0.99, 0.01, 0.5]), {});
  assert.equal(res.monster, '고블린');
  assert.ok(res.returns.some((r) => r.key === 'monster_dung' && r.qty === 1));
  assert.equal(res.supply.key, 'potion');
  assert.equal(res.supply.left, C.STARTER_SUPPLY_QTY - 1);
  assert.equal((await getUser(env, user.id)).coins, before.coins + res.coins);
});

test('농부만 포션을 양조한다 — 밀 2 + 호박 1 → 포션 2', async () => {
  const env = makeEnv();
  const fisher = await newUser(env, '낚시왕', 'fisher');
  await assert.rejects(
    () => G.craftPotion(env, fisher.user, 1000),
    (e) => e.code === 'not_farmer' && e.status === 403,
  );
  const farmer = await newUser(env, '수확왕', 'farmer');
  await giveItem(env, farmer.user.id, 'wheat', 2);
  await assert.rejects(
    () => G.craftPotion(env, farmer.user, 1000),
    (e) => e.code === 'not_enough_materials' && e.extra.item_key === 'pumpkin',
  );
  await giveItem(env, farmer.user.id, 'pumpkin', 1);
  const brewed = await G.craftPotion(env, await getUser(env, farmer.user.id), 1000);
  assert.equal(brewed.made, C.POTION_YIELD);
  const potion = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='potion'", farmer.user.id);
  assert.equal(potion.qty, C.POTION_YIELD);
  assert.equal((await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='wheat'", farmer.user.id)).qty, 0);
});

test('용사는 포션을 마셔 기절에서 즉시 회복한다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '용사님', 'warrior');
  const res = await G.drinkPotion(env, await getUser(env, user.id), 1000);
  assert.equal(res.left, C.STARTER_SUPPLY_QTY - 1);
  assert.equal((await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='potion'", user.id)).qty, 4);
  await q(env, "DELETE FROM inventory WHERE user_id=? AND item_key='potion'", user.id).run();
  await assert.rejects(
    async () => G.drinkPotion(env, await getUser(env, user.id), 2000),
    (e) => e.code === 'not_enough_materials' && e.extra.item_key === 'potion' && /포션/.test(e.message),
  );
  const fisher = await newUser(env, '낚시왕', 'fisher');
  await assert.rejects(
    () => G.drinkPotion(env, fisher.user, 1000),
    (e) => e.code === 'not_warrior' && e.status === 403,
  );
});

test('기존 계정도 처음 한 번은 직업 소모품을 받는다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '복귀자', 'fisher');
  await q(env, 'DELETE FROM inventory WHERE user_id=?', user.id).run();
  const me = await G.serializeUser(env, await getUser(env, user.id), 1000, 0);
  assert.equal(me.supply.key, 'bait');
  assert.equal(me.supply.qty, C.STARTER_SUPPLY_QTY);
  // 다 써서 0이 되면 다시 주지 않는다.
  await q(env, "UPDATE inventory SET qty=0 WHERE user_id=? AND item_key='bait'", user.id).run();
  const me2 = await G.serializeUser(env, await getUser(env, user.id), 2000, 0);
  assert.equal(me2.supply.qty, 0);
});

/* ================================================================== 농부 방치형 농장 */

test('농장: 심기 → 방치 → 수확, 밭 확장·작물 해금', async () => {
  const env = makeEnv();
  const farmer = await newUser(env, '농부장', 'farmer');
  await q(env, 'UPDATE users SET coins=2000 WHERE id=?', farmer.user.id).run();
  const me = () => getUser(env, farmer.user.id);

  // 처음 접근하면 farm 테이블이 자동 생성되고 기본 밭 2칸·밀만 해금된다.
  const farm = await G.farmState(env, await me(), 1000);
  assert.equal(farm.plots.length, C.FARM_START_PLOTS);
  assert.equal(farm.expand.plots, C.FARM_START_PLOTS + 1);
  assert.equal(farm.expand.cost, C.FARM_PLOT_COST[C.FARM_START_PLOTS + 1]);
  assert.deepEqual(farm.crops.filter((c) => c.unlocked).map((c) => c.key), ['wheat']);
  assert.equal(farm.dung, C.STARTER_SUPPLY_QTY);

  // 심기 — 비료 1개 소모, 15초 뒤 성숙
  const planted = await G.farmPlant(env, await me(), { plot: 0, crop: 'wheat' }, 1000);
  assert.equal(planted.ready_at, 1000 + C.FARM_CROPS.wheat.grow_sec * 1000);
  assert.equal((await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='monster_dung'", farmer.user.id)).qty, 4);
  await assert.rejects(
    async () => G.farmPlant(env, await me(), { plot: 0, crop: 'wheat' }, 1100),
    (e) => e.code === 'occupied',
  );
  await assert.rejects(
    async () => G.farmPlant(env, await me(), { plot: 1, crop: 'pumpkin' }, 1100),
    (e) => e.code === 'locked_crop',
  );

  // 아직 안 자랐다 → 시간이 지나면 수확 가능
  await assert.rejects(
    async () => G.farmHarvest(env, await me(), { plot: 0 }, 5000, rng([0, 0.5])),
    (e) => e.code === 'not_ready',
  );
  const waiting = await G.farmState(env, await me(), 5000);
  assert.equal(waiting.plots[0].ready, false);
  assert.ok(waiting.plots[0].remaining_ms > 0);
  const ripe = await G.farmState(env, await me(), 16000);
  assert.equal(ripe.plots[0].ready, true);

  const harvested = await G.farmHarvest(env, await me(), { plot: 0 }, 16000, rng([0.5, 0.1, 0.5]));
  assert.equal(harvested.harvested.length, 1);
  assert.equal(harvested.harvested[0].crop, 'wheat');
  assert.ok(harvested.bait >= 1);
  assert.equal((await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='wheat'", farmer.user.id)).qty, harvested.harvested[0].qty);
  assert.equal((await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='bait'", farmer.user.id)).qty, harvested.bait);

  // 밭 확장과 작물 해금은 코인을 쓴다.
  const expanded = await G.farmExpand(env, await me(), 17000);
  assert.equal(expanded.plots, 3);
  assert.equal((await me()).coins, 2000 - C.FARM_PLOT_COST[3]);
  const unlocked = await G.farmUnlock(env, await me(), 'pumpkin', 18000);
  assert.equal(unlocked.crop, 'pumpkin');
  assert.equal((await me()).coins, 2000 - C.FARM_PLOT_COST[3] - C.FARM_CROPS.pumpkin.unlock_cost);
  const after = await G.farmState(env, await me(), 19000);
  assert.deepEqual(after.crops.filter((c) => c.unlocked).map((c) => c.key), ['wheat', 'pumpkin']);
  await G.farmPlant(env, await me(), { plot: 1, crop: 'pumpkin' }, 19000);
  assert.equal((await G.farmState(env, await me(), 20000)).plots[1].crop, 'pumpkin');
});

test('농장은 농부만 가꿀 수 있고, 비료가 없으면 심을 수 없다', async () => {
  const env = makeEnv();
  const fisher = await newUser(env, '낚시왕', 'fisher');
  await assert.rejects(
    () => G.farmPlant(env, fisher.user, { plot: 0, crop: 'wheat' }, 1000),
    (e) => e.code === 'not_farmer' && e.status === 403,
  );
  const farmer = await newUser(env, '농부장', 'farmer');
  await q(env, "DELETE FROM inventory WHERE user_id=? AND item_key='monster_dung'", farmer.user.id).run();
  await assert.rejects(
    async () => G.farmPlant(env, await getUser(env, farmer.user.id), { plot: 0, crop: 'wheat' }, 1000),
    (e) => e.code === 'not_enough_materials' && e.extra.item_key === 'monster_dung',
  );
});

/* ================================================================== 활동 */

test('낚시하면 물고기가 가방에 들어온다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '낚시왕', 'fisher');
  const res = await G.doActivity(env, user, 1_700_000_000_000, rng([0.01, 0.5]), { hits: 2 });
  assert.equal(res.returns.length, 1);
  assert.equal(res.returns[0].key, 'carp');
  const carp = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='carp'", user.id);
  assert.ok(carp.qty >= 1);
  // 미끼 1개 소모
  assert.equal(res.supply.key, 'bait');
  assert.equal(res.supply.left, C.STARTER_SUPPLY_QTY - 1);
});

test('활동 쿨다운은 서버가 강제한다', async () => {
  const env = makeEnv(2000);
  const { user } = await newUser(env, '성급한손', 'fisher');
  const t = 1_700_000_000_000;
  await G.doActivity(env, user, t, rng([0.5, 0.5]));
  await assert.rejects(
    () => G.doActivity(env, { ...user, last_action: t }, t + 300, rng([0.5, 0.5])),
    (e) => e.code === 'cooldown' && e.status === 429 && e.extra.remaining > 1,
  );
  const ok = await G.doActivity(env, { ...user, last_action: t }, t + 2100, rng([0.5, 0.5]));
  assert.ok(ok.tool_level >= 0);
});

test('용사는 몬스터를 잡아 코인을 얻는다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '용사님', 'warrior');
  const res = await G.doActivity(env, user, 1_700_000_000_000, rng([0, 0.5, 0.99, 0.99]));
  assert.equal(res.monster, '슬라임');
  assert.equal(res.coins, 6);
  const fresh = await getUser(env, user.id);
  assert.equal(fresh.coins, C.START_COINS + 6);
});

test('도구 등급이 오르면 희귀 드랍 확률이 오른다', async () => {
  const low = C.activityPreview('fisher', 0);
  const high = C.activityPreview('fisher', 10);
  const find = (rows, name) => rows.find((r) => r.name === name).chance;
  assert.ok(find(high, '황금 잉어') > find(low, '황금 잉어'));
  assert.ok(find(high, '심해 참치') > find(low, '심해 참치'));
  const total = low.reduce((s, r) => s + r.chance, 0);
  assert.ok(Math.abs(total - 100) < 0.5, `확률 합 ${total}`);
});

/* ================================================================== 강화 */

test('강화 확률표는 합이 100이고 대장장이는 성공률 +10%p', () => {
  for (let level = 0; level < C.MAX_TOOL_LEVEL; level += 1) {
    const base = C.enhanceDistribution(level, 0);
    const smith = C.enhanceDistribution(level, C.enhanceBonus('blacksmith'));
    const sum = (d) => d.success + d.maintain + d.down + d.destroy;
    assert.ok(Math.abs(sum(base) - 100) < 0.05, `base ${level} sum ${sum(base)}`);
    assert.ok(Math.abs(sum(smith) - 100) < 0.05, `smith ${level} sum ${sum(smith)}`);
    assert.ok(smith.success >= base.success, '보너스는 성공률을 낮추지 않는다');
    if (base.success + 10 < 99) {
      assert.ok(Math.abs(smith.success - (base.success + 10)) < 0.15, `level ${level}`);
    } else {
      assert.equal(smith.success, 99);
    }
  }
});

test('강화 확률표는 요청한 수치대로이고 경계값에서 결과가 갈린다', () => {
  assert.deepEqual(C.ENHANCE_STEPS, {
    1: [40, 1, 80, 20, 0, 0],
    2: [80, 2, 70, 25, 5, 0],
    3: [150, 3, 60, 28, 10, 2],
    4: [260, 5, 50, 28, 17, 5],
    5: [420, 7, 40, 30, 22, 8],
    6: [650, 9, 30, 30, 28, 12],
    7: [950, 12, 22, 28, 33, 17],
    8: [1400, 16, 15, 25, 38, 22],
    9: [2000, 20, 10, 22, 40, 28],
    10: [3000, 25, 5, 20, 40, 35],
  });

  // +0 → +1: 대장장이는 80+10 = 90% 성공 경계
  assert.equal(C.rollEnhance(0, 10, rng([0.899])), 'success');
  assert.equal(C.rollEnhance(0, 10, rng([0.901])), 'maintain');
  // +9 → +10: 기본 5% 성공 / 25% 유지 / 65% 하락 / 100% 파괴 경계
  assert.equal(C.rollEnhance(9, 0, rng([0.049])), 'success');
  assert.equal(C.rollEnhance(9, 0, rng([0.05])), 'maintain');
  assert.equal(C.rollEnhance(9, 0, rng([0.26])), 'down');
  assert.equal(C.rollEnhance(9, 0, rng([0.66])), 'destroy');
  const smith10 = C.enhanceDistribution(9, 10);
  assert.ok(Math.abs(smith10.success - 15) < 0.15);
});

test('강화 성공 시 단계가 오르고 코인·강화석이 빠진다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '대장이', 'blacksmith');
  await G.shopBuy(env, user, 'stone', 2, 1_700_000_000_000);
  const tool = (await all(env, 'SELECT * FROM tools WHERE owner_id=?', user.id))[0];
  const fresh = await getUser(env, user.id);
  const before = fresh.coins;
  const res = await G.enhanceTool(env, fresh, tool.id, false, 1_700_000_000_000, rng([0]));
  assert.equal(res.outcome, 'success');
  assert.equal(res.to_level, 1);
  const after = await getUser(env, user.id);
  assert.equal(after.coins, before - 40);
  const stone = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='stone'", user.id);
  assert.equal(stone.qty, 1);
  assert.equal((await getTool(env, tool.id)).level, 1);
});

test('강화 파괴 시 +0으로 떨어지고, 부적을 쓰면 유지된다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '불운아', 'blacksmith');
  const tool = (await all(env, 'SELECT * FROM tools WHERE owner_id=?', user.id))[0];
  await q(env, 'UPDATE tools SET level=5 WHERE id=?', tool.id).run();
  await giveItem(env, user.id, 'stone', 20);
  // +5 → +6 망치는 다른 직업의 재료도 함께 든다.
  await giveItem(env, user.id, 'golden_carp', 2);
  await giveItem(env, user.id, 'golden_apple', 2);
  await giveItem(env, user.id, 'dragon_scale', 1);
  await q(env, 'UPDATE users SET coins=5000 WHERE id=?', user.id).run();

  let fresh = await getUser(env, user.id);
  const destroyed = await G.enhanceTool(env, fresh, tool.id, false, 1_700_000_000_000, rng([0.999999]));
  assert.equal(destroyed.outcome, 'destroy');
  assert.equal(destroyed.to_level, 0);

  await q(env, 'UPDATE tools SET level=5 WHERE id=?', tool.id).run();
  await giveItem(env, user.id, 'charm', 1);
  await giveItem(env, user.id, 'golden_carp', 2);
  await giveItem(env, user.id, 'golden_apple', 2);
  await giveItem(env, user.id, 'dragon_scale', 1);
  fresh = await getUser(env, user.id);
  const saved = await G.enhanceTool(env, fresh, tool.id, true, 1_700_000_100_000, rng([0.999999]));
  assert.equal(saved.outcome, 'maintain');
  assert.equal(saved.charm_used, true);
  assert.equal(saved.to_level, 5);
  const charm = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='charm'", user.id);
  assert.equal(charm.qty, 0);
});

test('강화 재료가 모자라면 거부되고 아무것도 빠지지 않는다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '가난한자', 'blacksmith');
  const tool = (await all(env, 'SELECT * FROM tools WHERE owner_id=?', user.id))[0];
  const before = await getUser(env, user.id);
  await assert.rejects(
    () => G.enhanceTool(env, before, tool.id, false, 1_700_000_000_000, rng([0])),
    (e) => e.code === 'not_enough_stones',
  );
  const after = await getUser(env, user.id);
  assert.equal(after.coins, before.coins);
  assert.equal((await getTool(env, tool.id)).level, 0);
});

test('+10에서는 더 강화할 수 없다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '만렙', 'blacksmith');
  const tool = (await all(env, 'SELECT * FROM tools WHERE owner_id=?', user.id))[0];
  await q(env, 'UPDATE tools SET level=10 WHERE id=?', tool.id).run();
  await giveItem(env, user.id, 'stone', 50);
  const fresh = await getUser(env, user.id);
  await assert.rejects(
    () => G.enhanceTool(env, fresh, tool.id, false, 1, rng([0])),
    (e) => e.code === 'max_level',
  );
});

test('대장장이 보너스가 실제 강화 확률에 반영된다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '장인', 'blacksmith');
  const fresh = await getUser(env, user.id);
  const me = await G.serializeUser(env, fresh, 1_700_000_000_000, 0);
  assert.equal(me.bonus, 10);
  assert.equal(me.tools[0].next.dist.success, C.enhanceDistribution(0, 10).success);
  assert.equal(me.tools[0].next.base_dist.success, 80);
});

/* ================================================================== 망치 타 직업 재료 */

test('망치는 +3강까지는 다른 직업 재료 없이 강화된다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '대장이', 'blacksmith');
  const tool = (await all(env, 'SELECT * FROM tools WHERE owner_id=?', user.id))[0];
  await q(env, 'UPDATE users SET coins=5000 WHERE id=?', user.id).run();
  await giveItem(env, user.id, 'stone', 50);

  for (let step = 0; step < 3; step += 1) {
    const fresh = await getUser(env, user.id);
    const before = await G.serializeUser(env, fresh, 1_700_000_000_000 + step, 0);
    const card = before.tools.find((t) => t.id === tool.id);
    assert.deepEqual(card.next.extra, [], `+${card.next.target}에는 추가 재료가 없다`);
    const res = await G.enhanceTool(env, fresh, tool.id, false, 1_700_000_000_000 + step, rng([0]));
    assert.equal(res.outcome, 'success');
    assert.deepEqual(res.cost.extra, {});
  }

  const after = await G.serializeUser(env, await getUser(env, user.id), 1_700_000_100_000, 0);
  const card = after.tools.find((t) => t.id === tool.id);
  assert.equal(card.level, 3);
  // 다음(+4)부터 낚시꾼·농부 자원을 요구한다.
  assert.deepEqual(card.next.extra.map((m) => [m.key, m.qty, m.job]), [
    ['salmon', 2, 'fisher'],
    ['pumpkin', 2, 'farmer'],
  ]);
  assert.deepEqual(card.next.extra.map((m) => m.have), [0, 0]);
});

test('망치 +4강에 타 직업 재료가 없으면 실패하고 아무것도 빠지지 않는다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '대장이', 'blacksmith');
  const tool = (await all(env, 'SELECT * FROM tools WHERE owner_id=?', user.id))[0];
  await q(env, 'UPDATE tools SET level=3 WHERE id=?', tool.id).run();
  await q(env, 'UPDATE users SET coins=5000 WHERE id=?', user.id).run();
  await giveItem(env, user.id, 'stone', 20);

  const before = await getUser(env, user.id);
  await assert.rejects(
    () => G.enhanceTool(env, before, tool.id, false, 1_700_000_000_000, rng([0])),
    (e) => e.code === 'not_enough_materials' && e.extra.item_key === 'salmon' && e.extra.need === 2,
  );
  const after = await getUser(env, user.id);
  const stone = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='stone'", user.id);
  assert.equal(after.coins, before.coins);
  assert.equal(stone.qty, 20);
  assert.equal((await getTool(env, tool.id)).level, 3);

  // 한 가지만 있어도 거부된다.
  await giveItem(env, user.id, 'salmon', 2);
  const halfReady = await getUser(env, user.id);
  await assert.rejects(
    () => G.enhanceTool(env, halfReady, tool.id, false, 1_700_000_000_100, rng([0])),
    (e) => e.code === 'not_enough_materials' && e.extra.item_key === 'pumpkin',
  );
  const salmon = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='salmon'", user.id);
  assert.equal(salmon.qty, 2);
  assert.equal((await getUser(env, user.id)).coins, before.coins);
});

test('타 직업 재료를 갖추면 망치 강화가 차감·성공한다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '대장이', 'blacksmith');
  const tool = (await all(env, 'SELECT * FROM tools WHERE owner_id=?', user.id))[0];
  await q(env, 'UPDATE tools SET level=3 WHERE id=?', tool.id).run();
  await q(env, 'UPDATE users SET coins=5000 WHERE id=?', user.id).run();
  await giveItem(env, user.id, 'stone', 20);
  await giveItem(env, user.id, 'salmon', 3);
  await giveItem(env, user.id, 'pumpkin', 2);

  const before = await getUser(env, user.id);
  const res = await G.enhanceTool(env, before, tool.id, false, 1_700_000_000_000, rng([0]));
  assert.equal(res.outcome, 'success');
  assert.equal(res.to_level, 4);
  assert.deepEqual(res.cost.extra, { salmon: 2, pumpkin: 2 });

  const after = await getUser(env, user.id);
  assert.equal(after.coins, before.coins - C.ENHANCE_STEPS[4][0]);
  const rows = await all(env, 'SELECT item_key, qty FROM inventory WHERE user_id=? ORDER BY item_key', user.id);
  const inv = Object.fromEntries(rows.map((r) => [r.item_key, r.qty]));
  assert.equal(inv.stone, 20 - C.ENHANCE_STEPS[4][1]);
  assert.equal(inv.salmon, 1);
  assert.equal(inv.pumpkin, 0);
  assert.equal((await getTool(env, tool.id)).level, 4);
});

test('강화는 대장장이만 할 수 있다 — 낚시꾼·농부·용사는 403', async () => {
  const env = makeEnv();
  const cases = [
    ['낚시왕', 'fisher'],
    ['수확왕', 'farmer'],
    ['용사님', 'warrior'],
  ];
  for (const [nick, job] of cases) {
    const { user } = await newUser(env, nick, job);
    const tool = (await all(env, 'SELECT * FROM tools WHERE owner_id=?', user.id))[0];
    await q(env, 'UPDATE users SET coins=5000 WHERE id=?', user.id).run();
    await giveItem(env, user.id, 'stone', 10);
    const fresh = await getUser(env, user.id);
    await assert.rejects(
      () => G.enhanceTool(env, fresh, tool.id, false, 1_700_000_000_000, rng([0])),
      (e) => e instanceof G.GameError && e.status === 403 && e.code === 'forbidden' && /대장장이만/.test(e.message),
      `${job}는 강화할 수 없다`,
    );
    assert.equal((await getTool(env, tool.id)).level, 0);
    assert.equal((await getUser(env, user.id)).coins, 5000);
  }
});

test('대장장이는 네 가지 도구 모두 +4강에 순환 재료를 요구한다', async () => {
  const cases = [
    { tool: 'hammer', reqs: { salmon: 2, pumpkin: 2 } },
    { tool: 'rod', reqs: { wheat: 3, iron: 2 } },
    { tool: 'hoe', reqs: { monster_bone: 2, iron: 2 } },
    { tool: 'sword', reqs: { carp: 3, iron: 2 } },
  ];
  for (const { tool: type, reqs } of cases) {
    const env = makeEnv();
    const { user } = await newUser(env, `장인_${type}`, 'blacksmith');
    if (type !== 'hammer') {
      await q(env, 'INSERT INTO tools(owner_id, tool_type, level, listed, created_at) VALUES(?,?,3,0,?)', user.id, type, 1_700_000_000_000).run();
    } else {
      await q(env, 'UPDATE tools SET level=3 WHERE owner_id=?', user.id).run();
    }
    const tool = await first(env, 'SELECT * FROM tools WHERE owner_id=? AND tool_type=?', user.id, type);
    await q(env, 'UPDATE users SET coins=5000 WHERE id=?', user.id).run();
    await giveItem(env, user.id, 'stone', 20);

    // 재료가 없으면 거부되고, 첫 번째 부족 재료를 알려 준다.
    const before = await getUser(env, user.id);
    const firstKey = Object.keys(reqs)[0];
    await assert.rejects(
      () => G.enhanceTool(env, before, tool.id, false, 1_700_000_000_000, rng([0])),
      (e) => e.code === 'not_enough_materials' && e.extra.item_key === firstKey,
      `${type} +4는 ${firstKey}가 필요하다`,
    );
    assert.equal((await getTool(env, tool.id)).level, 3);
    const stoneAfter = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='stone'", user.id);
    assert.equal(stoneAfter.qty, 20);

    // 재료를 갖추면 차감하고 강화된다.
    for (const [key, qty] of Object.entries(reqs)) await giveItem(env, user.id, key, qty);
    const ready = await G.serializeUser(env, await getUser(env, user.id), 1_700_000_000_100, 0);
    const card = ready.tools.find((t) => t.id === tool.id);
    assert.deepEqual(card.next.extra.map((m) => [m.key, m.qty]), Object.entries(reqs));
    assert.deepEqual(card.next.extra.map((m) => m.have), Object.values(reqs));

    const res = await G.enhanceTool(env, await getUser(env, user.id), tool.id, false, 1_700_000_000_200, rng([0]));
    assert.equal(res.outcome, 'success');
    assert.equal(res.to_level, 4);
    assert.deepEqual(res.cost.extra, reqs);
    for (const key of Object.keys(reqs)) {
      const row = await first(env, 'SELECT qty FROM inventory WHERE user_id=? AND item_key=?', user.id, key);
      assert.equal(row.qty, 0, `${type} +4에서 ${key}가 차감된다`);
    }
    assert.equal((await getTool(env, tool.id)).level, 4);
  }
});

test('대장장이는 낚싯대 +6강에도 재료를 요구하고, 높은 단계일수록 더 많이 든다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '대장이', 'blacksmith');
  await q(env, 'INSERT INTO tools(owner_id, tool_type, level, listed, created_at) VALUES(?,?,6,0,?)', user.id, 'rod', 1).run();
  const rod = await first(env, "SELECT * FROM tools WHERE owner_id=? AND tool_type='rod'", user.id);
  await q(env, 'UPDATE users SET coins=20000 WHERE id=?', user.id).run();
  await giveItem(env, user.id, 'stone', 50);
  const fresh = await getUser(env, user.id);
  const me = await G.serializeUser(env, fresh, 1_700_000_000_000, 0);
  const card = me.tools.find((t) => t.id === rod.id);
  assert.equal(card.next.target, 7);
  assert.deepEqual(card.next.extra.map((m) => [m.key, m.qty, m.job]), [
    ['golden_apple', 2, 'farmer'],
    ['mithril', 2, 'blacksmith'],
  ]);
  await assert.rejects(
    () => G.enhanceTool(env, fresh, rod.id, false, 1_700_000_000_000, rng([0])),
    (e) => e.code === 'not_enough_materials' && e.extra.item_key === 'golden_apple' && e.extra.need === 2,
  );
});

test('강화 확률표 응답에 도구별 추가 재료가 실린다', async () => {
  const env = makeEnv();
  const table = await G.enhanceTable(env);
  assert.deepEqual(table[3].extra, []);
  assert.deepEqual(table[4].extra.map((m) => [m.key, m.qty]), [['salmon', 2], ['pumpkin', 2]]);
  assert.deepEqual(table[10].extra.map((m) => [m.key, m.qty]), [
    ['deep_tuna', 4],
    ['mandrake', 4],
    ['dragon_scale', 5],
  ]);
  assert.deepEqual(table[4].extras.rod.map((m) => [m.key, m.qty]), [['wheat', 3], ['iron', 2]]);
  assert.deepEqual(table[4].extras.hoe.map((m) => [m.key, m.qty]), [['monster_bone', 2], ['iron', 2]]);
  assert.deepEqual(table[4].extras.sword.map((m) => [m.key, m.qty]), [['carp', 3], ['iron', 2]]);
  assert.deepEqual(table[10].extras.hoe.map((m) => [m.key, m.qty]), [['dragon_scale', 5], ['mithril', 4]]);
  const cfg = G.publicConfig(0);
  assert.equal(cfg.groups.monster, '전리품');
  assert.deepEqual(cfg.enhance_steps[6].extra.map((m) => m.job), ['fisher', 'farmer', 'warrior']);
  assert.deepEqual(cfg.enhance_steps[6].extras.hoe.map((m) => m.job), ['warrior', 'warrior', 'blacksmith']);
  assert.equal(cfg.enhance_blacksmith_only, true);
});

test('용사는 슬라임·고블린에게서 마수 뼈를 드랍한다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '견습용사', 'warrior');
  // 슬라임 선택 → 코인 → 강화석/미스릴 실패 → 마수 뼈 판정(0.1 < 0.45)
  const res = await G.doActivity(env, user, 1_700_000_000_000, rng([0.1, 0.5, 0.99, 0.99, 0.1]));
  assert.equal(res.monster, '슬라임');
  assert.ok(res.returns.some((r) => r.key === 'monster_bone' && r.qty === 1));
  const bone = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='monster_bone'", user.id);
  assert.equal(bone.qty, 1);
  assert.equal(C.ITEMS.monster_bone.group, 'monster');
  assert.equal(C.GROUP_JOB.monster, 'warrior');

  // 판정이 높으면 나오지 않는다.
  const other = await newUser(env, '운없는용사', 'warrior');
  const none = await G.doActivity(env, other.user, 1_700_000_000_100, rng([0.1, 0.5, 0.99, 0.99, 0.9]));
  assert.equal(none.returns.some((r) => r.key === 'monster_bone'), false);
});

test('용사는 고블린 이상을 잡으면 용의 비늘을 드랍한다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '용사님', 'warrior');
  // 0.9 → 슬라임 무게(80)를 지나 고블린(20) 선택, 이후 코인·강화석·미스릴·비늘 판정
  const hunted = await G.doActivity(env, user, 1_700_000_000_000, rng([0.9, 0.5, 0.99, 0.99, 0.01]));
  assert.equal(hunted.monster, '고블린');
  assert.ok(hunted.returns.some((r) => r.key === 'dragon_scale' && r.qty === 1));
  const scale = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='dragon_scale'", user.id);
  assert.equal(scale.qty, 1);

  // 슬라임에게서는 나오지 않는다.
  const other = await newUser(env, '견습생', 'warrior');
  const slime = await G.doActivity(env, other.user, 1_700_000_000_100, rng([0.1, 0.5, 0.99, 0.99]));
  assert.equal(slime.monster, '슬라임');
  assert.equal(slime.returns.some((r) => r.key === 'dragon_scale'), false);
});

/* ================================================================== 장터 */

test('장터 등록 → 구매가 코인/아이템을 원자적으로 옮긴다', async () => {
  const env = makeEnv();
  const seller = await newUser(env, '장사꾼', 'blacksmith');
  const buyer = await newUser(env, '손님', 'fisher');
  await giveItem(env, seller.user.id, 'stone', 5);

  const listing = await G.marketList(env, seller.user, { kind: 'item', item_key: 'stone', qty: 2, price: 45 }, 1_700_000_000_000);
  assert.equal(listing.name, '강화석');
  assert.equal(listing.qty, 2);
  const invAfterList = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='stone'", seller.user.id);
  assert.equal(invAfterList.qty, 3);

  const freshBuyer = await getUser(env, buyer.user.id);
  const res = await G.marketBuy(env, freshBuyer, listing.id, 1_700_000_100_000);
  assert.equal(res.paid, 45);
  assert.equal(res.coins, C.START_COINS - 45);

  const sellerAfter = await getUser(env, seller.user.id);
  assert.equal(sellerAfter.coins, C.START_COINS + 45);
  const buyerStone = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='stone'", buyer.user.id);
  assert.equal(buyerStone.qty, 2);
  const sold = await first(env, 'SELECT * FROM market_listings WHERE id=?', listing.id);
  assert.equal(sold.status, 'sold');
  const trades = await all(env, 'SELECT * FROM trades WHERE listing_id=?', listing.id);
  assert.equal(trades.length, 1);
  assert.equal(trades[0].price, 45);
});

test('이미 팔린 매물은 두 번 살 수 없다 (중복 결제 차단)', async () => {
  const env = makeEnv();
  const seller = await newUser(env, '장사꾼', 'blacksmith');
  await newUser(env, '손님', 'fisher');
  const second = await newUser(env, '손님2', 'farmer');
  await giveItem(env, seller.user.id, 'stone', 4);
  const listing = await G.marketList(env, seller.user, { kind: 'item', item_key: 'stone', qty: 1, price: 10 }, 1000);

  const secondFresh = await getUser(env, second.user.id);
  await G.marketBuy(env, secondFresh, listing.id, 1100);
  const secondAgain = await getUser(env, second.user.id);
  await assert.rejects(
    () => G.marketBuy(env, secondAgain, listing.id, 1200),
    (e) => e.code === 'closed' && e.status === 409,
  );
  const buyer = await getUser(env, second.user.id);
  assert.equal(buyer.coins, C.START_COINS - 10);
  const sellerRow = await getUser(env, seller.user.id);
  assert.equal(sellerRow.coins, C.START_COINS + 10);
});

test('코인이 모자라면 구매가 통째로 롤백된다', async () => {
  const env = makeEnv();
  const seller = await newUser(env, '장사꾼', 'blacksmith');
  const buyer = await newUser(env, '가난뱅이', 'fisher');
  await q(env, 'UPDATE users SET coins=10 WHERE id=?', buyer.user.id).run();
  await giveItem(env, seller.user.id, 'stone', 2);
  const listing = await G.marketList(env, seller.user, { kind: 'item', item_key: 'stone', qty: 1, price: 500 }, 1000);

  await assert.rejects(
    () => G.marketBuy(env, { ...buyer.user, coins: 10 }, listing.id, 1100),
    (e) => e.code === 'not_enough_coins',
  );
  const row = await first(env, 'SELECT * FROM market_listings WHERE id=?', listing.id);
  assert.equal(row.status, 'open');
  const buyerStone = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='stone'", buyer.user.id);
  assert.equal(buyerStone, null);
  const sellerRow = await getUser(env, seller.user.id);
  assert.equal(sellerRow.coins, C.START_COINS);
});

test('tx_guard가 실패하면 배치 전체가 롤백된다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '실험체', 'fisher');
  const before = await getUser(env, user.id);
  await assert.rejects(
    () =>
      env.DB.batch([
        q(env, 'UPDATE users SET coins=coins-? WHERE id=?', before.coins + 1, user.id),
        guardStmt(env, '(SELECT coins FROM users WHERE id=?) >= 0', [user.id]),
      ]),
    /tx_guard|CHECK/,
  );
  const after = await getUser(env, user.id);
  assert.equal(after.coins, before.coins);
});

test('내 매물은 사거나 취소할 수 있고, 취소하면 돌아온다', async () => {
  const env = makeEnv();
  const me = await newUser(env, '혼자놀기', 'blacksmith');
  await giveItem(env, me.user.id, 'iron', 3);
  const listing = await G.marketList(env, me.user, { kind: 'item', item_key: 'iron', qty: 3, price: 60 }, 1000);
  const mine = await getUser(env, me.user.id);
  await assert.rejects(() => G.marketBuy(env, mine, listing.id, 1100), (e) => e.code === 'own_listing');

  await G.marketCancel(env, mine, listing.id, 1200);
  const row = await first(env, 'SELECT * FROM market_listings WHERE id=?', listing.id);
  assert.equal(row.status, 'cancelled');
  const inv = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='iron'", me.user.id);
  assert.equal(inv.qty, 3);
});

test('도구도 장터에서 등급 그대로 거래된다', async () => {
  const env = makeEnv();
  const smith = await newUser(env, '대장이', 'blacksmith');
  const fisher = await newUser(env, '낚시왕', 'fisher');
  await giveCraftKit(env, smith.user.id, 'rod');
  const crafted = await G.craft(env, await getUser(env, smith.user.id), 'rod', 1000);
  await q(env, 'UPDATE tools SET level=2 WHERE id=?', crafted.id).run();

  const listing = await G.marketList(env, await getUser(env, smith.user.id), { kind: 'tool', tool_id: crafted.id, price: 400 }, 1100);
  assert.equal(listing.name, '+2 낚싯대');
  const escrowed = await getTool(env, crafted.id);
  assert.equal(escrowed.listed, 1);
  assert.equal(escrowed.owner_id, smith.user.id);

  await G.marketBuy(env, await getUser(env, fisher.user.id), listing.id, 1200);
  const bought = await getTool(env, crafted.id);
  assert.equal(bought.owner_id, fisher.user.id);
  assert.equal(bought.listed, 0);
  const me = await G.serializeUser(env, await getUser(env, fisher.user.id), 1300, 0);
  assert.equal(me.equipped_level, 2);
});

test('이미 더 좋은 도구가 있으면 하위 도구 구매를 막는다', async () => {
  const env = makeEnv();
  const smith = await newUser(env, '대장이', 'blacksmith');
  const fisher = await newUser(env, '낚시왕', 'fisher');
  await giveCraftKit(env, smith.user.id, 'rod');
  const crafted = await G.craft(env, await getUser(env, smith.user.id), 'rod', 1000);
  const listing = await G.marketList(env, await getUser(env, smith.user.id), { kind: 'tool', tool_id: crafted.id, price: 500 }, 1100);
  await assert.rejects(
    () => G.marketBuy(env, { ...fisher.user, coins: 500 }, listing.id, 1200),
    (e) => e.code === 'already_better_tool',
  );
});

test('물고기·작물 전부 팔기에서 미끼는 빠진다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '낚시왕', 'fisher');
  await giveItem(env, user.id, 'carp', 3);
  const res = await G.shopSellAll(env, user, ['fish', 'crop'], 1000);
  assert.deepEqual(res.sold, { carp: 3 });
  assert.equal(res.earned, 18);
  const bait = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='bait'", user.id);
  assert.equal(bait.qty, C.STARTER_SUPPLY_QTY);
});

test('상점 구매는 대장장이만, 판매는 모든 직업이 할 수 있다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '상점주인', 'blacksmith');
  const bought = await G.shopBuy(env, user, 'stone', 2, 1000);
  assert.equal(bought.paid, 180);
  const afterBuy = await getUser(env, user.id);
  assert.equal(afterBuy.coins, C.START_COINS - 180);

  const sold = await G.shopSell(env, afterBuy, 'stone', 1, 1100);
  assert.equal(sold.earned, 30);
  const afterSell = await getUser(env, user.id);
  assert.equal(afterSell.coins, C.START_COINS - 150);

  await giveItem(env, user.id, 'carp', 3);
  const allSold = await G.shopSellAll(env, afterSell, ['fish', 'crop'], 1200);
  assert.equal(allSold.sold.carp, 3);
  assert.equal(allSold.earned, 18);

  // 대장장이가 아니면 상점 구매는 403으로 막히고, 코인·아이템은 그대로다.
  const fisher = await newUser(env, '낚시왕', 'fisher');
  await assert.rejects(
    () => G.shopBuy(env, fisher.user, 'stone', 2, 1300),
    (e) => e.code === 'forbidden' && e.status === 403,
  );
  await assert.rejects(
    () => G.shopBuy(env, fisher.user, 'tool_rod', 1, 1300),
    (e) => e.code === 'forbidden' && e.status === 403,
  );
  const fisherAfter = await getUser(env, fisher.user.id);
  assert.equal(fisherAfter.coins, C.START_COINS);
  const fisherStone = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='stone'", fisher.user.id);
  assert.equal(fisherStone, null);

  // 판매는 직업과 상관없이 된다.
  await giveItem(env, fisher.user.id, 'salmon', 2);
  const fisherSold = await G.shopSell(env, fisherAfter, 'salmon', 2, 1400);
  assert.equal(fisherSold.earned, 28);
  assert.equal((await getUser(env, fisher.user.id)).coins, C.START_COINS + 28);
});

test('도구 제작은 대장장이만, 다른 직업 재료까지 있어야 한다', async () => {
  const env = makeEnv();
  const fisher = await newUser(env, '낚시왕', 'fisher');
  await assert.rejects(
    () => G.craft(env, fisher.user, 'rod', 1000),
    (e) => e.code === 'not_blacksmith' && e.status === 403,
  );
  const smith = await newUser(env, '대장이', 'blacksmith');
  await assert.rejects(() => G.craft(env, smith.user, 'rod', 1000), (e) => e.code === 'not_enough_materials');
  // 광석만 있고 낚시꾼·농부·용사 재료가 없으면 거부된다.
  await giveItem(env, smith.user.id, 'iron', 3);
  await giveItem(env, smith.user.id, 'stone', 2);
  await assert.rejects(
    async () => G.craft(env, await getUser(env, smith.user.id), 'hoe', 1000),
    (e) => e.code === 'not_enough_materials' && e.extra.item_key === 'salmon' && e.extra.job === 'fisher',
  );
  await giveCraftKit(env, smith.user.id, 'hoe');
  const crafted = await G.craft(env, await getUser(env, smith.user.id), 'hoe', 1000);
  assert.equal(crafted.tool_type, 'hoe');
  assert.deepEqual(crafted.cost, { coins: C.CRAFT_COST_COINS, ...C.CRAFT_RECIPES.hoe });
  const fresh = await getUser(env, smith.user.id);
  assert.equal(fresh.coins, C.START_COINS - C.CRAFT_COST_COINS);
  assert.equal((await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='monster_dung'", smith.user.id)).qty, 0);
});

test('전직은 2000코드를 쓰고 직업을 바꾼다', async () => {
  const env = makeEnv();
  const { user } = await newUser(env, '전직생', 'fisher');
  await assert.rejects(() => G.changeJob(env, user, 'warrior', 1000), (e) => e.code === 'not_enough_coins');
  await q(env, 'UPDATE users SET coins=2500 WHERE id=?', user.id).run();
  const fresh = await getUser(env, user.id);
  const res = await G.changeJob(env, fresh, 'warrior', 1000);
  assert.equal(res.job, 'warrior');
  assert.equal((await getUser(env, user.id)).coins, 500);
});

/* ================================================================== 랭킹/접속 */

test('랭킹과 접속자 수를 계산한다', async () => {
  const env = makeEnv();
  const a = await newUser(env, '부자', 'blacksmith');
  await newUser(env, '보통', 'fisher');
  await q(env, 'UPDATE users SET coins=9999 WHERE id=?', a.user.id).run();
  const now = 1_700_000_000_000;
  await q(env, 'UPDATE users SET last_active=? WHERE id IN (?,?)', now, a.user.id, a.user.id).run();
  const board = await G.rankings(env, now);
  assert.equal(board.coins[0].nickname, '부자');
  assert.equal(board.coins[0].value, 9999);
  assert.equal(board.online, 2);
  assert.ok(board.enhance.length >= 2);
});

/* ================================================================== HTTP API */

function http(env, path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return worker.fetch(
    new Request(`https://coin-forge.test${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    env,
  );
}

test('HTTP: 가입 → 활동 → 강화 → 장터 전체 흐름', async () => {
  const env = makeEnv(0);
  const cfgRes = await http(env, '/api/config');
  assert.equal(cfgRes.status, 200);
  const cfg = await cfgRes.json();
  assert.ok(cfg.config.jobs.blacksmith);
  assert.equal(cfg.config.start_coins, 500);

  const reg = await http(env, '/api/register', { method: 'POST', body: { nickname: 'HTTP장인', pin: '1234', job: 'blacksmith' } });
  assert.equal(reg.status, 201);
  const { token, user } = await reg.json();
  assert.equal(user.coins, 500);

  const me = await http(env, '/api/me', { token });
  assert.equal(me.status, 200);
  assert.equal((await me.json()).user.nickname, 'HTTP장인');

  const act = await http(env, '/api/action', { method: 'POST', token, body: {} });
  assert.equal(act.status, 200);
  const actJson = await act.json();
  assert.ok(actJson.user.coins >= 500);

  await http(env, '/api/shop/buy', { method: 'POST', token, body: { sku: 'stone', qty: 2 } });
  const toolId = (await (await http(env, '/api/me', { token })).json()).user.tools[0].id;
  const enh = await http(env, '/api/enhance', { method: 'POST', token, body: { tool_id: toolId } });
  assert.equal(enh.status, 200);
  assert.ok(['success', 'maintain', 'down', 'destroy'].includes((await enh.json()).outcome));

  const market = await http(env, '/api/market', { token });
  assert.equal(market.status, 200);
  const mj = await market.json();
  assert.deepEqual(mj.listings, []);
  assert.equal(mj.max_listings, 8);
});

test('HTTP: 인증 없이 접근하면 401 JSON', async () => {
  const env = makeEnv();
  for (const [path, method] of [['/api/me', 'GET'], ['/api/action', 'POST'], ['/api/market', 'GET']]) {
    const res = await http(env, path, { method, body: method === 'POST' ? {} : undefined });
    assert.equal(res.status, 401);
    const body = await res.json();
    assert.equal(body.ok, false);
    assert.equal(body.error.code, 'unauthorized');
  }
});

test('HTTP: 없는 경로는 404 JSON', async () => {
  const env = makeEnv();
  const res = await http(env, '/api/nope');
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error.code, 'not_found');
});

test('HTTP: 닉네임 중복은 409', async () => {
  const env = makeEnv();
  await http(env, '/api/register', { method: 'POST', body: { nickname: '같은이름', pin: '1234', job: 'fisher' } });
  const res = await http(env, '/api/register', { method: 'POST', body: { nickname: '같은이름', pin: '1234', job: 'fisher' } });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).error.code, 'nickname_taken');
});

test('HTTP: 비대장장이 상점 구매는 403', async () => {
  const env = makeEnv(0);
  const reg = await http(env, '/api/register', { method: 'POST', body: { nickname: 'HTTP낚시', pin: '1234', job: 'fisher' } });
  const { token } = await reg.json();
  const res = await http(env, '/api/shop/buy', { method: 'POST', token, body: { sku: 'stone', qty: 1 } });
  assert.equal(res.status, 403);
  const body = await res.json();
  assert.equal(body.error.code, 'forbidden');
  assert.match(body.error.message, /대장장이만/);
  const me = await (await http(env, '/api/me', { token })).json();
  assert.equal(me.user.coins, C.START_COINS);
  assert.equal((await http(env, '/api/config')).status, 200);
  const cfg = await (await http(env, '/api/config')).json();
  assert.equal(cfg.config.shop.blacksmith_only, true);
});

test('HTTP: 비대장장이 강화는 403, 설정에 대장장이 전용임이 노출된다', async () => {
  const env = makeEnv(0);
  const reg = await http(env, '/api/register', { method: 'POST', body: { nickname: 'HTTP용사', pin: '1234', job: 'warrior' } });
  const { token, user } = await reg.json();
  const res = await http(env, '/api/enhance', { method: 'POST', token, body: { tool_id: user.tools[0].id } });
  assert.equal(res.status, 403);
  const body = await res.json();
  assert.equal(body.error.code, 'forbidden');
  assert.match(body.error.message, /대장장이만/);
  const cfg = await (await http(env, '/api/config')).json();
  assert.equal(cfg.config.enhance_blacksmith_only, true);
});

/* ================================================================== 의뢰 게시판 */

async function questCoins(env, id) {
  return (await getUser(env, id)).coins;
}

test('의뢰 등록: 의뢰금을 직접 정하고, 등록 시 코인이 예치된다', async () => {
  const env = makeEnv();
  const requester = await newUser(env, '의뢰왕', 'warrior');
  const quest = await G.createQuest(
    env,
    requester.user,
    { kind: 'item', item_key: 'carp', qty: 3, reward: 120, note: '회 한 접시' },
    1000,
  );
  assert.equal(quest.reward, 120);
  assert.equal(quest.status, 'open');
  assert.equal(quest.name, '잉어 3개');
  assert.equal(quest.requester, '의뢰왕');
  assert.equal(await questCoins(env, requester.user.id), C.START_COINS - 120);

  const cancelled = await G.cancelQuest(env, await getUser(env, requester.user.id), quest.id, 2000);
  assert.equal(cancelled.refund, 120);
  assert.equal(await questCoins(env, requester.user.id), C.START_COINS);
  assert.equal((await first(env, 'SELECT status FROM quests WHERE id=?', quest.id)).status, 'cancelled');
});

test('보상보다 코인이 적으면 의뢰를 올릴 수 없다', async () => {
  const env = makeEnv();
  const requester = await newUser(env, '가난한의뢰', 'farmer');
  await assert.rejects(
    () => G.createQuest(env, requester.user, { kind: 'item', item_key: 'wheat', qty: 1, reward: 99999 }, 1000),
    (e) => e.code === 'not_enough_coins',
  );
  assert.equal(await questCoins(env, requester.user.id), C.START_COINS);
});

test('납품 신청은 아이템을 보류만 하고, 승인해야 지급·정산된다', async () => {
  const env = makeEnv();
  const requester = await newUser(env, '의뢰왕', 'warrior');
  const worker = await newUser(env, '일꾼', 'fisher');
  await giveItem(env, worker.user.id, 'carp', 5);
  const quest = await G.createQuest(env, requester.user, { kind: 'item', item_key: 'carp', qty: 3, reward: 120 }, 1000);

  const board = await G.questBoard(env, await getUser(env, worker.user.id), 1100);
  const shown = board.quests.find((q) => q.id === quest.id);
  assert.equal(shown.can_deliver, true);
  assert.equal(shown.have, 5);

  const submitted = await G.deliverQuest(env, await getUser(env, worker.user.id), quest.id, null, 2000);
  assert.equal(submitted.status, 'pending_approval');

  // 신청 단계: 아이템은 보류, 아직 아무에게도 지급되지 않음
  const pendingQuest = await first(env, 'SELECT * FROM quests WHERE id=?', quest.id);
  assert.equal(pendingQuest.status, 'pending_approval');
  const workerCarp = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='carp'", worker.user.id);
  assert.equal(workerCarp.qty, 2);
  const requesterCarpPending = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='carp'", requester.user.id);
  assert.equal(requesterCarpPending, null);
  assert.equal(await questCoins(env, worker.user.id), C.START_COINS);
  assert.equal(await questCoins(env, requester.user.id), C.START_COINS - 120);

  // 의뢰자가 승인
  const approved = await G.approveQuest(env, await getUser(env, requester.user.id), quest.id, 3000);
  assert.equal(approved.status, 'completed');
  assert.equal(await questCoins(env, worker.user.id), C.START_COINS + 120);
  assert.equal(await questCoins(env, requester.user.id), C.START_COINS - 120);
  const received = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='carp'", requester.user.id);
  assert.equal(received.qty, 3);
  assert.equal((await first(env, 'SELECT status FROM quests WHERE id=?', quest.id)).status, 'completed');
  const delivery = await first(env, 'SELECT * FROM quest_deliveries WHERE quest_id=?', quest.id);
  assert.equal(delivery.status, 'approved');

  // 두 번 승인되지 않는다
  const requesterAgain = await getUser(env, requester.user.id);
  await assert.rejects(
    () => G.approveQuest(env, requesterAgain, quest.id, 3100),
    (e) => e.code === 'not_pending',
  );
  assert.equal(await questCoins(env, worker.user.id), C.START_COINS + 120);
});

test('거절하면 아이템이 신청자에게 돌아오고 의뢰는 다시 열린다', async () => {
  const env = makeEnv();
  const requester = await newUser(env, '의뢰왕', 'warrior');
  const worker = await newUser(env, '일꾼', 'fisher');
  await giveItem(env, worker.user.id, 'salmon', 4);
  const quest = await G.createQuest(env, requester.user, { kind: 'item', item_key: 'salmon', qty: 2, reward: 90 }, 1000);

  await G.deliverQuest(env, await getUser(env, worker.user.id), quest.id, null, 2000);
  const rejected = await G.rejectQuest(env, await getUser(env, requester.user.id), quest.id, 3000);
  assert.equal(rejected.status, 'open');

  const returned = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='salmon'", worker.user.id);
  assert.equal(returned.qty, 4);
  assert.equal(await questCoins(env, worker.user.id), C.START_COINS);
  assert.equal(await questCoins(env, requester.user.id), C.START_COINS - 90);
  const row = await first(env, 'SELECT status FROM quests WHERE id=?', quest.id);
  assert.equal(row.status, 'open');
  const delivery = await first(env, 'SELECT * FROM quest_deliveries WHERE quest_id=?', quest.id);
  assert.equal(delivery.status, 'rejected');
});

test('전체 흐름: 등록(금액 지정) → 신청 → 거절(반환·open) → 재신청 → 승인(정산)', async () => {
  const env = makeEnv();
  const requester = await newUser(env, '수집가', 'warrior');
  const worker = await newUser(env, '사냥꾼', 'fisher');
  await giveItem(env, worker.user.id, 'golden_carp', 3);

  const quest = await G.createQuest(env, requester.user, { kind: 'item', item_key: 'golden_carp', qty: 2, reward: 250 }, 1000);
  assert.equal(await questCoins(env, requester.user.id), C.START_COINS - 250);

  await G.deliverQuest(env, await getUser(env, worker.user.id), quest.id, null, 2000);
  await G.rejectQuest(env, await getUser(env, requester.user.id), quest.id, 3000);
  assert.equal((await first(env, 'SELECT status FROM quests WHERE id=?', quest.id)).status, 'open');
  assert.equal((await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='golden_carp'", worker.user.id)).qty, 3);

  await G.deliverQuest(env, await getUser(env, worker.user.id), quest.id, null, 4000);
  assert.equal((await first(env, 'SELECT status FROM quests WHERE id=?', quest.id)).status, 'pending_approval');

  const approved = await G.approveQuest(env, await getUser(env, requester.user.id), quest.id, 5000);
  assert.equal(approved.status, 'completed');
  assert.equal(await questCoins(env, worker.user.id), C.START_COINS + 250);
  assert.equal(await questCoins(env, requester.user.id), C.START_COINS - 250);
  assert.equal((await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='golden_carp'", requester.user.id)).qty, 2);
  assert.equal((await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='golden_carp'", worker.user.id)).qty, 1);
});

test('아이템이 모자라면 신청이 거부되고 아무것도 이동하지 않는다', async () => {
  const env = makeEnv();
  const requester = await newUser(env, '의뢰왕', 'warrior');
  const worker = await newUser(env, '일꾼', 'fisher');
  await giveItem(env, worker.user.id, 'carp', 1);
  const quest = await G.createQuest(env, requester.user, { kind: 'item', item_key: 'carp', qty: 3, reward: 120 }, 1000);
  await assert.rejects(
    () => G.deliverQuest(env, { ...worker.user, coins: 500 }, quest.id, null, 2000),
    (e) => e.code === 'not_enough_items',
  );
  assert.equal((await first(env, 'SELECT status FROM quests WHERE id=?', quest.id)).status, 'open');
  assert.equal(await questCoins(env, worker.user.id), C.START_COINS);
});

test('도구 의뢰: 신청 시 잠기고, 승인되면 의뢰자에게 넘어간다', async () => {
  const env = makeEnv();
  const requester = await newUser(env, '도구수집가', 'warrior');
  const smith = await newUser(env, '대장이', 'blacksmith');
  await giveCraftKit(env, smith.user.id, 'rod');
  await q(env, 'UPDATE users SET coins=3000 WHERE id=?', smith.user.id).run();
  const crafted = await G.craft(env, await getUser(env, smith.user.id), 'rod', 1000);
  await q(env, 'UPDATE tools SET level=2 WHERE id=?', crafted.id).run();

  const quest = await G.createQuest(
    env,
    requester.user,
    { kind: 'tool', tool_type: 'rod', min_level: 2, reward: 300, target_job: 'blacksmith' },
    1100,
  );
  assert.equal(quest.name, '+2 이상 낚싯대');
  assert.equal(quest.badge.job, 'blacksmith');

  const board = await G.questBoard(env, await getUser(env, smith.user.id), 1200);
  const shown = board.quests.find((q) => q.id === quest.id);
  assert.equal(shown.deliverable_tool_id, crafted.id);
  assert.equal(shown.can_deliver, true);

  await G.deliverQuest(env, await getUser(env, smith.user.id), quest.id, crafted.id, 1300);
  const escrowed = await getTool(env, crafted.id);
  assert.equal(escrowed.listed, 1);
  assert.equal(escrowed.owner_id, smith.user.id);

  await G.approveQuest(env, await getUser(env, requester.user.id), quest.id, 1400);
  const moved = await getTool(env, crafted.id);
  assert.equal(moved.owner_id, requester.user.id);
  assert.equal(moved.listed, 0);
  assert.equal(moved.level, 2);
});

test('수락(찜)한 의뢰는 다른 사람이 신청할 수 없고, 수락을 풀면 다시 열린다', async () => {
  const env = makeEnv();
  const requester = await newUser(env, '의뢰왕', 'warrior');
  const a = await newUser(env, '수락자A', 'fisher');
  const b = await newUser(env, '수락자B', 'fisher');
  await giveItem(env, a.user.id, 'salmon', 2);
  await giveItem(env, b.user.id, 'salmon', 2);
  const quest = await G.createQuest(env, requester.user, { kind: 'item', item_key: 'salmon', qty: 2, reward: 80 }, 1000);

  await G.claimQuest(env, a.user, quest.id, 1100);
  await assert.rejects(
    () => G.deliverQuest(env, { ...b.user, coins: 500 }, quest.id, null, 1200),
    (e) => e.code === 'claimed_by_other',
  );
  await assert.rejects(() => G.claimQuest(env, b.user, quest.id, 1300), (e) => e.code === 'closed');

  await G.releaseQuest(env, a.user, quest.id, 1400);
  assert.equal((await first(env, 'SELECT status FROM quests WHERE id=?', quest.id)).status, 'open');
  await G.deliverQuest(env, { ...b.user, coins: 500 }, quest.id, null, 1500);
  const approved = await G.approveQuest(env, await getUser(env, requester.user.id), quest.id, 1600);
  assert.equal(approved.status, 'completed');
});

test('승인 대기 중에는 의뢰를 취소할 수 없다', async () => {
  const env = makeEnv();
  const requester = await newUser(env, '의뢰왕', 'warrior');
  const worker = await newUser(env, '일꾼', 'fisher');
  await giveItem(env, worker.user.id, 'carp', 2);
  const quest = await G.createQuest(env, requester.user, { kind: 'item', item_key: 'carp', qty: 1, reward: 50 }, 1000);
  await G.deliverQuest(env, await getUser(env, worker.user.id), quest.id, null, 1100);
  const requesterFresh = await getUser(env, requester.user.id);
  await assert.rejects(
    () => G.cancelQuest(env, requesterFresh, quest.id, 1200),
    (e) => e.code === 'pending',
  );
});

test('의뢰 게시판 HTTP 흐름: 등록 → 신청 → 승인', async () => {
  const env = makeEnv(0);
  const regA = await http(env, '/api/register', { method: 'POST', body: { nickname: 'HTTP의뢰', pin: '1234', job: 'warrior' } });
  const a = await regA.json();
  const regB = await http(env, '/api/register', { method: 'POST', body: { nickname: 'HTTP일꾼', pin: '1234', job: 'fisher' } });
  const b = await regB.json();

  const created = await http(env, '/api/quests', {
    method: 'POST',
    token: a.token,
    body: { kind: 'item', item_key: 'carp', qty: 1, reward: 50 },
  });
  assert.equal(created.status, 201);
  const cj = await created.json();
  assert.equal(cj.user.coins, 450);

  const board = await http(env, '/api/quests', { token: b.token });
  const bj = await board.json();
  assert.equal(bj.quests.length, 1);
  assert.equal(bj.quests[0].can_deliver, false);

  const missing = await http(env, '/api/quests/deliver', { method: 'POST', token: b.token, body: { quest_id: cj.quest.id } });
  assert.equal(missing.status, 400);
  assert.equal((await missing.json()).error.code, 'not_enough_items');
});

test('HTTP: 망치 +4강은 타 직업 재료가 없으면 400, 갖추면 강화된다', async () => {
  const env = makeEnv(0);
  const reg = await http(env, '/api/register', { method: 'POST', body: { nickname: 'HTTP장인', pin: '1234', job: 'blacksmith' } });
  const { token, user } = await reg.json();
  await q(env, 'UPDATE users SET coins=5000 WHERE id=?', user.id).run();
  await giveItem(env, user.id, 'stone', 10);
  await q(env, 'UPDATE tools SET level=3 WHERE id=?', user.tools[0].id).run();

  const me = await (await http(env, '/api/me', { token })).json();
  const card = me.user.tools.find((t) => t.id === user.tools[0].id);
  assert.equal(card.next.target, 4);
  assert.deepEqual(card.next.extra.map((m) => [m.key, m.qty, m.have, m.job]), [
    ['salmon', 2, 0, 'fisher'],
    ['pumpkin', 2, 0, 'farmer'],
  ]);

  const blocked = await http(env, '/api/enhance', { method: 'POST', token, body: { tool_id: user.tools[0].id } });
  assert.equal(blocked.status, 400);
  const err = (await blocked.json()).error;
  assert.equal(err.code, 'not_enough_materials');
  assert.equal(err.item_key, 'salmon');
  const still = await (await http(env, '/api/me', { token })).json();
  assert.equal(still.user.tools.find((t) => t.id === user.tools[0].id).level, 3);
  assert.equal(still.user.coins, 5000);

  await giveItem(env, user.id, 'salmon', 2);
  await giveItem(env, user.id, 'pumpkin', 2);
  const ok = await http(env, '/api/enhance', { method: 'POST', token, body: { tool_id: user.tools[0].id } });
  assert.equal(ok.status, 200);
  const result = await ok.json();
  assert.deepEqual(result.cost.extra, { salmon: 2, pumpkin: 2 });
  const after = await (await http(env, '/api/me', { token })).json();
  assert.equal(after.user.inventory.some((i) => i.key === 'salmon'), false);
  const salmon = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='salmon'", user.id);
  const pumpkin = await first(env, "SELECT qty FROM inventory WHERE user_id=? AND item_key='pumpkin'", user.id);
  assert.equal(salmon.qty, 0);
  assert.equal(pumpkin.qty, 0);
});
