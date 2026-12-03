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
    tagline: '강화 성공률 +10%p · 상점 전용',
    desc: '광맥을 캐 강화석과 미스릴을 얻는다. 대장간 상점은 대장장이만 이용할 수 있고, 다른 직업의 도구를 제작하며, 어떤 도구든 강화할 때 성공률 +10%p를 받는다.',
    buff: 'enhance +10%p',
  },
  fisher: {
    name: '낚시꾼',
    icon: '🎣',
    tool: 'rod',
    action: '낚시하기',
    tagline: '희귀 어종 · 보물상자',
    desc: '낚싯대 등급이 높을수록 황금 잉어, 심해 참치, 보물상자가 걸린다. 잡은 물고기는 상점에 바로 팔거나 장터에 올린다.',
    buff: 'rare catch',
  },
  farmer: {
    name: '농부',
    icon: '🌾',
    tool: 'hoe',
    action: '수확하기',
    tagline: '황금 사과 · 만드라고라',
    desc: '호미 등급이 높을수록 황금 사과와 만드라고라가 열린다. 수확물은 상점에 바로 팔거나 장터에 올린다.',
    buff: 'rare crop',
  },
  warrior: {
    name: '용사',
    icon: '⚔️',
    tool: 'sword',
    action: '사냥하기',
    tagline: '상위 몬스터 · 광석 드랍',
    desc: '검 등급이 높을수록 강한 몬스터와 마주친다. 처치하면 코인을 얻고 강화석·미스릴을 드랍하며, 고블린 이상에게서는 용의 비늘도 얻는다.',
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

  charm: {
    name: '보호 부적',
    icon: '🧿',
    sell: 100,
    buy: 900,
    group: 'consumable',
    desc: '강화할 때 함께 쓰면 파괴를 막고 유지로 바꾼다.',
  },
};

export const GROUPS = { material: '재료', fish: '물고기', crop: '작물', monster: '전리품', consumable: '소모품' };

export const RARE_KEYS = new Set(['golden_carp', 'deep_tuna', 'treasure_box', 'golden_apple', 'mandrake', 'mithril', 'dragon_scale']);

export const TOOL_SHOP_PRICE = 450;
export const CRAFT_COST_COINS = 80;
export const CRAFT_MATERIALS = { iron: 4, stone: 3 };

/* 의뢰 게시판 */
export const MAX_OPEN_QUESTS = 6;
export const QUEST_CLAIM_TTL_MS = 10 * 60 * 1000;
export const QUEST_REWARD_MAX = 100000;
export const QUEST_NOTE_MAX = 40;

/** 아이템 종류별 추천 직업 */
export const GROUP_JOB = { fish: 'fisher', crop: 'farmer', material: 'blacksmith', monster: 'warrior' };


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
 * 망치를 +4강 이상으로 올릴 때 추가로 필요한 다른 직업의 자원.
 * 대장장이 혼자서는 만들 수 없어 낚시꾼·농부·용사의 손이 필요하다.
 */
export const HAMMER_EXTRA_MATERIALS = {
  4: { salmon: 2, pumpkin: 2 },
  5: { golden_carp: 1, golden_apple: 1 },
  6: { golden_carp: 2, golden_apple: 2, dragon_scale: 1 },
  7: { deep_tuna: 1, mandrake: 1, dragon_scale: 2 },
  8: { deep_tuna: 2, mandrake: 2, dragon_scale: 3 },
  9: { deep_tuna: 3, mandrake: 3, dragon_scale: 4 },
  10: { deep_tuna: 4, mandrake: 4, dragon_scale: 5 },
};

/** 도구 종류·목표 단계에 따른 추가 재료. 망치가 아니면 비어 있다. */
export function enhanceExtra(toolType, targetLevel) {
  if (toolType !== 'hammer') return {};
  return HAMMER_EXTRA_MATERIALS[targetLevel] || {};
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

/** 강화 1회 비용 묶음 — 코인·강화석·(망치면) 타 직업 재료. */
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

export function activityPreview(job, level) {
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
  const total = weighted.reduce((s, e) => s + e.weight, 0) || 1;
  return weighted
    .filter((e) => e.key !== 'nothing')
    .map((e) => ({
      key: e.key,
      name: ITEMS[e.key].name,
      icon: ITEMS[e.key].icon,
      chance: Math.round((e.weight * 1000) / total) / 10,
    }));
}

/** 활동 1회 결과: { items: {key: qty}, coins, monster } */
export function rollActivity(job, level, rng = defaultRng) {
  const lv = Math.max(0, Math.min(MAX_TOOL_LEVEL, level));
  if (job === 'warrior') return rollHunt(lv, rng);

  const rows = ACTIVITY_TABLES[job];
  const t = lv / MAX_TOOL_LEVEL;
  const entries = rows.map(([key, a, b, qmin, qmax]) => ({
    key,
    weight: lerp(a, b, t),
    qmin,
    qmax,
  }));
  const picked = weightedPick(entries, rng);
  if (picked.key === 'nothing') return { items: {}, coins: 0, monster: null };

  let qmax = picked.qmax;
  if (picked.key === 'stone') qmax = Math.max(qmax, 1 + Math.floor(lv / 4));
  else if (picked.key === 'iron' || picked.key === 'wheat') qmax = Math.max(qmax, 1 + Math.floor(lv / 6));
  const qty = picked.qmin + Math.floor(rng.random() * (qmax - picked.qmin + 1));
  return { items: { [picked.key]: qty }, coins: 0, monster: null };
}

function rollHunt(level, rng = defaultRng) {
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
    const scaleChance = 0.04 + 0.015 * level + 0.03 * (picked.index - 1);
    if (rng.random() < Math.min(0.7, scaleChance)) items.dragon_scale = 1;
  }
  return { items, coins, monster: name };
}

export function equippedLevel(tools, job) {
  const type = JOBS[job].tool;
  const levels = tools.filter((t) => t.tool_type === type && !t.listed).map((t) => t.level);
  return levels.length ? Math.max(...levels) : 0;
}
