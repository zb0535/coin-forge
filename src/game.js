/**
 * 게임 서비스 로직 — 모든 코인/아이템 이동은 D1 batch(암묵적 트랜잭션) 안에서
 * tx_guard 조건과 함께 실행되어, 조건이 깨지면 통째로 롤백된다.
 */
import {
  START_COINS,
  JOB_CHANGE_COST,
  MAX_MARKET_LISTINGS,
  COOLDOWN_MS,
  MAX_TOOL_LEVEL,
  JOBS,
  TOOLS,
  ITEMS,
  TOOL_SHOP_PRICE,
  CRAFT_COST_COINS,
  CRAFT_RECIPES,
  POTION_RECIPE,
  POTION_YIELD,
  ACTIVITY_SUPPLY,
  ACTIVITY_SUPPLY_HINT,
  STARTER_SUPPLY_QTY,
  BAIT_DROP_CHANCE,
  DUNG_DROP_CHANCE,
  BONE_DROP_CHANCE,
  SCALE_DROP,
  MINING_GRADES,
  FISHING_ROUNDS,
  applyMiningGrade,
  fishingLevel,
  FARM_START_PLOTS,
  FARM_MAX_PLOTS,
  FARM_PLOT_COST,
  FARM_PLANT_DUNG,
  FARM_BAIT_CHANCE,
  FARM_CROPS,
  FARM_CROP_ORDER,
  MONSTER_HP,
  MONSTER_RISK,
  MONSTERS,
  WARRIOR_HP_BASE,
  WARRIOR_HP_PER_LEVEL,
  WARRIOR_COUNTER_EVERY,
  COUNTER_DAMAGE,
  STUN_MS,
  defaultRng,
  enhanceBonus,
  enhanceStep,
  enhanceExtraList,
  enhanceExtraByTool,
  enhanceDistribution,
  rollEnhance,
  rollActivity,
  activityPreview,
  equippedLevel,
  ENHANCE_STEPS,
  MAX_OPEN_QUESTS,
  QUEST_CLAIM_TTL_MS,
  QUEST_REWARD_MAX,
  QUEST_NOTE_MAX,
  GROUP_JOB,
  GROUPS,
  TUG_WINDOW_MS,
} from './catalog.js';
import {
  q,
  all,
  first,
  run,
  batch,
  guards,
  guardStmt,
  addItemStmt,
  itemQty,
  newToken,
  makePinRecord,
  verifyPin,
} from './db.js';
import { GameError } from './errors.js';
import {
  ensureRoomSchema,
  roomOf,
  roomBadgeOf,
  roomStatusOf,
  assertPlaying,
  checkPlaying,
  rebirthShape,
  rebirthRow,
  roomProgress,
} from './rooms.js';

export { GameError };

export const ONLINE_WINDOW_MS = 120_000;

/** 방 상태를 화면에 그대로 넘긴다(방 밖이면 null). */
function roomBadgeShape(row, viewerId) {
  if (!row) return null;
  return {
    id: row.id,
    code: row.code,
    status: row.status,
    round: row.round,
    pool: row.pool,
    is_host: row.host_id === viewerId,
    host_id: row.host_id,
    count: row.member_count,
    vote: row.vote_id
      ? {
          id: row.vote_id,
          status: row.vote_status,
          pool: row.vote_pool,
          yes: row.vote_yes,
          no: row.vote_no,
          total: row.member_count,
          my_choice: row.my_vote || null,
        }
      : null,
  };
}

export function cooldownMs(env) {
  const v = Number(env?.ACTION_COOLDOWN_MS);
  return Number.isFinite(v) && v >= 0 ? v : COOLDOWN_MS;
}

/* ------------------------------------------------------------------ 사용자 */

const NICK_RE = /^[0-9A-Za-z가-힣_-]{2,10}$/;

function validateNickname(nickname) {
  const nick = String(nickname || '').trim();
  if (nick.length < 2 || nick.length > 10) {
    throw new GameError('bad_nickname', '닉네임은 2~10자로 입력해 주세요.');
  }
  if (!NICK_RE.test(nick)) {
    throw new GameError('bad_nickname', '닉네임에는 한글·영문·숫자·_·-만 쓸 수 있습니다.');
  }
  return nick;
}

function validatePin(pin) {
  if (!/^\d{4}$/.test(String(pin || ''))) throw new GameError('bad_pin', 'PIN은 숫자 4자리입니다.');
  return String(pin);
}

export async function register(env, { nickname, pin, job }, now) {
  const nick = validateNickname(nickname);
  validatePin(pin);
  if (!JOBS[job]) throw new GameError('bad_job', '존재하지 않는 직업입니다.');

  const dup = await first(env, 'SELECT id FROM users WHERE nick_lower=?', nick.toLowerCase());
  if (dup) throw new GameError('nickname_taken', '이미 사용 중인 닉네임입니다.', 409);

  const { salt, hash } = await makePinRecord(pin, env.PIN_PEPPER || '');
  const starterKey = ACTIVITY_SUPPLY[job];
  const starterStmt = starterKey
    ? q(
        env,
        'INSERT INTO inventory(user_id, item_key, qty) SELECT id, ?, ? FROM users WHERE nick_lower=?',
        starterKey,
        STARTER_SUPPLY_QTY,
        nick.toLowerCase(),
      )
    : null;
  const statements = [
    q(
      env,
      'INSERT INTO users(nickname, nick_lower, pin_salt, pin_hash, job, coins, created_at, last_active, last_action) ' +
        'VALUES(?,?,?,?,?,?,?,?,0)',
      nick,
      nick.toLowerCase(),
      salt,
      hash,
      job,
      START_COINS,
      now,
      now,
    ),
    q(
      env,
      'INSERT INTO tools(owner_id, tool_type, level, listed, created_at) ' +
        'SELECT id, ?, 0, 0, ? FROM users WHERE nick_lower=?',
      JOBS[job].tool,
      now,
      nick.toLowerCase(),
    ),
  ];
  if (starterStmt) statements.push(starterStmt);
  try {
    await batch(env, statements);
  } catch (err) {
    if (/UNIQUE/i.test(String(err.message))) {
      throw new GameError('nickname_taken', '이미 사용 중인 닉네임입니다.', 409);
    }
    throw err;
  }
  const user = await first(env, 'SELECT * FROM users WHERE nick_lower=?', nick.toLowerCase());
  const token = await issueToken(env, user.id, now);
  return { token, user };
}

export async function login(env, { nickname, pin }, now) {
  const nick = String(nickname || '').trim().toLowerCase();
  const row = await first(env, 'SELECT * FROM users WHERE nick_lower=?', nick);
  const ok = row ? await verifyPin(String(pin || ''), row.pin_salt, row.pin_hash, env.PIN_PEPPER || '') : false;
  if (!ok) throw new GameError('bad_credentials', '닉네임 또는 PIN이 맞지 않습니다.', 401);
  const token = await issueToken(env, row.id, now);
  return { token, user: row };
}

export async function issueToken(env, userId, now) {
  const token = newToken();
  await batch(env, [
    q(env, 'INSERT INTO sessions(token, user_id, created_at) VALUES(?,?,?)', token, userId, now),
    q(env, 'UPDATE users SET last_active=? WHERE id=?', now, userId),
  ]);
  return token;
}

export async function userFromToken(env, token) {
  if (!token) return null;
  return first(
    env,
    'SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token=?',
    token,
  );
}

export async function revokeToken(env, token) {
  if (token) await run(env, 'DELETE FROM sessions WHERE token=?', token);
}

export async function touch(env, user, now) {
  if (now - (user.last_active || 0) > 15_000) {
    await run(env, 'UPDATE users SET last_active=? WHERE id=? AND last_active < ?', now, user.id, now - 15_000);
  }
}

/** 접속자는 같은 방 안에서만 센다(방 밖 유저는 방 밖끼리). */
function onlineScope(roomId, alias = '') {
  const prefix = alias ? `${alias}.` : '';
  if (roomId == null) {
    return { sql: `${prefix}id NOT IN (SELECT user_id FROM room_members)`, params: [] };
  }
  return { sql: `${prefix}id IN (SELECT user_id FROM room_members WHERE room_id = ?)`, params: [roomId] };
}

export async function onlineCount(env, now, roomId = null) {
  await ensureRoomSchema(env);
  const scope = onlineScope(roomId);
  const row = await first(
    env,
    `SELECT COUNT(*) AS n FROM users WHERE last_active >= ? AND ${scope.sql}`,
    now - ONLINE_WINDOW_MS,
    ...scope.params,
  );
  return row ? row.n : 0;
}

/**
 * 유저 한 명 기준 접속자 수 — 방 소속 조회(roomOf)와 합쳐 한 왕복으로 센다.
 * 방 안이면 같은 방, 방 밖이면 방 밖 유저끼리 센다(onlineCount와 같은 범위).
 */
export async function onlineCountForUser(env, now, userId) {
  await ensureRoomSchema(env);
  const row = await first(
    env,
    'SELECT COUNT(*) AS n FROM users u WHERE u.last_active >= ? AND CASE ' +
      'WHEN EXISTS(SELECT 1 FROM room_members WHERE user_id = ?) THEN ' +
      'u.id IN (SELECT user_id FROM room_members WHERE room_id = (SELECT room_id FROM room_members WHERE user_id = ?)) ' +
      'ELSE u.id NOT IN (SELECT user_id FROM room_members) END',
    now - ONLINE_WINDOW_MS,
    userId,
    userId,
  );
  return row ? row.n : 0;
}

export async function onlineUsers(env, now, roomId = null) {
  await ensureRoomSchema(env);
  const scope = onlineScope(roomId);
  const rows = await all(
    env,
    `SELECT nickname, job, coins, last_active, is_bot FROM users WHERE last_active >= ? AND ${scope.sql} ` +
      'ORDER BY last_active DESC LIMIT 30',
    now - ONLINE_WINDOW_MS,
    ...scope.params,
  );
  return rows.map((r) => ({
    nickname: r.nickname,
    job: r.job,
    job_name: JOBS[r.job].name,
    job_icon: JOBS[r.job].icon,
    coins: r.coins,
    is_bot: Number(r.is_bot || 0) === 1,
    last_seen: Math.round((now - r.last_active) / 100) / 10,
  }));
}

/* ------------------------------------------------------------------ 직렬화 */

function toolPayload(row, job, invMap, smithBonus = enhanceBonus('blacksmith')) {
  const level = row.level;
  const data = {
    id: row.id,
    tool_type: row.tool_type,
    name: TOOLS[row.tool_type].name,
    icon: TOOLS[row.tool_type].icon,
    level,
    equipped: TOOLS[row.tool_type].job === job,
    next: null,
  };
  if (level < MAX_TOOL_LEVEL) {
    const cost = enhanceStep(row.tool_type, level);
    data.next = {
      target: cost.target,
      coins: cost.coins,
      stones: cost.stones,
      extra: cost.extra.map((m) => ({ ...m, have: (invMap && invMap.get(m.key)) || 0 })),
      // 강화는 대장장이만 하므로, 화면에 보이는 확률도 대장장이 기준(+10%p + 환생 보너스)이다.
      dist: enhanceDistribution(level, smithBonus),
      base_dist: enhanceDistribution(level, 0),
    };
  }
  return data;
}

