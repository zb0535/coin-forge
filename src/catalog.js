/**
 * 게임 데이터 정의 — 직업, 도구, 아이템, 강화 확률, 제작, 상점.
 * 순수 데이터/계산만 담당하므로 DB나 Workers API에 의존하지 않는다.
 */

export const START_COINS = 500;
export const JOB_CHANGE_COST = 2000;
export const MAX_MARKET_LISTINGS = 8;
export const COOLDOWN_MS = 2000;
export const MAX_TOOL_LEVEL = 10;

/** 기본 난수원. 테스트에서는 결정적 rng를 주입한다. */
export const defaultRng = { random: () => Math.random() };

/* ------------------------------------------------------------------ 직업 */

export const JOBS = {
  blacksmith: {
    name: '대장장이',
    icon: '🔨',
    tool: 'hammer',
    action: '광석 채굴',
    tagline: '강화 전용 · 상점 전용',
    desc: '광맥을 캐 강화석·철·미스릴을 얻는다. 모든 직업의 도구를 제작하고, 모든 도구를 강화할 수 있는 유일한 직업이다(성공률 +10%p). 대장간 상점도 대장장이만 이용한다.',
    buff: 'enhance only',
  },
  fisher: {
    name: '낚시꾼',
    icon: '🎣',
    tool: 'rod',
    action: '낚시하기',
    tagline: '희귀 어종 · 보물상자',
    desc: '낚싯대 등급이 높을수록 황금 잉어, 심해 참치, 보물상자가 걸린다. 잡은 물고기는 상점에 팔거나 장터에 올린다. 낚싯대 강화는 대장장이에게 의뢰한다.',
    buff: 'rare catch',
  },
  farmer: {
    name: '농부',
    icon: '🌾',
    tool: 'hoe',
    action: '수확하기',
    tagline: '황금 사과 · 만드라고라',
    desc: '호미 등급이 높을수록 황금 사과와 만드라고라가 열린다. 수확물은 상점에 팔거나 장터에 올린다. 호미 강화는 대장장이에게 의뢰한다.',
    buff: 'rare crop',
  },
  warrior: {
    name: '용사',
    icon: '⚔️',
    tool: 'sword',
    action: '사냥하기',
    tagline: '상위 몬스터 · 전리품',
    desc: '검 등급이 높을수록 강한 몬스터와 마주친다. 처치하면 코인과 강화석·미스릴을 얻고, 슬라임·고블린에게서는 마수 뼈, 고블린 이상에게서는 용의 비늘도 나온다. 검 강화는 대장장이에게 의뢰한다.',
    buff: 'hunt coins + ore',
  },
};

export const TOOLS = {
  hammer: { name: '망치', icon: '🔨', job: 'blacksmith' },
  rod: { name: '낚싯대', icon: '🎣', job: 'fisher' },
  hoe: { name: '호미', icon: '🌾', job: 'farmer' },
  sword: { name: '검', icon: '⚔️', job: 'warrior' },
};

/* ------------------------------------------------------------------ 아이템 */

export const ITEMS = {
  stone: { name: '강화석', icon: '💎', sell: 30, buy: 90, group: 'material' },
  iron: { name: '철', icon: '⛓️', sell: 18, buy: 55, group: 'material' },
  mithril: { name: '미스릴', icon: '🔮', sell: 140, buy: 320, group: 'material' },

  monster_bone: { name: '마수 뼈', icon: '🦴', sell: 22, group: 'monster' },
  monster_dung: { name: '몬스터 배설물', icon: '💩', sell: 15, group: 'monster' },
  dragon_scale: { name: '용의 비늘', icon: '🐉', sell: 130, group: 'monster' },

  carp: { name: '잉어', icon: '🐟', sell: 6, group: 'fish' },
  salmon: { name: '은빛 송어', icon: '🐠', sell: 14, group: 'fish' },
  golden_carp: { name: '황금 잉어', icon: '✨', sell: 60, group: 'fish' },
  deep_tuna: { name: '심해 참치', icon: '🐋', sell: 150, group: 'fish' },
  treasure_box: { name: '보물상자', icon: '🧰', sell: 120, group: 'fish' },

  wheat: { name: '밀', icon: '🌾', sell: 6, group: 'crop' },
  pumpkin: { name: '호박', icon: '🎃', sell: 16, group: 'crop' },
  golden_apple: { name: '황금 사과', icon: '🍎', sell: 70, group: 'crop' },
  mandrake: { name: '만드라고라', icon: '🌱', sell: 160, group: 'crop' },
  bait: {
    name: '미끼',
    icon: '🪱',
    sell: 12,
    group: 'crop',
    desc: '낚시 1회에 1개. 농부가 수확할 때 얻는다.',
  },
  potion: {
    name: '체력 포션',
    icon: '🧪',
    sell: 25,
    group: 'potion',
    desc: '사냥 1회에 1개. 농부가 작물로 양조한다.',
  },

  charm: {
    name: '보호 부적',
    icon: '🧿',
    sell: 100,
    buy: 900,
    group: 'consumable',
    desc: '강화할 때 함께 쓰면 파괴를 막고 유지로 바꾼다.',
  },
};

