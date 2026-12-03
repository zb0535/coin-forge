/**
 * Cloudflare Worker 진입점.
 *  - /api/*  : JSON API
 *  - 그 외    : Workers Static Assets(public/) 서빙
 */
import {
  GameError,
  register,
  login,
  userFromToken,
  revokeToken,
  touch,
  serializeUser,
  doActivity,
  enhanceTool,
  craft,
  craftPotion,
  drinkPotion,
  farmState,
  farmPlant,
  farmHarvest,
  farmExpand,
  farmUnlock,
  changeJob,
  shopBuy,
  shopSell,
  shopSellAll,
  marketList,
  marketRows,
  myListings,
  marketBuy,
  marketCancel,
  recentTrades,
  priceStats,
  openListingCount,
  rankings,
  onlineCount,
  onlineUsers,
  cooldownMs,
  publicConfig,
  enhanceTable,
  shopPayload,
  createQuest,
  questBoard,
  claimQuest,
  releaseQuest,
  cancelQuest,
  deliverQuest,
  approveQuest,
  rejectQuest,
} from './game.js';
import { MAX_MARKET_LISTINGS } from './catalog.js';

const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });

class BadRequest extends GameError {
  constructor(message = '요청 형식이 올바르지 않습니다.') {
    super('bad_request', message, 400);
  }
}

async function readBody(request) {
  if (request.method === 'GET' || request.method === 'HEAD') return {};
  const text = await request.text();
  if (!text) return {};
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (_err) {
    throw new BadRequest();
  }
}

function readToken(request) {
  const header = request.headers.get('Authorization') || '';
  if (header.toLowerCase().startsWith('bearer ')) return header.slice(7).trim();
  return request.headers.get('X-Token') || '';
}

async function requireUser(request, env, now) {
  const token = readToken(request);
  const user = token ? await userFromToken(env, token) : null;
  if (!user) throw new GameError('unauthorized', '로그인이 필요합니다.', 401);
  await touch(env, user, now);
  return user;
}

/* ------------------------------------------------------------------ 라우트 */

const routes = new Map();

function route(method, path, handler) {
  routes.set(`${method} ${path}`, handler);
}

route('GET', '/api/health', async () => json({ ok: true, time: Date.now(), runtime: 'cloudflare-workers' }));

route('GET', '/api/config', async (_req, env) => json({ ok: true, config: publicConfig(cooldownMs(env)) }));

route('GET', '/api/enhance/table', async (_req, env) => json({ ok: true, steps: await enhanceTable(env) }));

route('GET', '/api/shop', async (_req, env) => json({ ok: true, ...(await shopPayload(env)) }));

/* --- 가입/로그인 --- */

route('POST', '/api/register', async (req, env, now) => {
  const body = await readBody(req);
  const { token, user } = await register(env, body, now);
  return json({ ok: true, token, user: await serializeUser(env, user, now, cooldownMs(env)) }, 201);
});

route('POST', '/api/login', async (req, env, now) => {
  const body = await readBody(req);
  const { token, user } = await login(env, body, now);
  return json({ ok: true, token, user: await serializeUser(env, user, now, cooldownMs(env)) });
});

route('POST', '/api/logout', async (req, env) => {
  await revokeToken(env, readToken(req));
  return json({ ok: true });
});

route('GET', '/api/me', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  return json({ ok: true, user: await serializeUser(env, user, now, cooldownMs(env)), now });
});

/* --- 활동 --- */

route('POST', '/api/action', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const result = await doActivity(env, user, now);
  const fresh = await userFromToken(env, readToken(req));
  result.user = await serializeUser(env, fresh, now, cooldownMs(env));
  return json({ ok: true, ...result });
});

/* --- 강화/제작/전직 --- */

route('POST', '/api/enhance', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const toolId = Number(body.tool_id);
  if (!Number.isInteger(toolId)) throw new GameError('bad_tool', '도구를 선택해 주세요.');
  const result = await enhanceTool(env, user, toolId, Boolean(body.charm), now);
  const fresh = await userFromToken(env, readToken(req));
  result.user = await serializeUser(env, fresh, now, cooldownMs(env));
  return json({ ok: true, ...result });
});

route('POST', '/api/craft', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const crafted = await craft(env, user, body.tool_type, now);
  const fresh = await userFromToken(env, readToken(req));
  return json({ ok: true, crafted, user: await serializeUser(env, fresh, now, cooldownMs(env)) });
});