export async function serializeUser(env, user, now, cdMs = COOLDOWN_MS) {
  await ensureRoomSchema(env);
  // 순환 자원이 아예 없는 기존 계정(이번 업데이트 전 가입)에게는 한 번만 스타터 키트를 준다.
  // 다 써서 0이 된 경우는 행이 남아 있으므로 다시 지급되지 않는다.
  const starterKey = ACTIVITY_SUPPLY[user.job];
  // 방 배지·환생·도구·가방·스타터 확인·접속자 수는 서로 독립인 조회라 한 왕복으로 모은다.
  // (예전에는 스타터 → roomOf → rebirthOf 를 순차로 타고 그 뒤에 4개를 병렬로 돌렸다)
  const [rbRow, toolRows, invAll, badge, online] = await Promise.all([
    rebirthRow(env, user.id),
    all(env, 'SELECT * FROM tools WHERE owner_id=? AND listed=0 ORDER BY level DESC, id', user.id),
    all(env, 'SELECT item_key, qty FROM inventory WHERE user_id=? ORDER BY item_key', user.id),
    roomBadgeOf(env, user.id),
    onlineCountForUser(env, now, user.id),
  ]);
  const hasStarter = starterKey ? invAll.some((r) => r.item_key === starterKey) : true;
  const invRows = invAll.filter((r) => r.qty > 0);
  if (starterKey && !hasStarter) {
    await addItemStmt(env, user.id, starterKey, STARTER_SUPPLY_QTY).run();
    // 방금 넣은 스타터는 이번 응답에도 바로 반영한다.
    invRows.push({ item_key: starterKey, qty: STARTER_SUPPLY_QTY });
  }
  const rebirth = rebirthShape(rbRow, user.job);
  const effect = rebirth.effects;
  const smithBonus = enhanceBonus(user.job) + effect.enhance_bonus;
  const job = JOBS[user.job];
  const invMap = new Map(invRows.map((r) => [r.item_key, r.qty]));
  const supplyKey = ACTIVITY_SUPPLY[user.job] || null;
  const supply = supplyKey
    ? {
        key: supplyKey,
        name: ITEMS[supplyKey].name,
        icon: ITEMS[supplyKey].icon,
        qty: invMap.get(supplyKey) || 0,
        per_action: 1,
        hint: ACTIVITY_SUPPLY_HINT[supplyKey],
      }
    : null;
  const inventory = invRows
    .filter((r) => ITEMS[r.item_key])
    .map((r) => ({
      key: r.item_key,
      qty: r.qty,
      name: ITEMS[r.item_key].name,
      icon: ITEMS[r.item_key].icon,
      sell: ITEMS[r.item_key].sell || 0,
      buy: ITEMS[r.item_key].buy || null,
      group: ITEMS[r.item_key].group || 'material',
    }));
  const level = equippedLevel(toolRows, user.job);
  return {
    id: user.id,
    nickname: user.nickname,
    job: user.job,
    job_name: job.name,
    job_icon: job.icon,
    action: job.action,
    coins: user.coins,
    tools: toolRows.map((t) => toolPayload(t, user.job, invMap, smithBonus)),
    equipped_level: level,
    inventory,
    supply,
    odds: activityPreview(user.job, level, { rare_bonus: effect.rare_bonus }),
    cooldown: Math.round((cdMs / 1000) * 100) / 100,
    cooldown_remaining: Math.max(0, Math.round((cdMs - (now - (user.last_action || 0))) / 10) / 100),
    bonus: smithBonus,
    attack: 5 + level * 3 + effect.attack_bonus,
    max_hp: WARRIOR_HP_BASE + level * WARRIOR_HP_PER_LEVEL + effect.hp_bonus,
    tug_window_ms: TUG_WINDOW_MS + effect.tug_extra_ms,
    rebirth: {
      coins: rebirth.coins,
      job: user.job,
      level: rebirth.level,
      max_level: rebirth.max_level,
      next_cost: rebirth.next_cost,
      effects: effect,
      buffs: rebirth.buffs,
      levels: rebirth.levels,
    },
    room: roomBadgeShape(badge, user.id),
    online,
    created_at: user.created_at,
  };
}

/* ------------------------------------------------------------------ 활동 */

export async function doActivity(env, user, now, rng, input = {}) {
  const cd = cooldownMs(env);
  const remaining = cd - (now - (user.last_action || 0));
  if (remaining > 50) {
    throw new GameError('cooldown', `아직 손이 뜨겁습니다. ${(remaining / 1000).toFixed(1)}초 뒤에 다시 시도하세요.`, 429, {
      remaining: Math.round(remaining / 10) / 100,
    });
  }
  await ensureRoomSchema(env);
  const supplyKey = ACTIVITY_SUPPLY[user.job] || null;
  // 방 상태·도구·환생·순환 자원 보유량은 서로 독립 — 한 왕복으로 모아 읽는다.
  const [room, tools, rbRow, have] = await Promise.all([
    roomOf(env, user.id),
    all(env, 'SELECT * FROM tools WHERE owner_id=? AND listed=0', user.id),
    rebirthRow(env, user.id),
    supplyKey ? itemQty(env, user.id, supplyKey) : 0,
  ]);
  checkPlaying(room);
  const level = equippedLevel(tools, user.job);
  const rebirth = rebirthShape(rbRow, user.job);
  const effect = rebirth.effects;
  const opts = {
    rare_bonus: effect.rare_bonus,
    bait_bonus: effect.bait_bonus,
    drop_bonus: effect.drop_bonus,
  };

  // 직업별 순환 자원(미끼·비료·포션) 1개를 쓰고 활동한다.
  if (supplyKey) {
    if (have < 1) {
      throw new GameError('not_enough_materials', ACTIVITY_SUPPLY_HINT[supplyKey], 400, {
        item_key: supplyKey,
        need: 1,
        have,
        job: GROUP_JOB[ITEMS[supplyKey].group] || null,
      });
    }
  }

  // 직업별 미니게임 결과를 반영한다.
  let result;
  let grade = null;
  let hits = null;
  if (user.job === 'blacksmith') {
    grade = input && MINING_GRADES.includes(input.grade) ? input.grade : 'good';
    result = applyMiningGrade(rollActivity('blacksmith', level, rng), grade, rng);
  } else if (user.job === 'fisher') {
    const rawHits = input && input.hits != null ? Number(input.hits) : NaN;
    hits = Number.isInteger(rawHits) ? Math.max(0, Math.min(FISHING_ROUNDS, rawHits)) : 1;
    if (hits === 0) {
      result = { items: {}, coins: 0, monster: null, missed: true };
    } else {
      result = rollActivity('fisher', fishingLevel(level, hits), rng, opts);
      if (hits >= FISHING_ROUNDS) {
        for (const key of Object.keys(result.items)) result.items[key] += 1;
      }
    }
  } else {
    result = rollActivity(user.job, level, rng, opts);
  }

  const checks = [{ sql: '(SELECT last_action FROM users WHERE id=?) <= ?', params: [user.id, now - cd] }];
  if (supplyKey) {
    checks.push({ sql: '(SELECT qty FROM inventory WHERE user_id=? AND item_key=?) >= 1', params: [user.id, supplyKey] });
  }
  const statements = guards(env, checks);
  statements.push(q(env, 'UPDATE users SET coins=coins+?, last_action=? WHERE id=?', result.coins, now, user.id));
  if (supplyKey) {
    statements.push(addItemStmt(env, user.id, supplyKey, -1));
    statements.push(guardStmt(env, '(SELECT qty FROM inventory WHERE user_id=? AND item_key=?) >= 0', [user.id, supplyKey]));
  }
  for (const [key, qty] of Object.entries(result.items)) {
    if (ITEMS[key] && qty > 0) statements.push(addItemStmt(env, user.id, key, qty));
  }
  statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'activity', user.job, now));

  try {
    await batch(env, statements);
  } catch (_err) {
    if (supplyKey && (await itemQty(env, user.id, supplyKey)) < 1) {
      throw new GameError('not_enough_materials', ACTIVITY_SUPPLY_HINT[supplyKey], 400, {
        item_key: supplyKey,
        need: 1,
        have: 0,
        job: GROUP_JOB[ITEMS[supplyKey].group] || null,
      });
    }
    throw new GameError('cooldown', '너무 빠릅니다. 잠시 뒤 다시 시도하세요.', 429, { remaining: cd / 1000 });
  }

  // 최신 코인과 남은 순환 자원을 한 번에 읽는다(예전에는 2왕복).
  const freshRow = await first(
    env,
    'SELECT u.*, (SELECT qty FROM inventory WHERE user_id=u.id AND item_key=?) AS __supply FROM users u WHERE u.id=?',
    supplyKey || '',
    user.id,
  );
  const fresh = freshRow || user;
  const left = freshRow ? Number(freshRow.__supply || 0) : 0;
  delete fresh.__supply;
  const returns = Object.entries(result.items).map(([key, qty]) => ({
    key,
    name: ITEMS[key].name,
    icon: ITEMS[key].icon,
    qty,
    sell: ITEMS[key].sell || 0,
  }));
  const out = {
    job: user.job,
    returns,
    coins: result.coins,
    monster: result.monster || null,
    tool_level: level,
    coins_total: fresh.coins,
    cooldown: Math.round((cd / 1000) * 100) / 100,
    grade,
    hits,
    missed: !!result.missed,
    rebirth: { level: rebirth.level, buffs: rebirth.buffs },
    supply: supplyKey
      ? {
          key: supplyKey,
          name: ITEMS[supplyKey].name,
          icon: ITEMS[supplyKey].icon,
          used: 1,
          left,
        }
      : null,
  };
  // 라우트가 세션으로 사용자를 다시 읽지 않도록, 이미 읽은 최신 행을 숨김 속성으로 넘긴다.
  Object.defineProperty(out, '_user', { value: fresh, enumerable: false });
  return out;
}

/* ------------------------------------------------------------------ 강화 */

export async function enhanceTool(env, user, toolId, useCharm, now, rng) {
  if (user.job !== 'blacksmith') {
    throw new GameError(
      'forbidden',
      '강화는 대장장이만 할 수 있습니다. 의뢰 게시판이나 장터를 이용해 주세요.',
      403,
    );
  }
  await ensureRoomSchema(env);
  const [room, tool, rbRow] = await Promise.all([
    roomOf(env, user.id),
    first(env, 'SELECT * FROM tools WHERE id=? AND owner_id=?', toolId, user.id),
    rebirthRow(env, user.id),
  ]);
  checkPlaying(room);
  if (!tool || tool.listed) throw new GameError('no_tool', '강화할 도구를 찾을 수 없습니다.', 404);
  const level = tool.level;
  if (level >= MAX_TOOL_LEVEL) throw new GameError('max_level', '이미 +10강입니다.');

  const step = enhanceStep(tool.tool_type, level);
  const rebirth = rebirthShape(rbRow, user.job);
  const effect = rebirth.effects;
  const cost = {
    ...step,
    coins: Math.max(1, Math.round(step.coins * (1 - effect.cost_discount))),
  };
  const bonus = enhanceBonus(user.job) + effect.enhance_bonus;
  if (user.coins < cost.coins) throw new GameError('not_enough_coins', `코인이 부족합니다. (필요 ${cost.coins})`);
  // 강화석·재료·부적 보유량을 IN 한 번으로 받아 온다(예전에는 재료마다 순차 조회).
  const wantKeys = new Set(['stone', ...cost.extra.map((m) => m.key)]);
  if (useCharm) wantKeys.add('charm');
  const keys = [...wantKeys];
  const invRows = await all(
    env,
    `SELECT item_key, qty FROM inventory WHERE user_id=? AND item_key IN (${keys.map(() => '?').join(',')})`,
    user.id,
    ...keys,
  );
  const have = new Map(invRows.map((r) => [r.item_key, r.qty]));
  const qtyOf = (key) => have.get(key) || 0;
  if (qtyOf('stone') < cost.stones) {
    throw new GameError('not_enough_stones', `강화석이 부족합니다. (필요 ${cost.stones})`);
  }
  for (const mat of cost.extra) {
    if (qtyOf(mat.key) < mat.qty) {
      const held = qtyOf(mat.key);
      throw new GameError(
        'not_enough_materials',
        `강화 재료가 부족합니다. ${mat.name} ${mat.qty}개 필요 (보유 ${held})` +
          (mat.job_name
            ? mat.job === user.job
              ? ' · 직접 모아야 합니다.'
              : ` · ${mat.job_name}에게 구해야 합니다.`
            : ''),
        400,
        { item_key: mat.key, need: mat.qty, have: held, job: mat.job },
      );
    }
  }
  if (useCharm && qtyOf('charm') < 1) {
    throw new GameError('no_charm', '보호 부적이 없습니다.');
  }

  let outcome = rollEnhance(level, bonus, rng);
  let charmUsed = false;
  if (outcome === 'destroy' && useCharm) {
    outcome = 'maintain';
    charmUsed = true;
  }
  let newLevel = level;
  if (outcome === 'success') newLevel = level + 1;
  else if (outcome === 'down') newLevel = Math.max(0, level - 1);
  else if (outcome === 'destroy') newLevel = 0;

  const checks = [
    { sql: '(SELECT owner_id FROM tools WHERE id=? AND listed=0) = ?', params: [toolId, user.id] },
    { sql: '(SELECT level FROM tools WHERE id=?) = ?', params: [toolId, level] },
    { sql: '(SELECT coins FROM users WHERE id=?) >= ?', params: [user.id, cost.coins] },
    { sql: "(SELECT qty FROM inventory WHERE user_id=? AND item_key='stone') >= ?", params: [user.id, cost.stones] },
  ];
  if (charmUsed) {
    checks.push({ sql: "(SELECT qty FROM inventory WHERE user_id=? AND item_key='charm') >= 1", params: [user.id] });
  }
  for (const mat of cost.extra) {
    checks.push({ sql: '(SELECT qty FROM inventory WHERE user_id=? AND item_key=?) >= ?', params: [user.id, mat.key, mat.qty] });
  }
  const statements = guards(env, checks);
  statements.push(q(env, 'UPDATE users SET coins=coins-? WHERE id=?', cost.coins, user.id));
  statements.push(addItemStmt(env, user.id, 'stone', -cost.stones));
  statements.push(guardStmt(env, "(SELECT qty FROM inventory WHERE user_id=? AND item_key='stone') >= 0", [user.id]));
  for (const mat of cost.extra) {
    statements.push(addItemStmt(env, user.id, mat.key, -mat.qty));
    statements.push(guardStmt(env, '(SELECT qty FROM inventory WHERE user_id=? AND item_key=?) >= 0', [user.id, mat.key]));
  }
  if (charmUsed) statements.push(addItemStmt(env, user.id, 'charm', -1));
  statements.push(q(env, 'UPDATE tools SET level=? WHERE id=?', newLevel, toolId));
  statements.push(
    q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'enhance', `${tool.tool_type}:${level}->${newLevel}:${outcome}`, now),
  );

  try {
    await batch(env, statements);
  } catch (err) {
    if (/tx_guard|CHECK/i.test(String(err.message))) {
      throw new GameError('state_changed', '상태가 바뀌었습니다. 화면을 새로고침한 뒤 다시 시도하세요.', 409);
    }
    throw err;
  }

  return {
    tool_id: toolId,
    tool_type: tool.tool_type,
    outcome,
    from_level: level,
    to_level: newLevel,
    cost: { coins: cost.coins, stones: cost.stones, extra: Object.fromEntries(cost.extra.map((m) => [m.key, m.qty])) },
    charm_used: charmUsed,
    bonus,
    rebirth: { level: rebirth.level, buffs: rebirth.buffs },
  };
}