export const GROUPS = { material: '재료', fish: '물고기', crop: '작물', monster: '전리품', potion: '포션', consumable: '소모품' };

export const RARE_KEYS = new Set(['golden_carp', 'deep_tuna', 'treasure_box', 'golden_apple', 'mandrake', 'mithril', 'dragon_scale']);

export const TOOL_SHOP_PRICE = 450;
export const CRAFT_COST_COINS = 80;

/** 도구 제작 레시피 — 대장장이의 광석 + 다른 세 직업의 물건이 함께 들어간다. */
export const CRAFT_RECIPES = {
  hammer: { iron: 3, stone: 2, salmon: 1, wheat: 2, monster_dung: 1 },
  rod: { iron: 3, stone: 2, carp: 2, wheat: 2, monster_dung: 1 },
  hoe: { iron: 3, stone: 2, salmon: 1, pumpkin: 1, monster_dung: 1 },
  sword: { iron: 3, stone: 2, carp: 1, wheat: 2, monster_dung: 1 },
};

/** 농부의 포션 양조 — 작물로 체력 포션을 만든다. */
export const POTION_RECIPE = { wheat: 2, pumpkin: 1 };
export const POTION_YIELD = 2;

/* ------------------------------------------------------- 4인 방 · 환생 */

/** 한 방의 정원 — 4직업 각 1명. */
export const ROOM_SIZE = 4;
/** 방 코드 길이(영문 대문자 + 숫자, 혼동되는 글자는 뺀다). */
export const ROOM_CODE_LENGTH = 6;
/** 환생 코인 강화 최대 레벨과 레벨별 소모량. */
export const REBIRTH_MAX_LEVEL = 5;
export const REBIRTH_UPGRADE_COSTS = [2, 3, 4, 5, 6];
/** 진행도가 아무리 낮아도 이만큼은 환생 코인 풀로 나온다. */
export const REBIRTH_BASE_POOL = 4;
/** 낚시꾼 줄다리기 기본 제한 시간 — 환생 레벨마다 +150ms. */
export const TUG_WINDOW_MS = 1800;

/**
 * 직업별 영구 환생 효과.
 *   🔨 대장장이 — 강화 성공률 +2%p/L, 강화·제작 코인 -5%/L
 *   🎣 낚시꾼  — 희귀 어종 확률 +5%p/L, 줄다리기 판정 +150ms/L
 *   🌾 농부    — 작물 성장 시간 -10%/L, 수확 미끼 확률 +6%p/L
 *   ⚔️ 용사    — 공격력 +3/L, 최대 HP +20/L, 배설물·용의 비늘 드랍 +5%p/L
 */
export function rebirthEffects(job, level) {
  const lv = Math.max(0, Math.min(REBIRTH_MAX_LEVEL, Number(level) || 0));
  return {
    level: lv,
    enhance_bonus: job === 'blacksmith' ? 2 * lv : 0,
    cost_discount: job === 'blacksmith' ? Math.round(0.05 * lv * 100) / 100 : 0,
    rare_bonus: job === 'fisher' ? Math.round(0.05 * lv * 100) / 100 : 0,
    tug_extra_ms: job === 'fisher' ? 150 * lv : 0,
    grow_speedup: job === 'farmer' ? Math.round(0.1 * lv * 100) / 100 : 0,
    bait_bonus: job === 'farmer' ? Math.round(0.06 * lv * 100) / 100 : 0,
    attack_bonus: job === 'warrior' ? 3 * lv : 0,
    hp_bonus: job === 'warrior' ? 20 * lv : 0,
    drop_bonus: job === 'warrior' ? 0.05 * lv : 0,
  };
}