route('POST', '/api/craft/potion', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const brewed = await craftPotion(env, user, now);
  const fresh = await userFromToken(env, readToken(req));
  return json({ ok: true, brewed, user: await serializeUser(env, fresh, now, cooldownMs(env)) });
});

/* --- 용사 기절 회복 --- */

route('POST', '/api/warrior/potion', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const drank = await drinkPotion(env, user, now);
  const fresh = await userFromToken(env, readToken(req));
  return json({ ok: true, drank, user: await serializeUser(env, fresh, now, cooldownMs(env)) });
});

/* --- 농부 방치형 농장 --- */

route('GET', '/api/farm', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  return json({ ok: true, farm: await farmState(env, user, now) });
});

route('POST', '/api/farm/plant', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const planted = await farmPlant(env, user, body, now);
  const fresh = await userFromToken(env, readToken(req));
  return json({ ok: true, planted, user: await serializeUser(env, fresh, now, cooldownMs(env)) });
});

route('POST', '/api/farm/harvest', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const harvested = await farmHarvest(env, user, body, now);
  const fresh = await userFromToken(env, readToken(req));
  return json({ ok: true, ...harvested, user: await serializeUser(env, fresh, now, cooldownMs(env)) });
});

route('POST', '/api/farm/expand', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const expanded = await farmExpand(env, user, now);
  const fresh = await userFromToken(env, readToken(req));
  return json({ ok: true, expanded, user: await serializeUser(env, fresh, now, cooldownMs(env)) });
});

route('POST', '/api/farm/unlock', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const unlocked = await farmUnlock(env, user, body.crop, now);
  const fresh = await userFromToken(env, readToken(req));
  return json({ ok: true, unlocked, user: await serializeUser(env, fresh, now, cooldownMs(env)) });
});

route('POST', '/api/job', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const result = await changeJob(env, user, body.job, now);
  const fresh = await userFromToken(env, readToken(req));
  return json({ ok: true, ...result, user: await serializeUser(env, fresh, now, cooldownMs(env)) });
});

/* --- 상점 --- */

route('POST', '/api/shop/buy', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const bought = await shopBuy(env, user, body.sku, body.qty, now);
  const fresh = await userFromToken(env, readToken(req));
  return json({ ok: true, bought, user: await serializeUser(env, fresh, now, cooldownMs(env)) });
});

route('POST', '/api/shop/sell', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const sold = await shopSell(env, user, body.item_key, body.qty, now);
  const fresh = await userFromToken(env, readToken(req));
  return json({ ok: true, sold, user: await serializeUser(env, fresh, now, cooldownMs(env)) });
});

route('POST', '/api/shop/sell-all', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const sold = await shopSellAll(env, user, body.groups, now);
  const fresh = await userFromToken(env, readToken(req));
  return json({ ok: true, sold, user: await serializeUser(env, fresh, now, cooldownMs(env)) });
});

/* --- 장터 --- */

route('GET', '/api/market', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const [listings, mine, trades, prices] = await Promise.all([
    marketRows(env, user.id),
    myListings(env, user.id),
    recentTrades(env),
    priceStats(env, now),
  ]);
  return json({ ok: true, listings, mine, trades, prices, max_listings: MAX_MARKET_LISTINGS });
});

route('POST', '/api/market/list', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const listing = await marketList(env, user, body, now);
  const fresh = await userFromToken(env, readToken(req));
  return json({ ok: true, listing, user: await serializeUser(env, fresh, now, cooldownMs(env)) }, 201);
});

route('POST', '/api/market/buy', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const listingId = Number(body.listing_id);
  if (!Number.isInteger(listingId)) throw new GameError('no_listing', '매물을 선택해 주세요.');
  const result = await marketBuy(env, user, listingId, now);
  const fresh = await userFromToken(env, readToken(req));
  result.user = await serializeUser(env, fresh, now, cooldownMs(env));
  return json({ ok: true, ...result });
});

route('POST', '/api/market/cancel', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const listingId = Number(body.listing_id);
  if (!Number.isInteger(listingId)) throw new GameError('no_listing', '매물을 선택해 주세요.');
  const result = await marketCancel(env, user, listingId, now);
  const fresh = await userFromToken(env, readToken(req));
  return json({ ok: true, ...result, user: await serializeUser(env, fresh, now, cooldownMs(env)) });
});