/* ------------------------------------------------------------------ 제작 / 전직 */

export async function craft(env, user, toolType, now) {
  if (user.job !== 'blacksmith') throw new GameError('not_blacksmith', '도구 제작은 대장장이만 할 수 있습니다.', 403);
  if (!TOOLS[toolType]) throw new GameError('bad_tool', '알 수 없는 도구입니다.');
  const recipe = CRAFT_RECIPES[toolType];
  if (!recipe) throw new GameError('bad_tool', '제작법이 없는 도구입니다.');
  await ensureRoomSchema(env);
  const keys = Object.keys(recipe);
  // 방 상태·환생·재료 보유량을 한 왕복으로 묶는다.
  const [room, rbRow, invRows] = await Promise.all([
    roomOf(env, user.id),
    rebirthRow(env, user.id),
    all(
      env,
      `SELECT item_key, qty FROM inventory WHERE user_id=? AND item_key IN (${keys.map(() => '?').join(',')})`,
      user.id,
      ...keys,
    ),
  ]);
  checkPlaying(room);
  const rebirth = rebirthShape(rbRow, user.job);
  const craftCoins = Math.max(1, Math.round(CRAFT_COST_COINS * (1 - rebirth.effects.cost_discount)));
  if (user.coins < craftCoins) throw new GameError('not_enough_coins', `코인이 부족합니다. (필요 ${craftCoins})`);
  const have = new Map(invRows.map((r) => [r.item_key, r.qty]));
  for (const [key, qty] of Object.entries(recipe)) {
    const held = have.get(key) || 0;
    if (held < qty) {
      const job = GROUP_JOB[ITEMS[key].group] || null;
      throw new GameError(
        'not_enough_materials',
        `${ITEMS[key].name}이(가) 부족합니다. (필요 ${qty} · 보유 ${held})` +
          (job && job !== user.job ? ` · ${JOBS[job].name}에게 구해야 합니다.` : ''),
        400,
        { item_key: key, need: qty, have: held, job },
      );
    }
  }
  const checks = [{ sql: '(SELECT coins FROM users WHERE id=?) >= ?', params: [user.id, craftCoins] }];
  for (const [key, qty] of Object.entries(recipe)) {
    checks.push({ sql: '(SELECT qty FROM inventory WHERE user_id=? AND item_key=?) >= ?', params: [user.id, key, qty] });
  }
  const statements = guards(env, checks);
  statements.push(q(env, 'UPDATE users SET coins=coins-? WHERE id=?', craftCoins, user.id));
  for (const [key, qty] of Object.entries(recipe)) statements.push(addItemStmt(env, user.id, key, -qty));
  statements.push(
    q(env, 'INSERT INTO tools(owner_id, tool_type, level, listed, created_at) VALUES(?,?,0,0,?) RETURNING id', user.id, toolType, now),
  );
  statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'craft', toolType, now));
  const res = await batch(env, statements);
  const inserted = res.find((r) => r.results && r.results.length && r.results[0].id);
  const id = inserted ? inserted.results[0].id : null;
  return {
    id,
    tool_type: toolType,
    level: 0,
    name: TOOLS[toolType].name,
    icon: TOOLS[toolType].icon,
    cost: { coins: craftCoins, ...recipe },
  };
}

/** 농부의 포션 양조 — 밀·호박으로 체력 포션을 만든다. */
export async function craftPotion(env, user, now) {
  if (user.job !== 'farmer') {
    throw new GameError('not_farmer', '포션 양조는 농부만 할 수 있습니다.', 403);
  }
  await ensureRoomSchema(env);
  const potionKeys = Object.keys(POTION_RECIPE);
  const [room, invRows] = await Promise.all([
    roomOf(env, user.id),
    all(
      env,
      `SELECT item_key, qty FROM inventory WHERE user_id=? AND item_key IN (${potionKeys.map(() => '?').join(',')})`,
      user.id,
      ...potionKeys,
    ),
  ]);
  checkPlaying(room);
  const have = new Map(invRows.map((r) => [r.item_key, r.qty]));
  for (const [key, qty] of Object.entries(POTION_RECIPE)) {
    const held = have.get(key) || 0;
    if (held < qty) {
      throw new GameError('not_enough_materials', `${ITEMS[key].name}이(가) 부족합니다. (필요 ${qty} · 보유 ${held})`, 400, {
        item_key: key,
        need: qty,
        have: held,
      });
    }
  }
  const checks = Object.entries(POTION_RECIPE).map(([key, qty]) => ({
    sql: '(SELECT qty FROM inventory WHERE user_id=? AND item_key=?) >= ?',
    params: [user.id, key, qty],
  }));
  const statements = guards(env, checks);
  for (const [key, qty] of Object.entries(POTION_RECIPE)) {
    statements.push(addItemStmt(env, user.id, key, -qty));
    statements.push(guardStmt(env, '(SELECT qty FROM inventory WHERE user_id=? AND item_key=?) >= 0', [user.id, key]));
  }
  statements.push(addItemStmt(env, user.id, 'potion', POTION_YIELD));
  statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'potion', String(POTION_YIELD), now));
  try {
    await batch(env, statements);
  } catch (_err) {
    throw new GameError('state_changed', '재료가 바뀌었습니다. 새로고침 후 다시 시도하세요.', 409);
  }
  return {
    item_key: 'potion',
    name: ITEMS.potion.name,
    icon: ITEMS.potion.icon,
    made: POTION_YIELD,
    cost: { ...POTION_RECIPE },
  };
}

/** 용사가 기절했을 때 체력 포션을 마셔 즉시 회복한다. */
export async function drinkPotion(env, user, now) {
  if (user.job !== 'warrior') {
    throw new GameError('not_warrior', '체력 포션은 용사만 마실 수 있습니다.', 403);
  }
  const [room, have] = await Promise.all([
    roomOf(env, user.id),
    itemQty(env, user.id, 'potion'),
  ]);
  checkPlaying(room);
  if (have < 1) {
    throw new GameError('not_enough_materials', ACTIVITY_SUPPLY_HINT.potion, 400, {
      item_key: 'potion',
      need: 1,
      have,
      job: 'farmer',
    });
  }
  const statements = guards(env, [
    { sql: "(SELECT qty FROM inventory WHERE user_id=? AND item_key='potion') >= 1", params: [user.id] },
  ]);
  statements.push(addItemStmt(env, user.id, 'potion', -1));
  statements.push(guardStmt(env, "(SELECT qty FROM inventory WHERE user_id=? AND item_key='potion') >= 0", [user.id]));
  statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'potion_drink', '1', now));
  try {
    await batch(env, statements);
  } catch (_err) {
    throw new GameError('state_changed', '상태가 바뀌었습니다. 새로고침 후 다시 시도하세요.', 409);
  }
  return { item_key: 'potion', name: ITEMS.potion.name, icon: ITEMS.potion.icon, left: have - 1 };
}

/* ------------------------------------------------------------------ 농부 방치형 농장 */
/**
 * 운영 중인 D1에는 farm 테이블이 없을 수 있다.
 * 방 스키마 보장(ensureRoomSchema)이 FARM_DDL까지 함께 만들므로 그쪽에 맡긴다
 * (예전에는 매 농장 API마다 FARM_DDL을 다시 실행했다).
 */
export async function ensureFarmTables(env) {
  await ensureRoomSchema(env);
}

async function farmStateRow(env, user) {
  await ensureFarmTables(env);
  // 있는 계정은 SELECT 한 번으로 끝난다(예전에는 매번 INSERT OR IGNORE + SELECT 2왕복).
  let row = await first(env, 'SELECT * FROM farm_state WHERE user_id=?', user.id);
  if (!row) {
    await run(
      env,
      'INSERT OR IGNORE INTO farm_state(user_id, plots, crops) VALUES(?,?,?)',
      user.id,
      FARM_START_PLOTS,
      'wheat',
    );
    row = await first(env, 'SELECT * FROM farm_state WHERE user_id=?', user.id);
  }
  const crops = String(row.crops || 'wheat').split(',').filter(Boolean);
  return { ...row, crops };
}

function cropList(unlocked) {
  return FARM_CROP_ORDER.map((key) => ({
    key,
    name: FARM_CROPS[key].name,
    icon: FARM_CROPS[key].icon,
    grow_sec: FARM_CROPS[key].grow_sec,
    unlock_cost: FARM_CROPS[key].unlock_cost,
    unlocked: unlocked.includes(key),
  }));
}