/** 화면에 그대로 찍는 직업별 환생 버프 문구(현재 레벨 기준 값). */
export function rebirthBuffLines(job, level) {
  const lv = Math.max(0, Math.min(REBIRTH_MAX_LEVEL, Number(level) || 0));
  if (job === 'blacksmith') {
    return [`강화 성공률 +${2 * lv}%p`, `강화·제작 코인 -${5 * lv}%`];
  }
  if (job === 'fisher') {
    return [`희귀 어종 확률 +${5 * lv}%p`, `줄다리기 판정 +${150 * lv}ms`];
  }
  if (job === 'farmer') {
    return [`작물 성장 시간 -${10 * lv}%`, `수확 미끼 확률 +${6 * lv}%p`];
  }
  return [`공격력 +${3 * lv}`, `최대 HP +${20 * lv}`, `배설물·용의 비늘 드랍 +${5 * lv}%p`];
}

/** 환생 코인 강화를 한 단계 올릴 때 드는 코인. */
export function rebirthUpgradeCost(level) {
  const lv = Number(level) || 0;
  if (lv >= REBIRTH_MAX_LEVEL) return null;
  return REBIRTH_UPGRADE_COSTS[Math.max(0, lv)];
}

/* 의뢰 게시판 */
export const MAX_OPEN_QUESTS = 6;
export const QUEST_CLAIM_TTL_MS = 10 * 60 * 1000;
export const QUEST_REWARD_MAX = 100000;
export const QUEST_NOTE_MAX = 40;

/** 아이템 종류별 추천 직업 */
export const GROUP_JOB = { fish: 'fisher', crop: 'farmer', material: 'blacksmith', monster: 'warrior', potion: 'farmer' };

/**
 * 대장장이 채굴 판정 보정.
 *   perfect — 드랍이 1개씩 늘고 미스릴·강화석 보너스
 *   good    — 기본
 *   miss    — 철 1개 또는 빈손
 */
export function applyMiningGrade(result, grade, rng = defaultRng) {
  const items = { ...result.items };
  const total = Object.values(items).reduce((s, v) => s + v, 0);
  if (grade === 'miss') {
    return { ...result, items: total > 0 ? { iron: 1 } : {} };
  }
  if (grade === 'perfect') {
    if (total <= 0) return { ...result, items: { stone: 1 } };
    for (const key of Object.keys(items)) items[key] += 1;
    if (rng.random() < 0.4) items.mithril = (items.mithril || 0) + 1;
    return { ...result, items };
  }
  return result;
}

/** 낚시꾼 줄다리기 — 성공 라운드 수만큼 등급이 올라간 것으로 친다. */
export function fishingLevel(level, hits) {
  const bonus = Math.max(0, Math.min(FISHING_ROUNDS, Number(hits) || 0));
  return Math.min(MAX_TOOL_LEVEL, level + bonus);
}

/**
 * 희귀 드랍 가중치를 목표 비중까지 끌어올린다(나머지는 일반 드랍이 나눠 가진다).
 * bonus 는 0~1 사이의 '확률 포인트'다(0.05 = +5%p).
 */
export function boostRare(entries, bonus) {
  const add = Math.max(0, Math.min(0.9, Number(bonus) || 0));
  if (!add) return entries;
  const total = entries.reduce((s, e) => s + e.weight, 0) || 1;
  const rare = entries.filter((e) => RARE_KEYS.has(e.key));
  const common = entries.filter((e) => !RARE_KEYS.has(e.key));
  if (!rare.length || !common.length) return entries;
  const rareWeight = rare.reduce((s, e) => s + e.weight, 0);
  const commonWeight = total - rareWeight;
  const rareShare = rareWeight / total;
  const targetShare = Math.min(0.9, rareShare + add);
  const out = entries.map((e) => ({ ...e }));
  const rareScale = targetShare / rareShare;
  const commonScale = (1 - targetShare) / (1 - rareShare);
  for (const e of out) {
    e.weight *= RARE_KEYS.has(e.key) ? rareScale : commonScale;
  }
  return out;
}

