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
import {
  ensureRoomSchema,
  roomOf,
  roomPayload,
  createRoom,
  joinRoom,
  fillBots,
  changeRoomJob,
  leaveRoom,
  startRound,
  openRebirthVote,
  castRebirthVote,
  setupRoom,
  setupMyJob,
  restartRound,
  upgradeRebirth,
} from './rooms.js';
import { first } from './db.js';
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
  // touch는 15초 쓰로틀 — 방금 읽은 last_active가 그 안이면 UPDATE 왕복 자체를 만들지 않는다.
  if (Number(user.last_active || 0) < now - 15_000) await touch(env, user, now);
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
  const body = await readBody(req);
  const result = await doActivity(env, user, now, undefined, body);
  // doActivity가 이미 최신 사용자 행을 읽어 두었으면 그대로 쓴다(세션 재조회 생략).
  const fresh = result._user || (await userFromToken(env, readToken(req)));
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
  const room = await roomOf(env, user.id);
  const roomId = room ? room.id : null;
  const [listings, mine, trades, prices] = await Promise.all([
    marketRows(env, user.id, 60, roomId),
    myListings(env, user.id),
    recentTrades(env, 20, roomId),
    priceStats(env, now, 24, roomId),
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

async function optionalRoomId(req, env) {
  const token = readToken(req);
  if (!token) return null;
  // 세션 → 방 소속을 한 번에(SELECT 절 2회 → 1회).
  const row = await first(
    env,
    'SELECT m.room_id FROM sessions s LEFT JOIN room_members m ON m.user_id = s.user_id WHERE s.token = ?',
    token,
  );
  return row && row.room_id != null ? row.room_id : null;
}

route('GET', '/api/rankings', async (req, env, now) => {
  const roomId = await optionalRoomId(req, env);
  const [data, users] = await Promise.all([rankings(env, now, roomId), onlineUsers(env, now, roomId)]);
  return json({ ok: true, ...data, online_users: users });
});

route('GET', '/api/online', async (req, env, now) => {
  const roomId = await optionalRoomId(req, env);
  const [online, users] = await Promise.all([onlineCount(env, now, roomId), onlineUsers(env, now, roomId)]);
  return json({ ok: true, online, users });
});

/* --- 4인 방 · 환생 --- */

route('GET', '/api/room', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  return json({ ok: true, room: await roomPayload(env, user, now) });
});

route('POST', '/api/rooms', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const { room, user: fresh } = await createRoom(env, user, body, now);
  return json({ ok: true, room, user: await serializeUser(env, fresh, now, cooldownMs(env)) }, 201);
});

route('POST', '/api/rooms/join', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const { room, user: fresh } = await joinRoom(env, user, body, now);
  return json({ ok: true, room, user: await serializeUser(env, fresh, now, cooldownMs(env)) });
});

route('POST', '/api/rooms/fill-bots', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const result = await fillBots(env, user, now);
  return json({ ok: true, ...result });
});

route('POST', '/api/rooms/job', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const { room, user: fresh } = await changeRoomJob(env, user, body.job, now);
  return json({ ok: true, room, user: await serializeUser(env, fresh, now, cooldownMs(env)) });
});

route('POST', '/api/rooms/leave', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  await leaveRoom(env, user, now);
  return json({ ok: true, room: null, user: await serializeUser(env, await userFromToken(env, readToken(req)), now, cooldownMs(env)) });
});

route('POST', '/api/rooms/start', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const { room } = await startRound(env, user, now);
  return json({ ok: true, room });
});

route('POST', '/api/rooms/vote', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const result = await openRebirthVote(env, user, now);
  return json({ ok: true, ...result });
});

route('POST', '/api/rooms/vote/ballot', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  const result = await castRebirthVote(env, user, body.choice, now);
  return json({ ok: true, ...result });
});

route('POST', '/api/rooms/setup', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  return json({ ok: true, ...(await setupRoom(env, user, body, now)) });
});

route('POST', '/api/rooms/setup/job', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const body = await readBody(req);
  return json({ ok: true, ...(await setupMyJob(env, user, body.job, now)) });
});

route('POST', '/api/rooms/restart', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const { room, user: fresh, round } = await restartRound(env, user, now);
  return json({ ok: true, room, round, user: await serializeUser(env, fresh, now, cooldownMs(env)) });
});

route('POST', '/api/rebirth/upgrade', async (req, env, now) => {
  const user = await requireUser(req, env, now);
  const result = await upgradeRebirth(env, user, now);
  return json({ ok: true, ...result, user: await serializeUser(env, result.user, now, cooldownMs(env)) });
});

/* ------------------------------------------------------------------ 엔트리 */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      const now = Date.now();
      // 운영 D1에 방·환생 테이블/컬럼을 스스로 만든다(격리(SSR)당 한 번).
      try {
        await ensureRoomSchema(env);
      } catch (err) {
        console.error('schema', err && err.message);
      }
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