export async function farmState(env, user, now) {
  const state = await farmStateRow(env, user);
  const [rows, stock] = await Promise.all([
    all(env, 'SELECT * FROM farm_plots WHERE user_id=? ORDER BY plot', user.id),
    all(env, "SELECT item_key, qty FROM inventory WHERE user_id=? AND item_key IN ('monster_dung','bait')", user.id),
  ]);
  const stockMap = new Map(stock.map((r) => [r.item_key, r.qty]));
  const byPlot = new Map(rows.map((r) => [r.plot, r]));
  const plots = Array.from({ length: state.plots }, (_, plot) => {
    const row = byPlot.get(plot);
    if (!row) return { plot, crop: null, name: null, icon: null, ready_at: null, ready: false, remaining_ms: 0 };
    const crop = FARM_CROPS[row.crop] || null;
    const remaining = Math.max(0, row.ready_at - now);
    return {
      plot,
      crop: row.crop,
      name: crop ? crop.name : row.crop,
      icon: crop ? crop.icon : '❔',
      planted_at: row.planted_at,
      ready_at: row.ready_at,
      ready: remaining <= 0,
      remaining_ms: remaining,
    };
  });
  const nextPlots = state.plots < FARM_MAX_PLOTS ? state.plots + 1 : null;
  return {
    job_ok: user.job === 'farmer',
    plots,
    max_plots: FARM_MAX_PLOTS,
    expand: nextPlots ? { plots: nextPlots, cost: FARM_PLOT_COST[nextPlots] } : null,
    crops: cropList(state.crops),
    dung: stockMap.get('monster_dung') || 0,
    bait: stockMap.get('bait') || 0,
    bait_chance: FARM_BAIT_CHANCE,
  };
}

export async function farmPlant(env, user, { plot, crop }, now) {
  if (user.job !== 'farmer') throw new GameError('not_farmer', '밭은 농부만 가꿀 수 있습니다.', 403);
  await ensureRoomSchema(env);
  const plotIndex = Number(plot);
  const cropKey = String(crop || 'wheat');
  // 방 상태·환생·농장 상태·밭 점유·비료 보유량을 한 왕복으로 묶는다.
  const [room, rbRow, state, occupied, have] = await Promise.all([
    roomOf(env, user.id),
    rebirthRow(env, user.id),
    farmStateRow(env, user),
    Number.isInteger(plotIndex)
      ? first(env, 'SELECT 1 AS x FROM farm_plots WHERE user_id=? AND plot=?', user.id, plotIndex)
      : null,
    itemQty(env, user.id, 'monster_dung'),
  ]);
  checkPlaying(room);
  const rebirth = rebirthShape(rbRow, user.job);
  if (!Number.isInteger(plotIndex) || plotIndex < 0 || plotIndex >= state.plots) {
    throw new GameError('bad_plot', '없는 밭입니다.');
  }
  const meta = FARM_CROPS[cropKey];
  if (!meta) throw new GameError('bad_crop', '심을 수 없는 작물입니다.');
  if (!state.crops.includes(cropKey)) {
    throw new GameError('locked_crop', `${meta.name}은(는) 아직 해금되지 않았습니다.`);
  }
  if (occupied) throw new GameError('occupied', '이미 자라고 있는 밭입니다.');
  if (have < FARM_PLANT_DUNG) {
    throw new GameError('not_enough_materials', '비료(몬스터 배설물)가 부족합니다. 용사에게 의뢰하거나 장터에서 구하세요.', 400, {
      item_key: 'monster_dung',
      need: FARM_PLANT_DUNG,
      have,
      job: 'warrior',
    });
  }
  // 환생 레벨만큼 성장 시간이 줄어든다(최대 50%까지).
  const growMs = Math.round(meta.grow_sec * 1000 * (1 - Math.min(0.5, rebirth.effects.grow_speedup)));
  const readyAt = now + growMs;
  const statements = guards(env, [
    { sql: "(SELECT job FROM users WHERE id=?) = 'farmer'", params: [user.id] },
    { sql: 'NOT EXISTS(SELECT 1 FROM farm_plots WHERE user_id=? AND plot=?)', params: [user.id, plotIndex] },
    {
      sql: '(SELECT qty FROM inventory WHERE user_id=? AND item_key=?) >= ?',
      params: [user.id, 'monster_dung', FARM_PLANT_DUNG],
    },
  ]);
  statements.push(addItemStmt(env, user.id, 'monster_dung', -FARM_PLANT_DUNG));
  statements.push(guardStmt(env, '(SELECT qty FROM inventory WHERE user_id=? AND item_key=?) >= 0', [user.id, 'monster_dung']));
  statements.push(
    q(
      env,
      'INSERT INTO farm_plots(user_id, plot, crop, planted_at, ready_at) VALUES(?,?,?,?,?)',
      user.id,
      plotIndex,
      cropKey,
      now,
      readyAt,
    ),
  );
  statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'farm_plant', cropKey, now));
  try {
    await batch(env, statements);
  } catch (_err) {
    throw new GameError('state_changed', '밭 상태가 바뀌었습니다. 새로고침 후 다시 시도하세요.', 409);
  }
  return {
    plot: plotIndex,
    crop: cropKey,
    name: meta.name,
    icon: meta.icon,
    ready_at: readyAt,
    grow_sec: Math.round(growMs / 100) / 10,
  };
}

export async function farmHarvest(env, user, { plot } = {}, now, rng = defaultRng) {
  if (user.job !== 'farmer') throw new GameError('not_farmer', '밭은 농부만 가꿀 수 있습니다.', 403);
  await ensureRoomSchema(env);
  const [room, rbRow, _state, rows] = await Promise.all([
    roomOf(env, user.id),
    rebirthRow(env, user.id),
    farmStateRow(env, user),
    all(env, 'SELECT * FROM farm_plots WHERE user_id=? AND ready_at<=? ORDER BY plot', user.id, now),
  ]);
  checkPlaying(room);
  const rebirth = rebirthShape(rbRow, user.job);
  const baitChance = Math.min(0.95, FARM_BAIT_CHANCE + rebirth.effects.bait_bonus);
  let targets = rows;
  if (plot != null) {
    const idx = Number(plot);
    targets = rows.filter((r) => r.plot === idx);
  }
  if (!targets.length) throw new GameError('not_ready', '아직 다 자란 밭이 없습니다.', 400);

  const harvested = [];
  const statements = [];
  for (const row of targets) {
    const meta = FARM_CROPS[row.crop];
    if (!meta) continue;
    const [lo, hi] = meta.qty;
    const qty = lo + Math.floor(rng.random() * (hi - lo + 1));
    const entry = { plot: row.plot, crop: row.crop, name: meta.name, icon: meta.icon, qty, bait: 0 };
    if (rng.random() < baitChance) {
      entry.bait = 1 + (rng.random() < 0.35 ? 1 : 0);
    }
    harvested.push(entry);
    statements.push(
      guardStmt(env, 'EXISTS(SELECT 1 FROM farm_plots WHERE user_id=? AND plot=? AND ready_at<=?)', [
        user.id,
        row.plot,
        now,
      ]),
    );
    statements.push(q(env, 'DELETE FROM farm_plots WHERE user_id=? AND plot=?', user.id, row.plot));
    statements.push(addItemStmt(env, user.id, meta.item, qty));
    if (entry.bait) statements.push(addItemStmt(env, user.id, 'bait', entry.bait));
  }
  statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'farm_harvest', String(harvested.length), now));
  try {
    await batch(env, statements);
  } catch (_err) {
    throw new GameError('state_changed', '밭 상태가 바뀌었습니다. 새로고침 후 다시 시도하세요.', 409);
  }
  return {
    harvested,
    bait: harvested.reduce((s, h) => s + h.bait, 0),
    bait_chance: Math.round(baitChance * 100) / 100,
  };
}

export async function farmExpand(env, user, now) {
  if (user.job !== 'farmer') throw new GameError('not_farmer', '밭은 농부만 가꿀 수 있습니다.', 403);
  await ensureRoomSchema(env);
  const [room, state] = await Promise.all([roomOf(env, user.id), farmStateRow(env, user)]);
  checkPlaying(room);
  if (state.plots >= FARM_MAX_PLOTS) throw new GameError('max_plots', `밭은 최대 ${FARM_MAX_PLOTS}칸입니다.`);
  const next = state.plots + 1;
  const cost = FARM_PLOT_COST[next];
  if (user.coins < cost) throw new GameError('not_enough_coins', `코인이 부족합니다. (필요 ${cost})`);
  const statements = guards(env, [
    { sql: '(SELECT coins FROM users WHERE id=?) >= ?', params: [user.id, cost] },
    { sql: '(SELECT plots FROM farm_state WHERE user_id=?) = ?', params: [user.id, state.plots] },
  ]);
  statements.push(q(env, 'UPDATE users SET coins=coins-? WHERE id=?', cost, user.id));
  statements.push(q(env, 'UPDATE farm_state SET plots=? WHERE user_id=?', next, user.id));
  statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'farm_expand', String(next), now));
  try {
    await batch(env, statements);
  } catch (_err) {
    throw new GameError('state_changed', '밭 상태가 바뀌었습니다. 새로고침 후 다시 시도하세요.', 409);
  }
  return { plots: next, cost };
}

export async function farmUnlock(env, user, cropKey, now) {
  if (user.job !== 'farmer') throw new GameError('not_farmer', '밭은 농부만 가꿀 수 있습니다.', 403);
  const meta = FARM_CROPS[String(cropKey || '')];
  if (!meta) throw new GameError('bad_crop', '없는 작물입니다.');
  await ensureRoomSchema(env);
  const [room, state] = await Promise.all([roomOf(env, user.id), farmStateRow(env, user)]);
  checkPlaying(room);
  if (state.crops.includes(String(cropKey))) throw new GameError('already_unlocked', '이미 해금된 작물입니다.');
  const cost = meta.unlock_cost;
  if (user.coins < cost) throw new GameError('not_enough_coins', `코인이 부족합니다. (필요 ${cost})`);
  const before = state.crops.join(',');
  const after = [...state.crops, String(cropKey)].join(',');
  const statements = guards(env, [
    { sql: '(SELECT coins FROM users WHERE id=?) >= ?', params: [user.id, cost] },
    { sql: '(SELECT crops FROM farm_state WHERE user_id=?) = ?', params: [user.id, before] },
  ]);
  statements.push(q(env, 'UPDATE users SET coins=coins-? WHERE id=?', cost, user.id));
  statements.push(q(env, 'UPDATE farm_state SET crops=? WHERE user_id=?', after, user.id));
  statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'farm_unlock', String(cropKey), now));
  try {
    await batch(env, statements);
  } catch (_err) {
    throw new GameError('state_changed', '밭 상태가 바뀌었습니다. 새로고침 후 다시 시도하세요.', 409);
  }
  return { crop: String(cropKey), name: meta.name, icon: meta.icon, cost };
}

/** 용사 클리커용 현재 검 등급의 몬스터 목록 */
export function monsterTable(level) {
  const lv = Math.max(0, Math.min(MAX_TOOL_LEVEL, level));
  const odds = activityPreview('warrior', lv);
  return MONSTERS.map(([key, name, coins], index) => ({
    key,
    name,
    coins,
    hp: MONSTER_HP[key] || 20,
    risk: MONSTER_RISK[key] || '보통',
    tier: index,
    chance: odds[index] ? odds[index].chance : 0,
  }));
}

export async function changeJob(env, user, job, now) {
  if (!JOBS[job]) throw new GameError('bad_job', '존재하지 않는 직업입니다.');
  if (job === user.job) throw new GameError('same_job', '이미 그 직업입니다.');
  if (await roomStatusOf(env, user.id)) {
    throw new GameError(
      'room_job_fixed',
      '방에서는 직업이 회차에 고정됩니다. 환생 준비 화면에서 다음 직업을 고르세요.',
      409,
    );
  }
  if (user.coins < JOB_CHANGE_COST) {
    throw new GameError('not_enough_coins', `전직에는 ${JOB_CHANGE_COST} 코인이 필요합니다.`);
  }
  const statements = guards(env, [{ sql: '(SELECT coins FROM users WHERE id=?) >= ?', params: [user.id, JOB_CHANGE_COST] }]);
  statements.push(q(env, 'UPDATE users SET coins=coins-?, job=? WHERE id=?', JOB_CHANGE_COST, job, user.id));
  const starterKey = ACTIVITY_SUPPLY[job];
  if (starterKey) statements.push(addItemStmt(env, user.id, starterKey, STARTER_SUPPLY_QTY));
  statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'job_change', job, now));
  try {
    await batch(env, statements);
  } catch (_err) {
    throw new GameError('not_enough_coins', '코인이 부족합니다.');
  }
  return { job, coins: user.coins - JOB_CHANGE_COST };
}

/* ------------------------------------------------------------------ NPC 상점 */