/**
 * 직업별 활동 1회에 소모하는 순환 자원.
 *   낚시꾼 ← 농부의 미끼 · 농부 ← 용사의 배설물(비료) · 용사 ← 농부의 포션
 * 대장장이는 자기 활동(채굴)에 소모품이 없다.
 */
export const ACTIVITY_SUPPLY = { fisher: 'bait', farmer: 'monster_dung', warrior: 'potion' };

/** 가입·전직 때 주는 스타터 키트 수량 — 바로 활동해 볼 수 있게. */
export const STARTER_SUPPLY_QTY = 5;

/** 소모 자원이 떨어졌을 때 안내 문구. */
export const ACTIVITY_SUPPLY_HINT = {
  bait: '미끼가 부족합니다. 농부에게 의뢰하거나 장터에서 구하세요.',
  monster_dung: '비료(몬스터 배설물)가 부족합니다. 용사에게 의뢰하거나 장터에서 구하세요.',
  potion: '포션이 부족합니다. 농부에게 의뢰하거나 장터에서 구하세요.',
};

/** 드랍 확률 — UI 배지에도 그대로 쓴다. */
export const BAIT_DROP_CHANCE = 0.55;
export const DUNG_DROP_CHANCE = 0.55;
export const BONE_DROP_CHANCE = { slime: 0.45, goblin: 0.3 };
export const SCALE_DROP = { base: 0.04, per_level: 0.015, per_tier: 0.03, max: 0.7 };

/* ------------------------------------------------------- 직업별 미니게임 */

/** 대장장이 채굴 판정 */
export const MINING_GRADES = ['perfect', 'good', 'miss'];

/** 낚시꾼 줄다리기 — 성공 라운드 수(0~3) */
export const FISHING_ROUNDS = 3;

/** 농부 방치형 농장 */
export const FARM_START_PLOTS = 2;
export const FARM_MAX_PLOTS = 6;
export const FARM_PLOT_COST = { 3: 300, 4: 600, 5: 1000, 6: 1500 };
export const FARM_PLANT_DUNG = 1;
export const FARM_BAIT_CHANCE = 0.55;
export const FARM_CROPS = {
  wheat: { name: '밀', icon: '🌾', item: 'wheat', grow_sec: 15, qty: [1, 2], unlock_cost: 0 },
  pumpkin: { name: '호박', icon: '🎃', item: 'pumpkin', grow_sec: 30, qty: [1, 1], unlock_cost: 200 },
  golden_apple: { name: '황금 사과', icon: '🍎', item: 'golden_apple', grow_sec: 60, qty: [1, 1], unlock_cost: 500 },
  mandrake: { name: '만드라고라', icon: '🌱', item: 'mandrake', grow_sec: 120, qty: [1, 1], unlock_cost: 1200 },
};
export const FARM_CROP_ORDER = ['wheat', 'pumpkin', 'golden_apple', 'mandrake'];

/** 용사 던전 클리커 — 몬스터별 체력·위험도 */
export const MONSTER_HP = { slime: 20, goblin: 40, orc: 80, golem: 140, dragon: 220 };
export const MONSTER_RISK = { slime: '안전', goblin: '보통', orc: '위험', golem: '매우 위험', dragon: '재앙' };

/** 용사 클리커 — 용사 체력·반격·기절 */
export const WARRIOR_HP_BASE = 100;
export const WARRIOR_HP_PER_LEVEL = 10;
export const WARRIOR_COUNTER_EVERY = 3;
export const COUNTER_DAMAGE = { slime: 15, goblin: 22, orc: 30, golem: 40, dragon: 52 };
export const STUN_MS = 5000;


/* ------------------------------------------------------------------ 강화 */
/** 목표 단계: [코인, 강화석, 성공%, 유지%, 하락%, 파괴%] */
export const ENHANCE_STEPS = {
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
};

export const ENHANCE_OUTCOMES = ['success', 'maintain', 'down', 'destroy'];

export function enhanceBonus(job) {
  return job === 'blacksmith' ? 10 : 0;
}

export function enhanceCost(level) {
  const step = ENHANCE_STEPS[level + 1];
  if (!step) throw new Error('max_level');
  return { coins: step[0], stones: step[1] };
}