/* --- 의뢰 게시판 --- */

route('GET', '/api/quests', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  return json({ ok: true, ...(await questBoard(env, user, now)) });
});

route('POST', '/api/quests', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const quest = await createQuest(env, user, body, now);
  const fresh = await userFromToken(env, readToken(req));
  return json({ ok: true, quest, user: await serializeUser(env, fresh, now, cooldownMs(env)) }, 201);
});

route('POST', '/api/quests/claim', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const questId = Number(body.quest_id);
  if (!Number.isInteger(questId)) throw new GameError('no_quest', '의뢰를 선택해 주세요.');
  const result = await claimQuest(env, user, questId, now);
  return json({ ok: true, ...result, ...(await questBoard(env, user, now)) });
});

route('POST', '/api/quests/release', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const questId = Number(body.quest_id);
  if (!Number.isInteger(questId)) throw new GameError('no_quest', '의뢰를 선택해 주세요.');
  const result = await releaseQuest(env, user, questId, now);
  return json({ ok: true, ...result, ...(await questBoard(env, user, now)) });
});

route('POST', '/api/quests/cancel', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const questId = Number(body.quest_id);
  if (!Number.isInteger(questId)) throw new GameError('no_quest', '의뢰를 선택해 주세요.');
  const result = await cancelQuest(env, user, questId, now);
  const fresh = await userFromToken(env, readToken(req));
  return json({
    ok: true,
    ...result,
    user: await serializeUser(env, fresh, now, cooldownMs(env)),
    ...(await questBoard(env, user, now)),
  });
});

route('POST', '/api/quests/deliver', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const questId = Number(body.quest_id);
  if (!Number.isInteger(questId)) throw new GameError('no_quest', '의뢰를 선택해 주세요.');
  const result = await deliverQuest(env, user, questId, body.tool_id, now);
  const fresh = await userFromToken(env, readToken(req));
  return json({
    ok: true,
    ...result,
    user: await serializeUser(env, fresh, now, cooldownMs(env)),
    ...(await questBoard(env, user, now)),
  });
});

route('POST', '/api/quests/approve', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const questId = Number(body.quest_id);
  if (!Number.isInteger(questId)) throw new GameError('no_quest', '의뢰를 선택해 주세요.');
  const result = await approveQuest(env, user, questId, now);
  const fresh = await userFromToken(env, readToken(req));
  return json({
    ok: true,
    ...result,
    user: await serializeUser(env, fresh, now, cooldownMs(env)),
    ...(await questBoard(env, user, now)),
  });
});

route('POST', '/api/quests/reject', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const questId = Number(body.quest_id);
  if (!Number.isInteger(questId)) throw new GameError('no_quest', '의뢰를 선택해 주세요.');
  const result = await rejectQuest(env, user, questId, now);
  const fresh = await userFromToken(env, readToken(req));
  return json({
    ok: true,
    ...result,
    user: await serializeUser(env, fresh, now, cooldownMs(env)),
    ...(await questBoard(env, user, now)),
  });
});

/* --- 랭킹/접속자 --- */

route('GET', '/api/rankings', async (_req, env, now) => {
  const data = await rankings(env, now);
  return json({ ok: true, ...data, online_users: await onlineUsers(env, now) });
});

route('GET', '/api/online', async (_req, env, now) =>
  json({ ok: true, online: await onlineCount(env, now), users: await onlineUsers(env, now) }),
);

/* ------------------------------------------------------------------ 엔트리 */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      const now = Date.now();
      const handler = routes.get(`${request.method} ${url.pathname}`);
      if (!handler) {
        return json({ ok: false, error: { code: 'not_found', message: '없는 경로입니다.' } }, 404);
      }
      try {
        return await handler(request, env, now, url);
      } catch (err) {
        if (err instanceof GameError) {
          return json({ ok: false, error: { code: err.code, message: err.message, ...err.extra } }, err.status);
        }
        console.error('unhandled', err && err.stack ? err.stack : err);
        return json({ ok: false, error: { code: 'server_error', message: '서버 오류가 발생했습니다.' } }, 500);
      }
    }

    if (env.ASSETS && typeof env.ASSETS.fetch === 'function') {
      return env.ASSETS.fetch(request);
    }
    return new Response('Not found', { status: 404 });
  },
};