export async function shopBuy(env, user, sku, qtyArg, now) {
  if (user.job !== 'blacksmith') {
    throw new GameError(
      'forbidden',
      '대장간 상점 구매는 대장장이만 이용할 수 있습니다. 대장장이에게 의뢰하거나 장터를 이용하세요.',
      403,
    );
  }
  const qty = Number.isInteger(Number(qtyArg)) ? Number(qtyArg) : 1;
  if (qty < 1 || qty > 99) throw new GameError('bad_qty', '수량은 1~99개입니다.');
  await assertPlaying(env, user);

  if (String(sku).startsWith('tool_')) {
    const toolType = String(sku).slice(5);
    if (!TOOLS[toolType]) throw new GameError('bad_sku', '없는 상품입니다.');
    const price = TOOL_SHOP_PRICE * qty;
    if (user.coins < price) throw new GameError('not_enough_coins', `코인이 부족합니다. (필요 ${price})`);
    const statements = guards(env, [{ sql: '(SELECT coins FROM users WHERE id=?) >= ?', params: [user.id, price] }]);
    statements.push(q(env, 'UPDATE users SET coins=coins-? WHERE id=?', price, user.id));
    for (let i = 0; i < qty; i += 1) {
      statements.push(
        q(env, 'INSERT INTO tools(owner_id, tool_type, level, listed, created_at) VALUES(?,?,0,0,?)', user.id, toolType, now),
      );
    }
    try {
      await batch(env, statements);
    } catch (_err) {
      throw new GameError('not_enough_coins', '코인이 부족합니다.');
    }
    return { kind: 'tool', tool_type: toolType, count: qty, paid: price };
  }

  const meta = ITEMS[sku];
  if (!meta || !meta.buy) throw new GameError('bad_sku', '상점에서 팔지 않는 상품입니다.');
  const price = meta.buy * qty;
  if (user.coins < price) throw new GameError('not_enough_coins', `코인이 부족합니다. (필요 ${price})`);
  const statements = guards(env, [{ sql: '(SELECT coins FROM users WHERE id=?) >= ?', params: [user.id, price] }]);
  statements.push(q(env, 'UPDATE users SET coins=coins-? WHERE id=?', price, user.id));
  statements.push(addItemStmt(env, user.id, sku, qty));
  try {
    await batch(env, statements);
  } catch (_err) {
    throw new GameError('not_enough_coins', '코인이 부족합니다.');
  }
  return { kind: 'item', item_key: sku, qty, paid: price };
}

export async function shopSell(env, user, itemKey, qtyArg, now) {
  const meta = ITEMS[itemKey];
  if (!meta || !meta.sell) throw new GameError('not_sellable', '상점에서 사 주지 않는 아이템입니다.');
  const qty = Number.isInteger(Number(qtyArg)) ? Number(qtyArg) : 1;
  if (qty < 1 || qty > 999) throw new GameError('bad_qty', '수량이 올바르지 않습니다.');
  const [room, have] = await Promise.all([roomOf(env, user.id), itemQty(env, user.id, itemKey)]);
  checkPlaying(room);
  if (have < qty) throw new GameError('not_enough_items', '보유 수량이 부족합니다.');
  const earned = meta.sell * qty;
  const statements = guards(env, [
    { sql: `(SELECT qty FROM inventory WHERE user_id=? AND item_key='${itemKey}') >= ?`, params: [user.id, qty] },
  ]);
  statements.push(addItemStmt(env, user.id, itemKey, -qty));
  statements.push(q(env, 'UPDATE users SET coins=coins+? WHERE id=?', earned, user.id));
  try {
    await batch(env, statements);
  } catch (_err) {
    throw new GameError('not_enough_items', '보유 수량이 부족합니다.');
  }
  return { item_key: itemKey, qty, earned };
}

export async function shopSellAll(env, user, groups, now) {
  const allowed = new Set(Array.isArray(groups) && groups.length ? groups : ['fish', 'crop']);
  // 미끼는 낚시꾼에게 넘길 순환 재료라 '전부 팔기'에서 제외한다.
  const keep = new Set(['bait']);
  const [room, rows] = await Promise.all([
    roomOf(env, user.id),
    all(env, 'SELECT item_key, qty FROM inventory WHERE user_id=? AND qty>0', user.id),
  ]);
  checkPlaying(room);
  const sellable = rows.filter(
    (r) => ITEMS[r.item_key] && allowed.has(ITEMS[r.item_key].group) && ITEMS[r.item_key].sell && !keep.has(r.item_key),
  );
  if (!sellable.length) return { sold: {}, earned: 0 };
  let earned = 0;
  const sold = {};
  const statements = [];
  for (const row of sellable) {
    const value = ITEMS[row.item_key].sell * row.qty;
    earned += value;
    sold[row.item_key] = row.qty;
    statements.push(addItemStmt(env, user.id, row.item_key, -row.qty));
  }
  statements.push(q(env, 'UPDATE users SET coins=coins+? WHERE id=?', earned, user.id));
  await batch(env, statements);
  return { sold, earned };
}

/* ------------------------------------------------------------------ 장터 */

const LISTING_SELECT =
  'SELECT l.*, u.nickname AS seller, t.tool_type, t.level AS tool_level ' +
  'FROM market_listings l JOIN users u ON u.id = l.seller_id LEFT JOIN tools t ON t.id = l.tool_id ';

function listingPayload(row) {
  const isTool = row.kind === 'tool';
  const name = isTool
    ? `${row.tool_level ? `+${row.tool_level} ` : ''}${TOOLS[row.tool_type].name}`
    : (ITEMS[row.item_key] || { name: row.item_key }).name;
  const icon = isTool ? TOOLS[row.tool_type].icon : (ITEMS[row.item_key] || { icon: '❔' }).icon;
  return {
    id: row.id,
    kind: row.kind,
    item_key: row.item_key,
    tool_id: row.tool_id,
    tool_type: isTool ? row.tool_type : null,
    level: isTool ? row.tool_level : null,
    name,
    icon,
    qty: row.qty,
    price: row.price,
    seller: row.seller,
    seller_id: row.seller_id,
    status: row.status,
    created_at: row.created_at,
  };
}

function validatePrice(price) {
  const n = Number(price);
  if (!Number.isInteger(n) || n < 1 || n > 500_000) {
    throw new GameError('bad_price', '가격은 1~500,000 코인입니다.');
  }
  return n;
}

export async function openListingCount(env, userId) {
  const row = await first(env, "SELECT COUNT(*) AS n FROM market_listings WHERE seller_id=? AND status='open'", userId);
  return row ? row.n : 0;
}

export async function marketList(env, user, { kind, item_key: itemKey, tool_id: toolId, qty: qtyArg, price: priceArg }, now) {
  const [room, listed] = await Promise.all([roomOf(env, user.id), openListingCount(env, user.id)]);
  checkPlaying(room);
  const roomId = room ? room.id : null;
  const price = validatePrice(priceArg);
  if (kind !== 'item' && kind !== 'tool') throw new GameError('bad_kind', '매물 종류가 올바르지 않습니다.');
  if (listed >= MAX_MARKET_LISTINGS) {
    throw new GameError('too_many', `동시에 최대 ${MAX_MARKET_LISTINGS}개까지 등록할 수 있습니다.`);
  }

  if (kind === 'item') {
    const meta = ITEMS[itemKey];
    if (!meta) throw new GameError('bad_item', '등록할 수 없는 아이템입니다.');
    const qty = Number.isInteger(Number(qtyArg)) ? Number(qtyArg) : 1;
    if (qty < 1 || qty > 99) throw new GameError('bad_qty', '수량은 1~99개입니다.');
    if ((await itemQty(env, user.id, itemKey)) < qty) throw new GameError('not_enough_items', '보유 수량이 부족합니다.');
    const statements = guards(env, [
      { sql: "((SELECT COUNT(*) FROM market_listings WHERE seller_id=? AND status='open') < ?)", params: [user.id, MAX_MARKET_LISTINGS] },
      { sql: `(SELECT qty FROM inventory WHERE user_id=? AND item_key='${itemKey}') >= ?`, params: [user.id, qty] },
    ]);
    statements.push(addItemStmt(env, user.id, itemKey, -qty));
    statements.push(
      q(
        env,
        "INSERT INTO market_listings(seller_id, kind, item_key, qty, price, status, created_at, room_id) VALUES(?,?,?,?,?,'open',?,?) RETURNING id",
        user.id,
        'item',
        itemKey,
        qty,
        price,
        now,
        roomId,
      ),
    );
    const res = await batch(env, statements);
    const id = res[res.length - 1].results[0].id;
    return listingById(env, id);
  }

  const tool = await first(env, 'SELECT * FROM tools WHERE id=? AND owner_id=?', toolId, user.id);
  if (!tool || tool.listed) throw new GameError('no_tool', '등록할 도구를 찾을 수 없습니다.', 404);
  const statements = guards(env, [
    { sql: "((SELECT COUNT(*) FROM market_listings WHERE seller_id=? AND status='open') < ?)", params: [user.id, MAX_MARKET_LISTINGS] },
    { sql: '(SELECT owner_id FROM tools WHERE id=? AND listed=0) = ?', params: [toolId, user.id] },
  ]);
  statements.push(q(env, 'UPDATE tools SET listed=1 WHERE id=?', toolId));
  statements.push(
    q(
      env,
      "INSERT INTO market_listings(seller_id, kind, tool_id, qty, price, status, created_at, room_id) VALUES(?, 'tool', ?, 1, ?, 'open', ?, ?) RETURNING id",
      user.id,
      toolId,
      price,
      now,
      roomId,
    ),
  );
  const res = await batch(env, statements);
  const id = res[res.length - 1].results[0].id;
  return listingById(env, id);
}

export async function listingById(env, id) {
  const row = await first(env, `${LISTING_SELECT} WHERE l.id=?`, id);
  return row ? listingPayload(row) : null;
}

function assertSameRoom(room, rowRoomId) {
  if ((rowRoomId ?? null) !== (room ? room.id : null)) {
    throw new GameError('other_room', '다른 방의 의뢰입니다.', 409);
  }
}

function roomClause(alias, roomId) {
  return roomId == null
    ? { sql: `${alias}.room_id IS NULL`, params: [] }
    : { sql: `${alias}.room_id = ?`, params: [roomId] };
}

export async function marketRows(env, viewerId, limit = 60, roomId = null) {
  const scope = roomClause('l', roomId);
  const rows = await all(
    env,
    `${LISTING_SELECT} WHERE l.status='open' AND ${scope.sql} ORDER BY l.created_at DESC LIMIT ?`,
    ...scope.params,
    limit,
  );
  return rows.map((row) => ({ ...listingPayload(row), mine: viewerId != null && row.seller_id === viewerId }));
}

export async function myListings(env, userId) {
  const rows = await all(env, `${LISTING_SELECT} WHERE l.seller_id=? AND l.status='open' ORDER BY l.created_at DESC`, userId);
  return rows.map(listingPayload);
}