/**
 * +4강부터 추가로 필요한 다른 직업의 자원 — 도구별 순환 재료.
 * 대장장이가 강화하지만, 재료는 혼자서 만들 수 없어 다른 직업의 손이 필요하다.
 *   망치 ← 낚시꾼(물고기) · 농부(작물) · 용사(전리품)
 *   낚싯대 ← 농부(작물) · 대장장이(철·미스릴)
 *   호미 ← 용사(마수 뼈·용의 비늘) · 대장장이(철·미스릴)
 *   검 ← 낚시꾼(물고기) · 대장장이(철·미스릴)
 */
export const TOOL_EXTRA_MATERIALS = {
  hammer: {
    4: { salmon: 2, pumpkin: 2 },
    5: { golden_carp: 1, golden_apple: 1 },
    6: { golden_carp: 2, golden_apple: 2, dragon_scale: 1 },
    7: { deep_tuna: 1, mandrake: 1, dragon_scale: 2 },
    8: { deep_tuna: 2, mandrake: 2, dragon_scale: 3 },
    9: { deep_tuna: 3, mandrake: 3, dragon_scale: 4 },
    10: { deep_tuna: 4, mandrake: 4, dragon_scale: 5 },
  },
  rod: {
    4: { wheat: 3, iron: 2 },
    5: { pumpkin: 2, iron: 3 },
    6: { pumpkin: 3, golden_apple: 1, mithril: 1 },
    7: { golden_apple: 2, mithril: 2 },
    8: { golden_apple: 3, mandrake: 1, mithril: 2 },
    9: { mandrake: 2, mithril: 3 },
    10: { mandrake: 3, mithril: 4 },
  },
  hoe: {
    4: { monster_bone: 2, iron: 2 },
    5: { monster_bone: 3, iron: 3 },
    6: { monster_bone: 3, dragon_scale: 1, mithril: 1 },
    7: { dragon_scale: 2, mithril: 2 },
    8: { dragon_scale: 3, mithril: 2 },
    9: { dragon_scale: 4, mithril: 3 },
    10: { dragon_scale: 5, mithril: 4 },
  },
  sword: {
    4: { carp: 3, iron: 2 },
    5: { salmon: 2, iron: 3 },
    6: { salmon: 3, golden_carp: 1, mithril: 1 },
    7: { golden_carp: 2, mithril: 2 },
    8: { golden_carp: 3, deep_tuna: 1, mithril: 2 },
    9: { deep_tuna: 2, mithril: 3 },
    10: { deep_tuna: 3, mithril: 4 },
  },
};

/** 도구 종류·목표 단계에 따른 추가 재료. */
export function enhanceExtra(toolType, targetLevel) {
  const table = TOOL_EXTRA_MATERIALS[toolType];
  if (!table) return {};
  return table[targetLevel] || {};
}

/** 목표 단계 하나에 대한 도구별 추가 재료 — 확률표 UI용. */
export function enhanceExtraByTool(targetLevel) {
  return Object.fromEntries(
    Object.keys(TOOLS).map((toolType) => [toolType, enhanceExtraList(toolType, targetLevel)]),
  );
}

/** 추가 재료를 이름·직업까지 붙여 목록으로 만든다. */
export function enhanceExtraList(toolType, targetLevel) {
  return Object.entries(enhanceExtra(toolType, targetLevel)).map(([key, qty]) => {
    const meta = ITEMS[key];
    const group = meta.group;
    const job = GROUP_JOB[group] || null;
    return {
      key,
      qty,
      name: meta.name,
      icon: meta.icon,
      group,
      job,
      job_name: job ? JOBS[job].name : null,
      job_icon: job ? JOBS[job].icon : null,
    };
  });
}

/** 강화 1회 비용 묶음 — 코인·강화석·타 직업 재료. */
export function enhanceStep(toolType, level) {
  const step = ENHANCE_STEPS[level + 1];
  if (!step) throw new Error('max_level');
  return {
    target: level + 1,
    coins: step[0],
    stones: step[1],
    extra: enhanceExtraList(toolType, level + 1),
  };
}