export async function marketBuy(env, user, listingId, now) {
  const [room, row] = await Promise.all([
    roomOf(env, user.id),
    first(env, `${LISTING_SELECT} WHERE l.id=?`, listingId),
  ]);
  checkPlaying(room);
  if (!row) throw new GameError('no_listing', '매물을 찾을 수 없습니다.', 404);
  if (row.status !== 'open') throw new GameError('closed', '이미 판매되었거나 취소된 매물입니다.', 409);
  if (row.seller_id === user.id) throw new GameError('own_listing', '내 매물은 살 수 없습니다.');
  if ((row.room_id ?? null) !== (room ? room.id : null)) {
    throw new GameError('other_room', '다른 방의 매물입니다.', 409);
  }
  const price = row.price;
  if (user.coins < price) throw new GameError('not_enough_coins', `코인이 부족합니다. (필요 ${price})`);
  if (row.kind === 'tool') {
    const better = await first(
      env,
      'SELECT id FROM tools WHERE owner_id=? AND tool_type=? AND listed=0 AND level>=?',
      user.id,
      row.tool_type,
      row.tool_level,
    );
    if (better) {
      throw new GameError('already_better_tool', `이미 같거나 더 높은 단계의 ${TOOLS[row.tool_type].name}이(가) 있습니다.`);
    }
  }

  const checks = [
    { sql: "((SELECT status FROM market_listings WHERE id=?)) = 'open'", params: [listingId] },
    { sql: '(SELECT seller_id FROM market_listings WHERE id=?) != ?', params: [listingId, user.id] },
  ];
  const statements = guards(env, checks);
  statements.push(q(env, 'UPDATE users SET coins=coins-? WHERE id=?', price, user.id));
  statements.push(guardStmt(env, '(SELECT coins FROM users WHERE id=?) >= 0', [user.id]));
  statements.push(q(env, 'UPDATE users SET coins=coins+? WHERE id=?', price, row.seller_id));
  if (row.kind === 'tool') {
    statements.push(
      q(
        env,
        'UPDATE tools SET owner_id=?, listed=0 WHERE id=? RETURNING id',
        user.id,
        row.tool_id,
      ),
    );
  } else {
    statements.push(addItemStmt(env, user.id, row.item_key, row.qty));
  }
  statements.push(q(env, "UPDATE market_listings SET status='sold', closed_at=? WHERE id=?", now, listingId));
  statements.push(
    q(
      env,
      'INSERT INTO trades(listing_id, kind, item_key, tool_type, level, qty, price, buyer_id, seller_id, ts, room_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
      listingId,
      row.kind,
      row.item_key,
      row.kind === 'tool' ? row.tool_type : null,
      row.kind === 'tool' ? row.tool_level : null,
      row.qty,
      price,
      user.id,
      row.seller_id,
      now,
      row.room_id ?? null,
    ),
  );

  try {
    await batch(env, statements);
  } catch (err) {
    const msg = String(err.message);
    if (/UNIQUE/i.test(msg)) throw new GameError('closed', '이미 판매된 매물입니다.', 409);
    if (/tx_guard|CHECK/i.test(msg)) {
      const now2 = await first(env, 'SELECT status FROM market_listings WHERE id=?', listingId);
      if (!now2 || now2.status !== 'open') throw new GameError('closed', '이미 판매된 매물입니다.', 409);
      const buyer = await first(env, 'SELECT coins FROM users WHERE id=?', user.id);
      if (!buyer || buyer.coins < price) throw new GameError('not_enough_coins', '코인이 부족합니다.');
      throw new GameError('state_changed', '상태가 바뀌었습니다. 다시 시도해 주세요.', 409);
    }
    throw err;
  }

  const fresh = await first(env, 'SELECT coins FROM users WHERE id=?', user.id);
  return {
    listing_id: listingId,
    paid: price,
    coins: fresh ? fresh.coins : 0,
    name: listingPayload(row).name,
    qty: row.qty,
  };
}

export async function marketCancel(env, user, listingId, now) {
  const [room, row] = await Promise.all([
    roomOf(env, user.id),
    first(env, 'SELECT * FROM market_listings WHERE id=?', listingId),
  ]);
  checkPlaying(room);
  if (!row || row.seller_id !== user.id) throw new GameError('no_listing', '내 매물을 찾을 수 없습니다.', 404);
  if (row.status !== 'open') throw new GameError('closed', '이미 종료된 매물입니다.', 409);

  const statements = guards(env, [
    { sql: '(SELECT seller_id FROM market_listings WHERE id=? AND status=\'open\') = ?', params: [listingId, user.id] },
  ]);
  if (row.kind === 'tool') statements.push(q(env, 'UPDATE tools SET listed=0 WHERE id=?', row.tool_id));
  else statements.push(addItemStmt(env, user.id, row.item_key, row.qty));
  statements.push(q(env, "UPDATE market_listings SET status='cancelled', closed_at=? WHERE id=?", now, listingId));
  try {
    await batch(env, statements);
  } catch (_err) {
    throw new GameError('closed', '이미 종료된 매물입니다.', 409);
  }
  return { listing_id: listingId };
}

export async function recentTrades(env, limit = 20, roomId = null) {
  const scope = roomClause('trades', roomId);
  const rows = await all(
    env,
    `SELECT * FROM trades WHERE ${scope.sql} ORDER BY ts DESC LIMIT ?`,
    ...scope.params,
    limit,
  );
  return rows.map((row) => {
    const isTool = row.kind === 'tool';
    return {
      ts: row.ts,
      key: isTool ? `tool:${row.tool_type}` : row.item_key,
      name: isTool
        ? `${row.level ? `+${row.level} ` : ''}${TOOLS[row.tool_type].name}`
        : (ITEMS[row.item_key] || { name: row.item_key }).name,
      icon: isTool ? TOOLS[row.tool_type].icon : (ITEMS[row.item_key] || { icon: '❔' }).icon,
      kind: row.kind,
      level: row.level,
      qty: row.qty,
      price: row.price,
    };
  });
}

/** 최근 24시간 거래 시세. 아이템은 개당, 도구는 개체 가격. */
export async function priceStats(env, now, hours = 24, roomId = null) {
  const scope = roomClause('trades', roomId);
  const rows = await all(
    env,
    `SELECT * FROM trades WHERE ts>=? AND ${scope.sql} ORDER BY ts ASC`,
    now - hours * 3600 * 1000,
    ...scope.params,
  );
  const agg = new Map();
  for (const row of rows) {
    const isTool = row.kind === 'tool';
    const base = isTool ? `tool:${row.tool_type}` : row.item_key;
    const key = isTool ? `${base}:${row.level}` : base;
    const unit = row.price / Math.max(1, row.qty);
    if (!agg.has(base)) agg.set(base, { key: base, count: 0, total: 0, last_price: 0, variants: {} });
    const entry = agg.get(base);
    entry.count += row.qty;
    entry.total += unit * row.qty;
    entry.last_price = Math.round(unit);
    if (!entry.variants[key]) entry.variants[key] = { key, level: row.level, count: 0, total: 0, last_price: 0 };
    const variant = entry.variants[key];
    variant.count += row.qty;
    variant.total += unit * row.qty;
    variant.last_price = Math.round(unit);
  }
  const out = {};
  for (const [base, entry] of agg) {
    entry.avg_price = entry.count ? Math.round(entry.total / entry.count) : 0;
    delete entry.total;
    for (const variant of Object.values(entry.variants)) {
      variant.avg_price = variant.count ? Math.round(variant.total / variant.count) : 0;
      delete variant.total;
    }
    out[base] = entry;
  }
  return out;
}

/* ------------------------------------------------------------------ 랭킹 */

export async function rankings(env, now, roomId = null) {
  await ensureRoomSchema(env);
  const scope = onlineScope(roomId, 'u');
  const [coinRows, enhanceRows, online] = await Promise.all([
    all(
      env,
      `SELECT u.nickname, u.job, u.coins, u.is_bot FROM users u WHERE ${scope.sql} ORDER BY u.coins DESC, u.id ASC LIMIT 20`,
      ...scope.params,
    ),
    all(
      env,
      'SELECT u.nickname, u.job, u.is_bot, SUM(t.level) AS score, COUNT(t.id) AS tools ' +
        `FROM users u JOIN tools t ON t.owner_id = u.id AND t.listed = 0 WHERE ${scope.sql} ` +
        'GROUP BY u.id ORDER BY score DESC, u.coins DESC LIMIT 20',
      ...scope.params,
    ),
    onlineCount(env, now, roomId),
  ]);
  const shape = (r, i, value) => ({
    rank: i + 1,
    nickname: r.nickname,
    job: r.job,
    job_name: JOBS[r.job].name,
    job_icon: JOBS[r.job].icon,
    is_bot: Number(r.is_bot || 0) === 1,
    value,
  });
  return {
    coins: coinRows.map((r, i) => shape(r, i, r.coins)),
    enhance: enhanceRows.map((r, i) => ({ ...shape(r, i, r.score), tools: r.tools })),
    online,
  };
}

/* ------------------------------------------------------------------ 공개 카탈로그 */

export function publicConfig(cdMs = COOLDOWN_MS) {
  return {
    start_coins: START_COINS,
    job_change_cost: JOB_CHANGE_COST,
    max_level: MAX_TOOL_LEVEL,
    max_listings: MAX_MARKET_LISTINGS,
    cooldown: Math.round((cdMs / 1000) * 100) / 100,
    tool_shop_price: TOOL_SHOP_PRICE,
    craft: { coins: CRAFT_COST_COINS, recipes: CRAFT_RECIPES },
    potion: { recipe: POTION_RECIPE, yield: POTION_YIELD },
    activity_supply: ACTIVITY_SUPPLY,
    starter_supply: STARTER_SUPPLY_QTY,
    enhance_blacksmith_only: true,
    jobs: Object.fromEntries(
      Object.entries(JOBS).map(([key, job]) => [
        key,
        {
          name: job.name,
          icon: job.icon,
          tool: job.tool,
          tool_name: TOOLS[job.tool].name,
          action: job.action,
          tagline: job.tagline,
          desc: job.desc,
          buff: job.buff,
        },
      ]),
    ),
    tools: TOOLS,
    items: ITEMS,
    groups: GROUPS,
    group_job: GROUP_JOB,
    hunt_drops: {
      bait: BAIT_DROP_CHANCE,
      dung: DUNG_DROP_CHANCE,
      bone: BONE_DROP_CHANCE,
      scale: SCALE_DROP,
    },
    mining_grades: MINING_GRADES,
    fishing_rounds: FISHING_ROUNDS,
    monsters: MONSTERS.map(([key, name, coins]) => ({
      key,
      name,
      coins,
      hp: MONSTER_HP[key],
      risk: MONSTER_RISK[key],
      counter: COUNTER_DAMAGE[key],
    })),
    warrior: {
      hp_base: WARRIOR_HP_BASE,
      hp_per_level: WARRIOR_HP_PER_LEVEL,
      counter_every: WARRIOR_COUNTER_EVERY,
      counter_damage: COUNTER_DAMAGE,
      stun_ms: STUN_MS,
    },
    farm: {
      start_plots: FARM_START_PLOTS,
      max_plots: FARM_MAX_PLOTS,
      plot_cost: FARM_PLOT_COST,
      crops: FARM_CROPS,
      crop_order: FARM_CROP_ORDER,
      plant_dung: FARM_PLANT_DUNG,
      bait_chance: FARM_BAIT_CHANCE,
    },
    enhance_steps: Object.fromEntries(
      Object.entries(ENHANCE_STEPS).map(([level, step]) => [
        level,
        {
          coins: step[0],
          stones: step[1],
          extra: enhanceExtraList('hammer', Number(level)),
          extras: enhanceExtraByTool(Number(level)),
          base: enhanceDistribution(Number(level) - 1, 0),
          blacksmith: enhanceDistribution(Number(level) - 1, 10),
        },
      ]),
    ),
    shop: {
      tools: Object.fromEntries(Object.keys(TOOLS).map((t) => [t, TOOL_SHOP_PRICE])),
      items: Object.fromEntries(Object.entries(ITEMS).filter(([, v]) => v.buy).map(([k, v]) => [k, v.buy])),
      blacksmith_only: true,
    },
  };
}

export async function enhanceTable(env) {
  return Object.fromEntries(
    Object.entries(ENHANCE_STEPS).map(([level, step]) => [
      level,
      {
        coins: step[0],
        stones: step[1],
        extra: enhanceExtraList('hammer', Number(level)),
        extras: enhanceExtraByTool(Number(level)),
        base: enhanceDistribution(Number(level) - 1, 0),
        blacksmith: enhanceDistribution(Number(level) - 1, 10),
      },
    ]),
  );
}

export async function shopPayload(env) {
  return {
    tools: Object.entries(TOOLS).map(([key, t]) => ({ tool_type: key, name: t.name, icon: t.icon, price: TOOL_SHOP_PRICE })),
    items: Object.entries(ITEMS)
      .filter(([, meta]) => meta.buy || meta.sell)
      .map(([key, meta]) => ({
        key,
        name: meta.name,
        icon: meta.icon,
        buy: meta.buy || null,
        sell: meta.sell || null,
        group: meta.group,
        desc: meta.desc || '',
      })),
  };
}

/* ------------------------------------------------------------------ 의뢰 게시판 */
/**
 * 흐름:
 *  1) 의뢰자가 보상(의뢰금)을 직접 정해 등록 → 보상 코인은 즉시 예치(잠금)
 *  2) 수행자가 조건에 맞는 아이템/도구를 내고 '납품 신청' → 아이템은 에스크로 보류,
 *     의뢰 상태는 pending_approval
 *  3) 의뢰자가 승인하면 아이템 지급 + 의뢰금 지급(completed),
 *     거절하면 아이템을 신청자에게 그대로 돌려주고 의뢰는 open으로 복귀
 */

const QUEST_JOIN =
  'SELECT q.*, r.nickname AS requester_name, c.nickname AS claimer_name, ' +
  'd.id AS delivery_id, d.worker_id AS delivery_worker_id, d.kind AS delivery_kind, ' +
  'd.item_key AS delivery_item_key, d.tool_id AS delivery_tool_id, d.qty AS delivery_qty, ' +
  'd.level AS delivery_level, d.ts AS delivery_ts, w.nickname AS delivery_worker_name ' +
  'FROM quests q JOIN users r ON r.id = q.requester_id ' +
  'LEFT JOIN users c ON c.id = q.claimed_by ' +
  "LEFT JOIN quest_deliveries d ON d.quest_id = q.id AND d.status = 'pending' " +
  'LEFT JOIN users w ON w.id = d.worker_id ';

function questBadge(kind, toolType, itemKey, targetJob) {
  const job = targetJob || (kind === 'tool' ? TOOLS[toolType].job : GROUP_JOB[(ITEMS[itemKey] || {}).group]);
  if (!job || !JOBS[job]) return { job: null, name: '누구나', icon: '📜' };
  return { job, name: JOBS[job].name, icon: JOBS[job].icon };
}

export function questName(q) {
  if (q.kind === 'tool') {
    const tool = TOOLS[q.tool_type];
    return q.min_level > 0 ? `+${q.min_level} 이상 ${tool.name}` : `${tool.name} (등급 무관)`;
  }
  const meta = ITEMS[q.item_key] || { name: q.item_key, icon: '❔' };
  return `${meta.name} ${q.qty}개`;
}

function questIcon(q) {
  return q.kind === 'tool' ? TOOLS[q.tool_type].icon : (ITEMS[q.item_key] || { icon: '❔' }).icon;
}

function deliveryPayload(q) {
  if (!q.delivery_id) return null;
  const kind = q.delivery_kind;
  const name = kind === 'tool'
    ? `${q.delivery_level ? `+${q.delivery_level} ` : ''}${TOOLS[q.tool_type].name}`
    : `${(ITEMS[q.delivery_item_key] || { name: q.delivery_item_key }).name} ${q.delivery_qty}개`;
  return {
    id: q.delivery_id,
    worker_id: q.delivery_worker_id,
    worker: q.delivery_worker_name,
    kind,
    item_key: q.delivery_item_key,
    tool_id: q.delivery_tool_id,
    qty: q.delivery_qty,
    level: q.delivery_level,
    ts: q.delivery_ts,
    name,
  };
}

function questPayload(q, viewer, invMap, tools) {
  const badge = questBadge(q.kind, q.tool_type, q.item_key, q.target_job);
  const mine = viewer ? q.requester_id === viewer.id : false;
  const claimedByMe = viewer ? q.claimed_by === viewer.id : false;
  const delivery = deliveryPayload(q);
  const claimBlocked = q.status === 'claimed' && q.claimed_by && !claimedByMe;
  const open = q.status === 'open' || q.status === 'claimed';

  let have = 0;
  let deliverableToolId = null;
  if (q.kind === 'item') {
    have = invMap.get(q.item_key) || 0;
  } else {
    const usable = (tools || [])
      .filter((t) => t.tool_type === q.tool_type && !t.listed && t.level >= q.min_level)
      .sort((a, b) => a.level - b.level);
    if (usable.length) {
      have = usable[0].level;
      deliverableToolId = usable[0].id;
    }
  }
  const canDeliver = !!viewer && !mine && open && !claimBlocked
    && have >= (q.kind === 'item' ? q.qty : 1);
  return {
    id: q.id,
    kind: q.kind,
    item_key: q.item_key,
    tool_type: q.tool_type,
    min_level: q.min_level,
    qty: q.qty,
    reward: q.reward,
    target_job: q.target_job,
    note: q.note,
    status: q.status,
    created_at: q.created_at,
    requester: q.requester_name,
    requester_id: q.requester_id,
    claimed_by: q.claimed_by,
    claimed_by_name: q.claimer_name || null,
    name: questName(q),
    icon: questIcon(q),
    badge,
    mine,
    claimed_by_me: claimedByMe,
    can_deliver: canDeliver,
    have,
    need: q.kind === 'item' ? q.qty : q.min_level,
    deliverable_tool_id: deliverableToolId,
    delivery,
    my_delivery: !!(delivery && viewer && delivery.worker_id === viewer.id),
  };
}

export async function createQuest(env, user, data, now) {
  const kind = data.kind === 'tool' ? 'tool' : data.kind === 'item' ? 'item' : null;
  if (!kind) throw new GameError('bad_kind', '의뢰 종류를 선택해 주세요.');
  const reward = Math.floor(Number(data.reward));
  if (!Number.isFinite(reward) || reward < 1 || reward > QUEST_REWARD_MAX) {
    throw new GameError('bad_reward', `보상은 1~${QUEST_REWARD_MAX} 코인입니다.`);
  }
  let itemKey = null;
  let toolType = null;
  let minLevel = 0;
  let qty = 1;
  if (kind === 'item') {
    itemKey = String(data.item_key || '');
    if (!ITEMS[itemKey]) throw new GameError('bad_item', '의뢰할 수 없는 아이템입니다.');
    qty = Number(data.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) throw new GameError('bad_qty', '수량은 1~99개입니다.');
  } else {
    toolType = String(data.tool_type || '');
    if (!TOOLS[toolType]) throw new GameError('bad_tool', '알 수 없는 도구입니다.');
    minLevel = Number(data.min_level);
    if (!Number.isInteger(minLevel) || minLevel < 0 || minLevel > MAX_TOOL_LEVEL) {
      throw new GameError('bad_level', `목표 강화 단계는 0~${MAX_TOOL_LEVEL}입니다.`);
    }
  }
  const targetJob = JOBS[data.target_job] ? data.target_job : null;
  const note = String(data.note || '').trim().slice(0, QUEST_NOTE_MAX) || null;
  const room = await roomOf(env, user.id);
  checkPlaying(room);
  const roomId = room ? room.id : null;

  if (user.coins < reward) throw new GameError('not_enough_coins', `보상 ${reward} 코인을 걸 수 없습니다.`);
  const open = await first(
    env,
    "SELECT COUNT(*) AS n FROM quests WHERE requester_id=? AND status IN ('open','claimed','pending_approval')",
    user.id,
  );
  if (open && open.n >= MAX_OPEN_QUESTS) {
    throw new GameError('too_many', `동시에 최대 ${MAX_OPEN_QUESTS}개까지 의뢰할 수 있습니다.`);
  }

  const statements = guards(env, [
    { sql: '(SELECT coins FROM users WHERE id=?) >= ?', params: [user.id, reward] },
    {
      sql: "(SELECT COUNT(*) FROM quests WHERE requester_id=? AND status IN ('open','claimed','pending_approval')) < ?",
      params: [user.id, MAX_OPEN_QUESTS],
    },
  ]);
  statements.push(q(env, 'UPDATE users SET coins=coins-? WHERE id=?', reward, user.id));
  statements.push(
    q(
      env,
      'INSERT INTO quests(requester_id, kind, item_key, tool_type, min_level, qty, reward, target_job, note, status, created_at, room_id) ' +
        "VALUES(?,?,?,?,?,?,?,?,?,'open',?,?) RETURNING id",
      user.id,
      kind,
      itemKey,
      toolType,
      minLevel,
      qty,
      reward,
      targetJob,
      note,
      now,
      roomId,
    ),
  );
  statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'quest_create', kind, now));
  const res = await batch(env, statements);
  const inserted = res.find((r) => r.results && r.results.length && r.results[0].id);
  const id = inserted ? inserted.results[0].id : null;
  return questById(env, id, user);
}

async function questById(env, id, viewer) {
  const row = await first(env, `${QUEST_JOIN} WHERE q.id=?`, id);
  if (!row) return null;
  const ctx = await loadViewerContext(env, viewer);
  return questPayload(row, viewer, ctx.inv, ctx.tools);
}

async function loadViewerContext(env, viewer) {
  const [invRows, toolRows] = await Promise.all([
    viewer ? all(env, 'SELECT item_key, qty FROM inventory WHERE user_id=? AND qty>0', viewer.id) : [],
    viewer ? all(env, 'SELECT * FROM tools WHERE owner_id=? AND listed=0', viewer.id) : [],
  ]);
  return { inv: new Map(invRows.map((r) => [r.item_key, r.qty])), tools: toolRows };
}

export async function questBoard(env, viewer, now) {
  const room = viewer ? await roomOf(env, viewer.id) : null;
  const scope = roomClause('q', room ? room.id : null);
  // 10분 넘게 잡고 있는 '수락 중'은 자동으로 풀어 준다.
  await run(
    env,
    "UPDATE quests SET status='open', claimed_by=NULL, claimed_at=NULL WHERE status='claimed' AND claimed_at < ?",
    now - QUEST_CLAIM_TTL_MS,
  );
  const [rows, postedRows, claimedRows, ctx] = await Promise.all([
    all(
      env,
      `${QUEST_JOIN} WHERE q.status IN ('open','claimed','pending_approval') AND ${scope.sql} ` +
        "ORDER BY CASE q.status WHEN 'open' THEN 0 WHEN 'claimed' THEN 1 ELSE 2 END, q.created_at DESC LIMIT 60",
      ...scope.params,
    ),
    viewer ? all(env, `${QUEST_JOIN} WHERE q.requester_id=? ORDER BY q.created_at DESC LIMIT 20`, viewer.id) : [],
    viewer ? all(env, `${QUEST_JOIN} WHERE (q.claimed_by=? OR d.worker_id=?) AND q.status IN ('claimed','pending_approval') ORDER BY q.created_at DESC LIMIT 20`, viewer.id, viewer.id) : [],
    loadViewerContext(env, viewer),
  ]);
  const shape = (q) => questPayload(q, viewer, ctx.inv, ctx.tools);
  const board = rows.map(shape);
  return {
    quests: board,
    posted: postedRows.map(shape),
    claimed: claimedRows.map(shape),
    counts: {
      open: board.filter((q) => q.status === 'open').length,
      pending: board.filter((q) => q.status === 'pending_approval').length,
      total: board.length,
    },
  };
}

export async function claimQuest(env, user, questId, now) {
  const [room, quest] = await Promise.all([
    roomOf(env, user.id),
    first(env, 'SELECT * FROM quests WHERE id=?', questId),
  ]);
  checkPlaying(room);
  if (!quest) throw new GameError('no_quest', '의뢰를 찾을 수 없습니다.', 404);
  assertSameRoom(room, quest.room_id);
  if (quest.requester_id === user.id) throw new GameError('own_quest', '내 의뢰는 내가 수락할 수 없습니다.');
  if (quest.status !== 'open') throw new GameError('closed', '이미 누군가 수락했거나 끝난 의뢰입니다.', 409);
  const statements = guards(env, [
    { sql: "(SELECT status FROM quests WHERE id=?) = 'open'", params: [questId] },
    { sql: '(SELECT requester_id FROM quests WHERE id=?) != ?', params: [questId, user.id] },
  ]);
  statements.push(q(env, "UPDATE quests SET status='claimed', claimed_by=?, claimed_at=? WHERE id=?", user.id, now, questId));
  try {
    await batch(env, statements);
  } catch (_err) {
    throw new GameError('closed', '이미 누군가 수락한 의뢰입니다.', 409);
  }
  return { quest_id: questId, status: 'claimed' };
}