/** 확률표(%). 성공 보너스는 나머지(유지/하락/파괴)에 비례 배분한다. */
export function enhanceDistribution(level, bonus = 0) {
  const step = ENHANCE_STEPS[level + 1];
  if (!step) throw new Error('max_level');
  const [, , success0, maintain, down, destroy] = step;
  const others = maintain + down + destroy;
  const success = Math.min(99, success0 + Math.max(0, bonus));
  if (others <= 0) return { success: 100, maintain: 0, down: 0, destroy: 0 };
  const scale = (100 - success) / others;
  const dist = {
    success,
    maintain: maintain * scale,
    down: down * scale,
    destroy: destroy * scale,
  };
  for (const k of ENHANCE_OUTCOMES) dist[k] = Math.round(dist[k] * 10) / 10;
  const drift = Math.round((100 - ENHANCE_OUTCOMES.reduce((s, k) => s + dist[k], 0)) * 10) / 10;
  dist.success = Math.round((dist.success + drift) * 10) / 10;
  return dist;
}

export function rollEnhance(level, bonus, rng = defaultRng) {
  const dist = enhanceDistribution(level, bonus);
  const r = rng.random() * 100;
  let acc = 0;
  for (const outcome of ENHANCE_OUTCOMES) {
    acc += dist[outcome];
    if (r < acc) return outcome;
  }
  return 'destroy';
}

/* ------------------------------------------------------------------ 활동 */

const lerp = (a, b, t) => a + (b - a) * t;

const ACTIVITY_TABLES = {
  // job: [item, weight@+0, weight@+10, qtyMin, qtyMax]
  fisher: [
    ['carp', 70, 22, 1, 1],
    ['salmon', 25, 30, 1, 1],
    ['golden_carp', 4, 24, 1, 1],
    ['deep_tuna', 0.8, 16, 1, 1],
    ['treasure_box', 0.2, 8, 1, 1],
  ],
  farmer: [
    ['wheat', 70, 20, 1, 2],
    ['pumpkin', 25, 28, 1, 1],
    ['golden_apple', 4.5, 26, 1, 1],
    ['mandrake', 0.5, 26, 1, 1],
  ],
  blacksmith: [
    ['stone', 50, 34, 1, 2],
    ['iron', 30, 28, 1, 2],
    ['mithril', 4, 22, 1, 1],
    ['nothing', 16, 16, 0, 0],
  ],
};

export const MONSTERS = [
  ['slime', '슬라임', 6],
  ['goblin', '고블린', 14],
  ['orc', '오크', 32],
  ['golem', '골렘', 62],
  ['dragon', '드래곤', 120],
];

const MONSTER_WEIGHTS = {
  0: [80, 20],
  1: [70, 30],
  2: [50, 32, 18],
  3: [36, 30, 22, 12],
  4: [24, 26, 24, 16, 10],
  5: [16, 20, 24, 22, 18],
  6: [12, 16, 22, 26, 24],
  7: [8, 12, 20, 26, 34],
  8: [6, 10, 16, 28, 40],
  9: [4, 8, 14, 28, 46],
  10: [2, 6, 12, 28, 52],
};

function weightedPick(entries, rng) {
  // entries: [{weight}]
  const total = entries.reduce((s, e) => s + e.weight, 0);
  let r = rng.random() * total;
  for (const e of entries) {
    r -= e.weight;
    if (r < 0) return e;
  }
  return entries[entries.length - 1];
}

export function activityPreview(job, level, opts = {}) {
  const lv = Math.max(0, Math.min(MAX_TOOL_LEVEL, level));
  if (job === 'warrior') {
    const weights = MONSTER_WEIGHTS[lv];
    const total = weights.reduce((a, b) => a + b, 0);
    return weights.map((w, i) => ({
      name: MONSTERS[i][1],
      icon: '👹',
      chance: Math.round((w * 1000) / total) / 10,
    }));
  }
  const rows = ACTIVITY_TABLES[job] || [];
  const t = lv / MAX_TOOL_LEVEL;
  const weighted = rows.map(([key, a, b]) => ({ key, weight: lerp(a, b, t) }));
  const boosted = boostRare(weighted, job === 'fisher' ? opts.rare_bonus || 0 : 0);
  const total = boosted.reduce((s, e) => s + e.weight, 0) || 1;
  return boosted
    .filter((e) => e.key !== 'nothing')
    .map((e) => ({
      key: e.key,
      name: ITEMS[e.key].name,
      icon: ITEMS[e.key].icon,
      chance: Math.round((e.weight * 1000) / total) / 10,
    }));
}