export async function releaseQuest(env, user, questId, now) {
  const [room, quest] = await Promise.all([
    roomOf(env, user.id),
    first(env, 'SELECT * FROM quests WHERE id=?', questId),
  ]);
  checkPlaying(room);
  if (!quest) throw new GameError('no_quest', '의뢰를 찾을 수 없습니다.', 404);
  if (quest.claimed_by !== user.id || quest.status !== 'claimed') {
    throw new GameError('not_claimant', '내가 수락 중인 의뢰가 아닙니다.', 409);
  }
  const statements = guards(env, [
    { sql: "(SELECT status FROM quests WHERE id=? AND claimed_by=?) = 'claimed'", params: [questId, user.id] },
  ]);
  statements.push(q(env, "UPDATE quests SET status='open', claimed_by=NULL, claimed_at=NULL WHERE id=?", questId));
  try {
    await batch(env, statements);
  } catch (_err) {
    throw new GameError('not_claimant', '이미 상태가 바뀌었습니다.', 409);
  }
  return { quest_id: questId, status: 'open' };
}

export async function cancelQuest(env, user, questId, now) {
  const [room, quest] = await Promise.all([
    roomOf(env, user.id),
    first(env, 'SELECT * FROM quests WHERE id=?', questId),
  ]);
  checkPlaying(room);
  if (!quest || quest.requester_id !== user.id) throw new GameError('no_quest', '내 의뢰를 찾을 수 없습니다.', 404);
  if (quest.status === 'pending_approval') {
    throw new GameError('pending', '납품 검토 중에는 취소할 수 없습니다. 먼저 승인 또는 거절해 주세요.', 409);
  }
  if (quest.status !== 'open' && quest.status !== 'claimed') {
    throw new GameError('closed', '이미 끝난 의뢰입니다.', 409);
  }
  const statements = guards(env, [
    {
      sql: "(SELECT status FROM quests WHERE id=? AND requester_id=?) IN ('open','claimed')",
      params: [questId, user.id],
    },
  ]);
  statements.push(q(env, 'UPDATE users SET coins=coins+? WHERE id=?', quest.reward, user.id));
  statements.push(q(env, "UPDATE quests SET status='cancelled', closed_at=? WHERE id=?", now, questId));
  statements.push(
    q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'quest_cancel', String(questId), now),
  );
  try {
    await batch(env, statements);
  } catch (_err) {
    throw new GameError('closed', '이미 끝난 의뢰입니다.', 409);
  }
  return { quest_id: questId, refund: quest.reward };
}

/** 납품 '신청' — 아이템/도구를 에스크로로 옮기고 의뢰자를 기다린다. */
export async function deliverQuest(env, user, questId, toolId, now) {
  const [room, quest] = await Promise.all([
    roomOf(env, user.id),
    first(env, `${QUEST_JOIN} WHERE q.id=?`, questId),
  ]);
  checkPlaying(room);
  if (!quest) throw new GameError('no_quest', '의뢰를 찾을 수 없습니다.', 404);
  assertSameRoom(room, quest.room_id);
  if (quest.requester_id === user.id) throw new GameError('own_quest', '내 의뢰에는 납품할 수 없습니다.');
  if (quest.status === 'pending_approval') {
    throw new GameError('pending', '이미 납품 신청이 들어와 의뢰자의 승인을 기다리는 중입니다.', 409);
  }
  if (quest.status === 'completed' || quest.status === 'cancelled') {
    throw new GameError('closed', '이미 끝난 의뢰입니다.', 409);
  }
  if (quest.status === 'claimed' && quest.claimed_by && quest.claimed_by !== user.id) {
    throw new GameError('claimed_by_other', `${quest.claimer_name || '다른 유저'}님이 수락 중인 의뢰입니다.`, 409);
  }

  const commonChecks = [
    { sql: "(SELECT status FROM quests WHERE id=?) IN ('open','claimed')", params: [questId] },
    { sql: '(SELECT requester_id FROM quests WHERE id=?) != ?', params: [questId, user.id] },
    { sql: 'COALESCE((SELECT claimed_by FROM quests WHERE id=?), -1) IN (-1, ?)', params: [questId, user.id] },
  ];
  const statements = guards(env, commonChecks);
  let deliveryKind = 'item';
  let deliveryItem = null;
  let deliveryTool = null;
  let deliveryQty = quest.qty;
  let deliveryLevel = null;

  if (quest.kind === 'tool') {
    deliveryKind = 'tool';
    let tool = null;
    if (Number.isInteger(Number(toolId)) && Number(toolId) > 0) {
      tool = await first(env, 'SELECT * FROM tools WHERE id=? AND owner_id=? AND listed=0', Number(toolId), user.id);
      if (!tool || tool.tool_type !== quest.tool_type || tool.level < quest.min_level) tool = null;
    }
    if (!tool) {
      tool = await first(
        env,
        'SELECT * FROM tools WHERE owner_id=? AND tool_type=? AND listed=0 AND level>=? ORDER BY level ASC LIMIT 1',
        user.id,
        quest.tool_type,
        quest.min_level,
      );
    }
    if (!tool) throw new GameError('no_tool', '조건에 맞는 도구가 없습니다.');
    statements.push(
      guardStmt(env, '(SELECT owner_id FROM tools WHERE id=? AND listed=0 AND tool_type=? AND level>=?) = ?', [
        tool.id,
        quest.tool_type,
        quest.min_level,
        user.id,
      ]),
    );
    statements.push(q(env, 'UPDATE tools SET listed=1 WHERE id=?', tool.id)); // 에스크로 잠금
    deliveryTool = tool.id;
    deliveryQty = 1;
    deliveryLevel = tool.level;
  } else {
    if ((await itemQty(env, user.id, quest.item_key)) < quest.qty) {
      throw new GameError('not_enough_items', `${ITEMS[quest.item_key].name}이(가) ${quest.qty}개 필요합니다.`);
    }
    statements.push(
      guardStmt(env, `(SELECT qty FROM inventory WHERE user_id=? AND item_key='${quest.item_key}') >= ?`, [
        user.id,
        quest.qty,
      ]),
    );
    statements.push(addItemStmt(env, user.id, quest.item_key, -quest.qty));
    statements.push(
      guardStmt(env, `(SELECT qty FROM inventory WHERE user_id=? AND item_key='${quest.item_key}') >= 0`, [user.id]),
    );
    deliveryItem = quest.item_key;
  }

  statements.push(
    q(env, "UPDATE quests SET status='pending_approval', claimed_by=? WHERE id=?", user.id, questId),
  );
  statements.push(
    q(
      env,
      'INSERT INTO quest_deliveries(quest_id, worker_id, requester_id, reward, kind, item_key, tool_id, qty, level, status, ts) ' +
        "VALUES(?,?,?,?,?,?,?,?,?,'pending',?)",
      questId,
      user.id,
      quest.requester_id,
      quest.reward,
      deliveryKind,
      deliveryItem,
      deliveryTool,
      deliveryQty,
      deliveryLevel,
      now,
    ),
  );
  statements.push(
    q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'quest_deliver', String(questId), now),
  );

  try {
    await batch(env, statements);
  } catch (err) {
    const msg = String(err.message);
    if (/UNIQUE/i.test(msg)) throw new GameError('pending', '이미 납품 신청이 들어온 의뢰입니다.', 409);
    if (/tx_guard|CHECK/i.test(msg)) throw new GameError('state_changed', '상태가 바뀌었습니다. 새로고침 후 다시 시도하세요.', 409);
    throw err;
  }
  return { quest_id: questId, status: 'pending_approval', reward: quest.reward, name: questName(quest) };
}

/** 의뢰자 승인 — 보류된 아이템을 받고, 예치된 의뢰금을 수행자에게 지급. */
export async function approveQuest(env, user, questId, now) {
  const [room, quest] = await Promise.all([
    roomOf(env, user.id),
    first(env, `${QUEST_JOIN} WHERE q.id=?`, questId),
  ]);
  checkPlaying(room);
  if (!quest || quest.requester_id !== user.id) throw new GameError('no_quest', '내 의뢰를 찾을 수 없습니다.', 404);
  if (quest.status !== 'pending_approval') throw new GameError('not_pending', '승인을 기다리는 납품이 없습니다.', 409);
  const delivery = await first(env, "SELECT * FROM quest_deliveries WHERE quest_id=? AND status='pending'", questId);
  if (!delivery) throw new GameError('not_pending', '승인을 기다리는 납품이 없습니다.', 409);

  const statements = guards(env, [
    {
      sql: "(SELECT requester_id FROM quests WHERE id=? AND status='pending_approval') = ?",
      params: [questId, user.id],
    },
    { sql: "EXISTS(SELECT 1 FROM quest_deliveries WHERE quest_id=? AND status='pending')", params: [questId] },
  ]);
  statements.push(q(env, 'UPDATE users SET coins=coins+? WHERE id=?', delivery.reward, delivery.worker_id));
  if (delivery.kind === 'tool') {
    statements.push(q(env, 'UPDATE tools SET owner_id=?, listed=0 WHERE id=?', user.id, delivery.tool_id));
  } else {
    statements.push(addItemStmt(env, user.id, delivery.item_key, delivery.qty));
  }
  statements.push(q(env, "UPDATE quests SET status='completed', closed_at=? WHERE id=?", now, questId));
  statements.push(
    q(env, "UPDATE quest_deliveries SET status='approved', resolved_at=? WHERE quest_id=? AND status='pending'", now, questId),
  );
  statements.push(
    q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'quest_approve', String(questId), now),
  );
  try {
    await batch(env, statements);
  } catch (_err) {
    throw new GameError('state_changed', '상태가 바뀌었습니다. 새로고침 후 다시 시도하세요.', 409);
  }
  return {
    quest_id: questId,
    status: 'completed',
    reward: delivery.reward,
    worker_id: delivery.worker_id,
    name: questName(quest),
  };
}

/** 의뢰자 거절 — 보류된 아이템을 신청자에게 그대로 돌려주고 의뢰는 다시 열린다. */
export async function rejectQuest(env, user, questId, now) {
  const [room, quest] = await Promise.all([
    roomOf(env, user.id),
    first(env, `${QUEST_JOIN} WHERE q.id=?`, questId),
  ]);
  checkPlaying(room);
  if (!quest || quest.requester_id !== user.id) throw new GameError('no_quest', '내 의뢰를 찾을 수 없습니다.', 404);
  if (quest.status !== 'pending_approval') throw new GameError('not_pending', '승인을 기다리는 납품이 없습니다.', 409);
  const delivery = await first(env, "SELECT * FROM quest_deliveries WHERE quest_id=? AND status='pending'", questId);
  if (!delivery) throw new GameError('not_pending', '승인을 기다리는 납품이 없습니다.', 409);

  const statements = guards(env, [
    {
      sql: "(SELECT requester_id FROM quests WHERE id=? AND status='pending_approval') = ?",
      params: [questId, user.id],
    },
    { sql: "EXISTS(SELECT 1 FROM quest_deliveries WHERE quest_id=? AND status='pending')", params: [questId] },
  ]);
  if (delivery.kind === 'tool') {
    statements.push(q(env, 'UPDATE tools SET listed=0 WHERE id=? AND owner_id=?', delivery.tool_id, delivery.worker_id));
  } else {
    statements.push(addItemStmt(env, delivery.worker_id, delivery.item_key, delivery.qty));
  }
  statements.push(q(env, "UPDATE quests SET status='open', claimed_by=NULL, claimed_at=NULL WHERE id=?", questId));
  statements.push(
    q(env, "UPDATE quest_deliveries SET status='rejected', resolved_at=? WHERE quest_id=? AND status='pending'", now, questId),
  );
  statements.push(
    q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'quest_reject', String(questId), now),
  );
  try {
    await batch(env, statements);
  } catch (_err) {
    throw new GameError('state_changed', '상태가 바뀌었습니다. 새로고침 후 다시 시도하세요.', 409);
  }
  return { quest_id: questId, status: 'open', worker_id: delivery.worker_id };
}