/** 활동 1회 결과: { items: {key: qty}, coins, monster }
 *  opts.rare_bonus — 희귀 어종 확률 보정(환생, 낚시꾼)
 *  opts.bait_bonus — 수확 미끼 확률 보정(환생, 농부)
 *  opts.drop_bonus — 배설물·용의 비늘 확률 보정(환생, 용사)
 */
export function rollActivity(job, level, rng = defaultRng, opts = {}) {
  const lv = Math.max(0, Math.min(MAX_TOOL_LEVEL, level));
  if (job === 'warrior') return rollHunt(lv, rng, opts);

  const rows = ACTIVITY_TABLES[job];
  const t = lv / MAX_TOOL_LEVEL;
  const entries = boostRare(
    rows.map(([key, a, b, qmin, qmax]) => ({
      key,
      weight: lerp(a, b, t),
      qmin,
      qmax,
    })),
    job === 'fisher' ? opts.rare_bonus || 0 : 0,
  );
  const picked = weightedPick(entries, rng);
  if (picked.key === 'nothing') return { items: {}, coins: 0, monster: null };

  let qmax = picked.qmax;
  if (picked.key === 'stone') qmax = Math.max(qmax, 1 + Math.floor(lv / 4));
  else if (picked.key === 'iron' || picked.key === 'wheat') qmax = Math.max(qmax, 1 + Math.floor(lv / 6));
  const qty = picked.qmin + Math.floor(rng.random() * (qmax - picked.qmin + 1));
  const items = { [picked.key]: qty };
  // 농부가 수확하면 미끼도 함께 나온다 — 낚시꾼에게 파는 순환 자원.
  if (job === 'farmer' && rng.random() < Math.min(0.95, BAIT_DROP_CHANCE + (opts.bait_bonus || 0))) {
    items.bait = 1 + (rng.random() < 0.35 ? 1 : 0);
  }
  return { items, coins: 0, monster: null };
}

function rollHunt(level, rng = defaultRng, opts = {}) {
  const dropBonus = Math.max(0, Math.min(0.4, opts.drop_bonus || 0));
  const weights = MONSTER_WEIGHTS[level];
  const picked = weightedPick(weights.map((w, i) => ({ index: i, weight: w })), rng);
  const [, name, base] = MONSTERS[picked.index];
  const coins = Math.max(1, Math.round(base * (0.85 + rng.random() * 0.3)));
  const items = {};
  if (rng.random() < 0.12 + 0.02 * level) {
    items.stone = 1 + (level >= 6 && rng.random() < 0.35 ? 1 : 0);
  }
  if (rng.random() < 0.03 + 0.012 * level) items.mithril = 1;
  // 용의 비늘은 고블린 이상 몬스터부터, 검 등급이 높을수록 잘 나온다.
  if (picked.index >= 1) {
    const scaleChance =
      SCALE_DROP.base + SCALE_DROP.per_level * level + SCALE_DROP.per_tier * (picked.index - 1) + dropBonus;
    if (rng.random() < Math.min(SCALE_DROP.max, scaleChance)) items.dragon_scale = 1;
  }
  // 마수 뼈는 슬라임·고블린처럼 약한 상대에게서도 나온다.
  // 검 +0~+2강 용사도 모아서 농부·대장장이에게 팔 수 있게 하는 초반 전리품.
  if (picked.index <= 1) {
    const boneChance = picked.index === 0 ? BONE_DROP_CHANCE.slime : BONE_DROP_CHANCE.goblin;
    if (rng.random() < boneChance) items.monster_bone = 1;
  }
  // 몬스터를 확률적으로 생포해 얻는 배설물 — 농부의 비료.
  if (rng.random() < Math.min(0.95, DUNG_DROP_CHANCE + dropBonus)) {
    items.monster_dung = 1 + (rng.random() < 0.35 ? 1 : 0);
  }
  return { items, coins, monster: name };
}

export function equippedLevel(tools, job) {
  const type = JOBS[job].tool;
  const levels = tools.filter((t) => t.tool_type === type && !t.listed).map((t) => t.level);
  return levels.length ? Math.max(...levels) : 0;
}
