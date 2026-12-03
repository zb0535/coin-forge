/**
 * 4인 방 · 환생(프레스티지) 시스템.
 *
 * 흐름:
 *   waiting  : 방 코드로 4명(4직업 각 1명)이 모인다. 방장이 '게임 시작!'을 눌러야 playing.
 *   playing  : 장터·의뢰·랭킹·접속자가 같은 방 안에서만 격리되어 돈다.
 *              방장이 '환생 투표 올리기' → 4명 전원 찬성해야 rebirth_setup(1명 반대면 부결).
 *   rebirth_setup : 방장이 환생 코인 풀을 4명에게 배분하고 다음 회차 직업을 정한다.
 *                   '새 회차 시작!'을 누르면 코인·도구·가방·농장·장터·의뢰가 초기화되고 다시 playing.
 *
 * 운영 중인 D1에는 이 테이블들이 없으므로, Worker가 처음 이 기능을 건드릴 때
 * CREATE TABLE IF NOT EXISTS + 안전한 ALTER TABLE ADD COLUMN 으로 스스로 만든다.
 */
import {
  JOBS,
  START_COINS,
  ACTIVITY_SUPPLY,
  STARTER_SUPPLY_QTY,
  FARM_START_PLOTS,
  ROOM_SIZE,
  ROOM_CODE_LENGTH,
  REBIRTH_MAX_LEVEL,
  REBIRTH_BASE_POOL,
  rebirthEffects,
  rebirthBuffLines,
  rebirthUpgradeCost,
} from './catalog.js';
import { all, first, q, batch, guards, addItemStmt, newToken } from './db.js';
import { GameError } from './errors.js';
import { ROOM_DDL, ROOM_COLUMNS, USER_COLUMNS, FARM_DDL } from './schema.js';

/* ------------------------------------------------------------------ 스키마 */

let bootstrappedDb = null; // 스키마를 이미 보장한 D1
let runningFor = null; // 초기화가 진행 중인 D1
let running = null; // 그 초기화 프로미스(같은 D1에 동시에 들어온 요청은 함께 기다린다)

/** 테스트가 DB를 새로 만들 때 호출한다(운영에는 필요 없음). */
export function resetRoomSchemaCache() {
  bootstrappedDb = null;
  runningFor = null;
  running = null;
}

/**
 * 새 테이블·컬럼을 스스로 만든다(DB마다 한 번).
 * D1 왕복을 줄이려고 DDL 12개는 batch 한 번으로, 컬럼 확인은 pragma 조회 하나로 묶는다.
 *  - 예전: CREATE 12회 + pragma 4회 + ALTER (순차 16왕복)
 *  - 지금: batch 1회 + pragma 4개 병렬 1회 + (필요할 때만) ALTER batch 1회
 */
export async function ensureRoomSchema(env) {
  if (bootstrappedDb === env.DB) return;
  if (running && runningFor === env.DB) return running;
  runningFor = env.DB;
  running = (async () => {
    await batch(env, [...ROOM_DDL, ...FARM_DDL].map((sql) => env.DB.prepare(sql)));
    const columns = [...ROOM_COLUMNS, ...USER_COLUMNS];
    const tables = [...new Set(columns.map(([table]) => table))];
    const info = await Promise.all(
      tables.map((table) => all(env, `SELECT name FROM pragma_table_info('${table}')`)),
    );
    const existing = new Map(tables.map((table, i) => [table, new Set(info[i].map((c) => c.name))]));
    const adds = columns
      .filter(([table, column]) => {
        const names = existing.get(table);
        // 테이블 자체가 없는 초기 DB — 다음 요청에서 schema.sql로 만들어진 뒤 붙는다.
        return names && names.size && !names.has(column);
      })
      .map(([table, column, decl]) => env.DB.prepare(`ALTER TABLE ${table} ADD COLUMN ${column} ${decl}`));
    if (adds.length) {
      try {
        await batch(env, adds);
      } catch (err) {
        // 동시에 두 요청이 붙어 한쪽이 먼저 컬럼을 만들었을 수 있다 — 하나씩 다시 시도한다.
        for (const stmt of adds) {
          try {
            await stmt.run();
          } catch (again) {
            if (!/duplicate column/i.test(String(again && again.message))) throw again;
          }
        }
      }
    }
    bootstrappedDb = env.DB;
  })().finally(() => {
    runningFor = null;
    running = null;
  });
  return running;
}

/* ------------------------------------------------------------------ 기본 조회 */

export async function roomOf(env, userId) {
  await ensureRoomSchema(env);
  if (!userId) return null;
  return first(
    env,
    'SELECT r.* FROM room_members m JOIN rooms r ON r.id = m.room_id WHERE m.user_id = ?',
    userId,
  );
}

export async function roomStatusOf(env, userId) {
  const room = await roomOf(env, userId);
  return room ? room.status : null;
}

/** 헤더·배너용 간단한 방 상태(멤버 목록 없이 한 번에). */
export async function roomBadgeOf(env, userId) {
  await ensureRoomSchema(env);
  return first(
    env,
    'SELECT r.id, r.code, r.status, r.host_id, r.round, r.pool, v.id AS vote_id, v.status AS vote_status, ' +
      'v.pool AS vote_pool, ' +
      "(SELECT COUNT(*) FROM room_members m2 WHERE m2.room_id = r.id) AS member_count, " +
      "(SELECT COUNT(*) FROM rebirth_ballots b WHERE b.vote_id = r.vote_id AND b.choice = 'yes') AS vote_yes, " +
      "(SELECT COUNT(*) FROM rebirth_ballots b WHERE b.vote_id = r.vote_id AND b.choice = 'no') AS vote_no, " +
      '(SELECT choice FROM rebirth_ballots b WHERE b.vote_id = r.vote_id AND b.user_id = ?) AS my_vote ' +
      'FROM room_members m JOIN rooms r ON r.id = m.room_id ' +
      'LEFT JOIN rebirth_votes v ON v.id = r.vote_id WHERE m.user_id = ?',
    userId,
    userId,
  );
}

/** 이미 읽어 둔 방 행으로 플레이 가능 여부만 판정한다(왕복 없음). */
export function checkPlaying(room) {
  const status = room ? room.status : null;
  if (!status || status === 'playing') return;
  if (status === 'waiting') {
    throw new GameError('room_waiting', '4명이 모여 방장이 게임을 시작해야 활동할 수 있습니다.', 409);
  }
  throw new GameError('room_rebirth', '환생 준비 중에는 활동할 수 없습니다. 새 회차를 시작해 주세요.', 409);
}

/** 방에 들어 있으면 'playing'일 때만 게임 플레이를 허용한다(방 밖은 기존처럼 자유). */
export async function assertPlaying(env, user) {
  checkPlaying(await roomOf(env, user && user.id));
}

export async function rebirthRow(env, userId) {
  await ensureRoomSchema(env);
  const row = await first(env, 'SELECT * FROM user_rebirth WHERE user_id = ?', userId);
  return (
    row || { user_id: userId, coins: 0, blacksmith: 0, fisher: 0, farmer: 0, warrior: 0 }
  );
}

/** user_rebirth 행 → 화면·계산에 쓰는 환생 상태. 조회를 병렬로 묶을 때 재사용한다. */
export function rebirthShape(row, job) {
  const base = row || { coins: 0, blacksmith: 0, fisher: 0, farmer: 0, warrior: 0 };
  const level = Number(base[job] || 0);
  return {
    coins: Number(base.coins || 0),
    levels: {
      blacksmith: Number(base.blacksmith || 0),
      fisher: Number(base.fisher || 0),
      farmer: Number(base.farmer || 0),
      warrior: Number(base.warrior || 0),
    },
    level,
    effects: rebirthEffects(job, level),
    buffs: rebirthBuffLines(job, level),
    next_cost: rebirthUpgradeCost(level),
    max_level: REBIRTH_MAX_LEVEL,
  };
}

/** 유저의 현재 직업 기준 환생 상태(코인·레벨·효과). */
export async function rebirthOf(env, user) {
  return rebirthShape(await rebirthRow(env, user.id), user.job);
}

async function membersOf(env, roomId) {
  return all(
    env,
    'SELECT m.*, u.nickname, u.is_bot FROM room_members m JOIN users u ON u.id = m.user_id ' +
      'WHERE m.room_id = ? ORDER BY m.joined_at, m.user_id',
    roomId,
  );
}

/* ------------------------------------------------------------------ 방 코드 */

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function newRoomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

function normalizeCode(code) {
  return String(code || '').trim().toUpperCase();
}

/** 빈 직업 목록 — 대기실 UI가 그대로 쓴다. */
function freeJobs(members, exceptUserId = null) {
  const taken = new Set(members.filter((m) => m.user_id !== exceptUserId).map((m) => m.job));
  return Object.keys(JOBS).filter((job) => !taken.has(job));
}

function memberShape(m, viewerId, ballots, rbCoins) {
  const job = JOBS[m.job] || null;
  const next = JOBS[m.next_job] || null;
  return {
    user_id: m.user_id,
    nickname: m.nickname,
    job: m.job,
    job_name: job ? job.name : m.job,
    job_icon: job ? job.icon : '❔',
    share: m.share,
    next_job: m.next_job,
    next_job_name: next ? next.name : null,
    next_job_icon: next ? next.icon : null,
    voted: ballots.has(m.user_id) ? ballots.get(m.user_id) : null,
    rebirth_coins: rbCoins.get(m.user_id) || 0,
    is_bot: Number(m.is_bot || 0) === 1,
    me: m.user_id === viewerId,
  };
}

/** 화면이 그대로 그리는 방 상태 묶음. */
export async function roomPayload(env, viewer, now = Date.now()) {
  const room = await roomOf(env, viewer.id);
  if (!room) return null;
  // 멤버·투표·표·환생 코인은 서로 독립이라 1왕복으로 모두 가져온다(예전에는 순차 4~5왕복).
  const [members, vote, ballots, rbRows] = await Promise.all([
    membersOf(env, room.id),
    room.vote_id ? first(env, 'SELECT * FROM rebirth_votes WHERE id = ?', room.vote_id) : null,
    room.vote_id ? all(env, 'SELECT user_id, choice FROM rebirth_ballots WHERE vote_id = ?', room.vote_id) : [],
    all(
      env,
      'SELECT m.user_id, COALESCE(r.coins, 0) AS coins FROM room_members m ' +
        'LEFT JOIN user_rebirth r ON r.user_id = m.user_id WHERE m.room_id = ?',
      room.id,
    ),
  ]);
  const ballotMap = new Map(ballots.map((b) => [b.user_id, b.choice]));
  const rbCoins = new Map(rbRows.map((r) => [r.user_id, r.coins]));
  const jobs = members.map((m) => m.job);
  const jobSet = new Set(jobs);
  let progress = null;
  if (room.pool_detail) {
    try {
      progress = JSON.parse(room.pool_detail);
    } catch (_err) {
      progress = null;
    }
  }
  const nextJobs = new Set(members.map((m) => m.next_job || m.job));
  const shareSum = members.reduce((s, m) => s + Number(m.share || 0), 0);
  const isHost = room.host_id === viewer.id;
  const host = members.find((m) => m.user_id === room.host_id);
  const mine = members.find((m) => m.user_id === viewer.id) || null;
  return {
    id: room.id,
    code: room.code,
    status: room.status,
    round: room.round,
    host_id: room.host_id,
    host_name: host ? host.nickname : null,
    is_host: isHost,
    size: ROOM_SIZE,
    members: members.map((m) => memberShape(m, viewer.id, ballotMap, rbCoins)),
    count: members.length,
    full: members.length >= ROOM_SIZE,
    free_jobs: freeJobs(members),
    pickable_jobs: freeJobs(members, viewer.id),
    jobs_ready: members.length === ROOM_SIZE && jobSet.size === ROOM_SIZE,
    can_start: isHost && members.length === ROOM_SIZE && jobSet.size === ROOM_SIZE,
    can_fill_bots: isHost && room.status === 'waiting' && members.length < ROOM_SIZE,
    pool: room.pool,
    progress,
    vote: vote
      ? {
          id: vote.id,
          status: vote.status,
          pool: vote.pool,
          yes: Array.from(ballotMap.values()).filter((c) => c === 'yes').length,
          no: Array.from(ballotMap.values()).filter((c) => c === 'no').length,
          total: members.length,
          my_choice: ballotMap.get(viewer.id) || null,
          created_at: vote.created_at,
        }
      : null,
    setup: {
      pool: room.pool,
      sum: shareSum,
      shares_ok: members.length === ROOM_SIZE && shareSum === room.pool,
      jobs_ok: members.length === ROOM_SIZE && nextJobs.size === ROOM_SIZE,
      next_jobs: Object.fromEntries(members.map((m) => [m.user_id, m.next_job || m.job])),
      can_restart:
        isHost && room.status === 'rebirth_setup' && members.length === ROOM_SIZE &&
        shareSum === room.pool && nextJobs.size === ROOM_SIZE,
    },
    me: mine
      ? { share: mine.share, next_job: mine.next_job || mine.job, voted: ballotMap.get(viewer.id) || null }
      : null,
    now,
  };
}

/* ------------------------------------------------------------------ 방 생성·참가 */

async function setUserJob(env, user, job, now, statements) {
  if (user.job === job) return;
  statements.push(q(env, 'UPDATE users SET job = ? WHERE id = ?', job, user.id));
  const supplyKey = ACTIVITY_SUPPLY[job];
  if (supplyKey) {
    // 직업을 바꿔도 스타터는 '최소 5개'까지만 채워 준다(반복 전직으로 파밍 방지).
    statements.push(
      q(
        env,
        'INSERT INTO inventory(user_id, item_key, qty) VALUES(?,?,?) ' +
          'ON CONFLICT(user_id, item_key) DO UPDATE SET qty = MAX(qty, excluded.qty)',
        user.id,
        supplyKey,
        STARTER_SUPPLY_QTY,
      ),
    );
  }
  statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'room_job', job, now));
}

export async function createRoom(env, user, data = {}, now = Date.now()) {
  await ensureRoomSchema(env);
  const already = await roomOf(env, user.id);
  if (already) throw new GameError('already_in_room', `이미 ${already.code} 방에 있습니다.`, 409);
  const job = JOBS[data.job] ? String(data.job) : user.job;

  let code = null;
  for (let i = 0; i < 6 && !code; i += 1) {
    const candidate = newRoomCode();
    const dup = await first(env, 'SELECT id FROM rooms WHERE code = ?', candidate);
    if (!dup) code = candidate;
  }
  if (!code) throw new GameError('room_code_failed', '방 코드를 만들지 못했습니다. 다시 시도해 주세요.', 500);

  const statements = [
    q(
      env,
      "INSERT INTO rooms(code, host_id, status, round, pool, created_at, started_at) VALUES(?,?, 'waiting', 1, 0, ?, 0)",
      code,
      user.id,
      now,
    ),
  ];
  await setUserJob(env, user, job, now, statements);
  statements.push(
    q(env, 'INSERT INTO room_members(user_id, room_id, job, next_job, share, joined_at) ' +
      'SELECT ?, id, ?, NULL, 0, ? FROM rooms WHERE code = ?', user.id, job, now, code),
  );
  statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'room_create', code, now));
  await batch(env, statements);

  const fresh = await first(env, 'SELECT * FROM users WHERE id = ?', user.id);
  return { room: await roomPayload(env, fresh, now), user: fresh };
}

export async function joinRoom(env, user, data = {}, now = Date.now()) {
  await ensureRoomSchema(env);
  const code = normalizeCode(data.code);
  if (!new RegExp(`^[A-Z0-9]{${ROOM_CODE_LENGTH}}$`).test(code)) {
    throw new GameError('bad_code', `방 코드는 영문·숫자 ${ROOM_CODE_LENGTH}자리입니다.`);
  }
  const already = await roomOf(env, user.id);
  if (already) throw new GameError('already_in_room', `이미 ${already.code} 방에 있습니다.`, 409);
  const room = await first(env, 'SELECT * FROM rooms WHERE code = ?', code);
  if (!room) throw new GameError('no_room', '그런 방 코드가 없습니다. 코드를 다시 확인해 주세요.', 404);
  if (room.status !== 'waiting') {
    throw new GameError('room_started', '이미 시작한 방입니다. 새 방을 만들거나 다른 방에 참가하세요.', 409);
  }
  const members = await membersOf(env, room.id);
  if (members.length >= ROOM_SIZE) throw new GameError('room_full', '방이 가득 찼습니다(4명).', 409);

  const available = freeJobs(members);
  let job = JOBS[data.job] ? String(data.job) : null;
  if (job && !available.includes(job)) {
    throw new GameError('job_taken', `${JOBS[job].name}은(는) 이미 다른 멤버가 선택했습니다.`, 409, { available });
  }
  if (!job) {
    if (available.includes(user.job)) job = user.job;
    else {
      throw new GameError(
        'job_taken',
        `내 직업(${JOBS[user.job].name})은 이미 다른 멤버가 선택했습니다. 빈 직업을 골라 주세요.`,
        409,
        { available },
      );
    }
  }

  const statements = [];
  await setUserJob(env, user, job, now, statements);
  statements.push(
    q(env, 'INSERT INTO room_members(user_id, room_id, job, next_job, share, joined_at) VALUES(?,?,?,NULL,0,?)',
      user.id, room.id, job, now),
  );
  statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'room_join', code, now));
  await batch(env, statements);

  const fresh = await first(env, 'SELECT * FROM users WHERE id = ?', user.id);
  return { room: await roomPayload(env, fresh, now), user: fresh };
}

export async function changeRoomJob(env, user, job, now = Date.now()) {
  const room = await roomOf(env, user.id);
  if (!room) throw new GameError('no_room', '방에 들어 있지 않습니다.', 404);
  if (room.status !== 'waiting') {
    throw new GameError('room_started', '직업은 환생 준비 화면에서만 바꿀 수 있습니다.', 409);
  }
  if (!JOBS[job]) throw new GameError('bad_job', '존재하지 않는 직업입니다.');
  const members = await membersOf(env, room.id);
  if (!freeJobs(members, user.id).includes(job)) {
    throw new GameError('job_taken', `${JOBS[job].name}은(는) 이미 다른 멤버가 선택했습니다.`, 409, {
      available: freeJobs(members, user.id),
    });
  }
  if (job === user.job) return { room: await roomPayload(env, user, now), user };
  const statements = [];
  await setUserJob(env, user, job, now, statements);
  statements.push(q(env, 'UPDATE room_members SET job = ? WHERE user_id = ?', job, user.id));
  await batch(env, statements);
  const fresh = await first(env, 'SELECT * FROM users WHERE id = ?', user.id);
  return { room: await roomPayload(env, fresh, now), user: fresh };
}

export async function leaveRoom(env, user, now = Date.now()) {
  const room = await roomOf(env, user.id);
  if (!room) throw new GameError('no_room', '방에 들어 있지 않습니다.', 404);
  if (room.status !== 'waiting') {
    throw new GameError('room_started', '게임 중에는 방을 나갈 수 없습니다.', 409);
  }
  const members = await membersOf(env, room.id);
  const statements = [q(env, 'DELETE FROM room_members WHERE user_id = ?', user.id)];
  const rest = members.filter((m) => m.user_id !== user.id);
  const humansLeft = rest.filter((m) => Number(m.is_bot || 0) !== 1);
  if (!humansLeft.length) {
    // 사람이 하나도 남지 않으면 방을 닫고, 봇 멤버도 함께 내보낸다(다른 방에서 다시 쓴다).
    statements.push(q(env, 'DELETE FROM room_members WHERE room_id = ?', room.id));
    statements.push(q(env, 'UPDATE users SET last_active = 0 WHERE is_bot = 1 AND id NOT IN (SELECT user_id FROM room_members)'));
    statements.push(q(env, "UPDATE rooms SET status = 'closed', closed_at = ? WHERE id = ?", now, room.id));
    statements.push(q(env, 'DELETE FROM rebirth_ballots WHERE vote_id IN (SELECT id FROM rebirth_votes WHERE room_id = ?)', room.id));
    statements.push(q(env, 'DELETE FROM rebirth_votes WHERE room_id = ?', room.id));
  } else if (room.host_id === user.id) {
    // 방장은 반드시 사람이어야 한다(봇에게 넘기지 않는다).
    statements.push(q(env, 'UPDATE rooms SET host_id = ? WHERE id = ?', humansLeft[0].user_id, room.id));
  }
  statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'room_leave', room.code, now));
  await batch(env, statements);
  return { left: true };
}

/* ------------------------------------------------------------------ 봇 채우기 */

/** 봇 닉네임은 직업 이름을 달아 사람이 바로 알아보게 한다. */
function botNickname(job) {
  return `봇(${JOBS[job].name})`;
}

/** 로그인용 내부 아이디 — 사람이 만든 닉네임과 절대 겹치지 않게 bot: 으로 시작한다. */
function botLoginId(job) {
  return `bot:${job}:${newToken().slice(0, 8)}`;
}

/** 봇 계정을 게임 시작 상태(코인·도구·가방·농장·환생 기록)로 되돌리는 문장들. */
function botResetStatements(env, botId, job, now) {
  const statements = [
    q(env, 'UPDATE users SET job = ?, coins = ?, last_active = ?, last_action = 0, is_bot = 1 WHERE id = ?',
      job, START_COINS, now, botId),
    q(env, 'UPDATE tools SET level = 0, listed = 0 WHERE owner_id = ?', botId),
    q(env, 'DELETE FROM inventory WHERE user_id = ?', botId),
    q(env, 'DELETE FROM farm_plots WHERE user_id = ?', botId),
    q(
      env,
      'INSERT INTO farm_state(user_id, plots, crops) VALUES(?,?,?) ' +
        'ON CONFLICT(user_id) DO UPDATE SET plots = excluded.plots, crops = excluded.crops',
      botId,
      FARM_START_PLOTS,
      'wheat',
    ),
    q(env, 'DELETE FROM user_rebirth WHERE user_id = ?', botId),
  ];
  const starter = ACTIVITY_SUPPLY[job];
  if (starter) statements.push(addItemStmt(env, botId, starter, STARTER_SUPPLY_QTY));
  return statements;
}

/**
 * 대기 중인 방의 빈 직업마다 봇 멤버를 채운다(방장만).
 * 방장 1명 + 봇 3명으로도 4인 방·환생 투표를 혼자 테스트할 수 있다.
 * 봇 계정은 직업별로 놀고 있는 것을 다시 쓰고, 없으면 새로 만든다.
 */
export async function fillBots(env, user, now = Date.now()) {
  const room = await roomOf(env, user.id);
  if (!room) throw new GameError('no_room', '방에 들어 있지 않습니다.', 404);
  if (room.host_id !== user.id) throw new GameError('not_host', '방장만 봇을 채울 수 있습니다.', 403);
  if (room.status !== 'waiting') {
    throw new GameError('room_started', '대기 중인 방에서만 봇을 채울 수 있습니다.', 409);
  }
  const members = await membersOf(env, room.id);
  const free = freeJobs(members);
  if (!free.length || members.length >= ROOM_SIZE) {
    return { room: await roomPayload(env, user, now), filled: 0 };
  }

  let filled = 0;
  for (const job of free) {
    const idle = await first(
      env,
      'SELECT u.id FROM users u WHERE u.is_bot = 1 AND u.job = ? ' +
        'AND u.id NOT IN (SELECT user_id FROM room_members) ORDER BY u.id LIMIT 1',
      job,
    );
    const checks = [
      { sql: "(SELECT status FROM rooms WHERE id = ?) = 'waiting'", params: [room.id] },
      { sql: '(SELECT host_id FROM rooms WHERE id = ?) = ?', params: [room.id, user.id] },
      { sql: '(SELECT COUNT(*) FROM room_members WHERE room_id = ?) < ?', params: [room.id, ROOM_SIZE] },
    ];
    try {
      if (idle) {
        const statements = guards(env, checks);
        statements.push(...botResetStatements(env, idle.id, job, now));
        statements.push(
          q(env, 'INSERT INTO tools(owner_id, tool_type, level, listed, created_at) SELECT ?, ?, 0, 0, ? ' +
            'WHERE NOT EXISTS(SELECT 1 FROM tools WHERE owner_id = ? AND listed = 0)',
            idle.id, JOBS[job].tool, now, idle.id),
        );
        statements.push(
          q(env, 'INSERT INTO room_members(user_id, room_id, job, next_job, share, joined_at) VALUES(?,?,?,NULL,0,?)',
            idle.id, room.id, job, now),
        );
        statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'room_bot', job, now));
        await batch(env, statements);
      } else {
        const login = botLoginId(job);
        const statements = guards(env, checks);
        statements.push(
          q(
            env,
            'INSERT INTO users(nickname, nick_lower, pin_salt, pin_hash, job, coins, created_at, last_active, last_action, is_bot) ' +
              'VALUES(?,?,?,?,?,?,?,?,0,1)',
            botNickname(job), login, newToken(), newToken(), job, START_COINS, now, now,
          ),
        );
        statements.push(
          q(env, 'INSERT INTO tools(owner_id, tool_type, level, listed, created_at) ' +
            'SELECT id, ?, 0, 0, ? FROM users WHERE nick_lower = ?', JOBS[job].tool, now, login),
        );
        const starter = ACTIVITY_SUPPLY[job];
        if (starter) {
          statements.push(
            q(env, 'INSERT INTO inventory(user_id, item_key, qty) SELECT id, ?, ? FROM users WHERE nick_lower = ?',
              starter, STARTER_SUPPLY_QTY, login),
          );
        }
        statements.push(
          q(env, 'INSERT INTO room_members(user_id, room_id, job, next_job, share, joined_at) ' +
            'SELECT id, ?, ?, NULL, 0, ? FROM users WHERE nick_lower = ?', room.id, job, now, login),
        );
        statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'room_bot', job, now));
        await batch(env, statements);
      }
      filled += 1;
    } catch (err) {
      if (err instanceof GameError) throw err;
      throw new GameError('state_changed', '방 상태가 바뀌었습니다. 화면을 새로고침해 주세요.', 409);
    }
  }

  const fresh = await first(env, 'SELECT * FROM users WHERE id = ?', user.id);
  return { room: await roomPayload(env, fresh, now), filled };
}

/* ------------------------------------------------------------------ 시작 */

export async function startRound(env, user, now = Date.now()) {
  const room = await roomOf(env, user.id);
  if (!room) throw new GameError('no_room', '방에 들어 있지 않습니다.', 404);
  if (room.host_id !== user.id) throw new GameError('not_host', '방장만 게임을 시작할 수 있습니다.', 403);
  if (room.status !== 'waiting') throw new GameError('room_started', '이미 시작한 방입니다.', 409);
  const members = await membersOf(env, room.id);
  if (members.length < ROOM_SIZE) {
    throw new GameError('need_four', `${ROOM_SIZE}명이 모두 모여야 시작할 수 있습니다. (현재 ${members.length}명)`, 409, {
      count: members.length,
      need: ROOM_SIZE,
    });
  }
  if (new Set(members.map((m) => m.job)).size !== ROOM_SIZE) {
    throw new GameError('need_jobs', '4직업이 각각 1명씩 있어야 시작할 수 있습니다.', 409);
  }
  const statements = guards(env, [
    { sql: "(SELECT status FROM rooms WHERE id = ?) = 'waiting'", params: [room.id] },
    { sql: '(SELECT COUNT(*) FROM room_members WHERE room_id = ?) = ?', params: [room.id, ROOM_SIZE] },
    {
      sql: '(SELECT COUNT(DISTINCT job) FROM room_members WHERE room_id = ?) = ?',
      params: [room.id, ROOM_SIZE],
    },
    {
      // 방 직업과 실제 게임 직업이 어긋나면 시작하지 않는다.
      sql: 'NOT EXISTS(SELECT 1 FROM room_members m JOIN users u ON u.id = m.user_id WHERE m.room_id = ? AND u.job <> m.job)',
      params: [room.id],
    },
  ]);
  statements.push(q(env, "UPDATE rooms SET status = 'playing', round = 1, started_at = ?, pool = 0, pool_detail = NULL, vote_id = NULL WHERE id = ?", now, room.id));
  for (const m of members) statements.push(q(env, 'UPDATE room_members SET share = 0, next_job = NULL WHERE user_id = ?', m.user_id));
  statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'room_start', room.code, now));
  try {
    await batch(env, statements);
  } catch (_err) {
    throw new GameError('state_changed', '방 상태가 바뀌었습니다. 화면을 새로고침해 주세요.', 409);
  }
  return { room: await roomPayload(env, await first(env, 'SELECT * FROM users WHERE id = ?', user.id), now) };
}

/* ------------------------------------------------------------------ 진행도 */

/**
 * 방 진행도 → 환생 코인 풀.
 *   도구 강화 단계 합 ×2 + 코인 합/100 + 농장(밭+해금 작물) + 활동 10회당 1
 *   + 거래 3건당 1 + 완료 의뢰 ×2  (최소 REBIRTH_BASE_POOL)
 */
export async function roomProgress(env, roomId) {
  const members = await all(env, 'SELECT user_id, job FROM room_members WHERE room_id = ?', roomId);
  const ids = members.map((m) => m.user_id);
  if (!ids.length) {
    return { tools: 0, coins: 0, farm: 0, acts: 0, trades: 0, quests: 0, score: 0, pool: REBIRTH_BASE_POOL };
  }
  const ph = ids.map(() => '?').join(',');
  const room = await first(env, 'SELECT started_at FROM rooms WHERE id = ?', roomId);
  const [toolRows, coinRow, farmRows, actRow, tradeRow, questRow] = await Promise.all([
    all(env, `SELECT level FROM tools WHERE listed = 0 AND owner_id IN (${ph})`, ...ids),
    first(env, `SELECT COALESCE(SUM(coins), 0) AS n FROM users WHERE id IN (${ph})`, ...ids),
    all(env, `SELECT plots, crops FROM farm_state WHERE user_id IN (${ph})`, ...ids),
    first(
      env,
      `SELECT COUNT(*) AS n FROM action_log WHERE kind = 'activity' AND ts >= ? AND user_id IN (${ph})`,
      Number(room && room.started_at) || 0,
      ...ids,
    ),
    first(env, 'SELECT COUNT(*) AS n FROM trades WHERE room_id = ?', roomId),
    first(env, "SELECT COUNT(*) AS n FROM quests WHERE room_id = ? AND status = 'completed'", roomId),
  ]);
  const tools = toolRows.reduce((s, t) => s + Number(t.level || 0), 0);
  const coins = Math.floor(Number(coinRow.n || 0) / 100);
  const farm = farmRows.reduce(
    (s, f) => s + Number(f.plots || 0) + String(f.crops || '').split(',').filter(Boolean).length,
    0,
  );
  const acts = Math.floor(Number(actRow.n || 0) / 10);
  const trades = Math.floor(Number(tradeRow.n || 0) / 3);
  const quests = Number(questRow.n || 0);
  const score = tools * 2 + coins + farm + acts + trades + quests * 2;
  return { tools, coins, farm, acts, trades, quests, score, pool: Math.max(REBIRTH_BASE_POOL, score) };
}

/* ------------------------------------------------------------------ 환생 투표 */

/** 전원 찬성 → 풀을 나누고 rebirth_setup으로 넘긴다(사람·봇 공통). */
async function closeVotePassed(env, room, vote, members, now, actorId) {
  const total = members.length;
  const base = Math.floor(vote.pool / total);
  const remain = vote.pool - base * total;
  const shares = new Map();
  for (const m of members) shares.set(m.user_id, base);
  if (remain > 0) shares.set(room.host_id, base + remain);
  const pass = [
    q(env, "UPDATE rebirth_votes SET status = 'passed', closed_at = ? WHERE id = ?", now, vote.id),
  ];
  for (const m of members) {
    // 다음 회차 직업 기본값은 지금 직업(4직업이 이미 겹치지 않는다).
    pass.push(
      q(env, 'UPDATE room_members SET share = ?, next_job = ? WHERE user_id = ?', shares.get(m.user_id), m.job, m.user_id),
    );
  }
  pass.push(
    q(env, "UPDATE rooms SET status = 'rebirth_setup', pool = ?, pool_detail = ?, vote_id = ? WHERE id = ?",
      vote.pool, vote.detail, vote.id, room.id),
  );
  pass.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', actorId, 'rebirth_pass', String(vote.id), now));
  await batch(env, pass);
}

export async function openRebirthVote(env, user, now = Date.now()) {
  const room = await roomOf(env, user.id);
  if (!room) throw new GameError('no_room', '방에 들어 있지 않습니다.', 404);
  if (room.host_id !== user.id) throw new GameError('not_host', '방장만 환생 투표를 올릴 수 있습니다.', 403);
  if (room.status !== 'playing') throw new GameError('room_not_playing', '게임 진행 중에만 환생 투표를 올릴 수 있습니다.', 409);
  if (room.vote_id) {
    const open = await first(env, "SELECT id FROM rebirth_votes WHERE id = ? AND status = 'open'", room.vote_id);
    if (open) throw new GameError('vote_open', '이미 진행 중인 환생 투표가 있습니다.', 409);
  }
  const members = await membersOf(env, room.id);
  if (members.length !== ROOM_SIZE) throw new GameError('need_four', '4명이 모두 있어야 환생 투표를 올릴 수 있습니다.', 409);
  // 봇은 사람 대신 기다리지 않는다 — 투표가 열리면 바로 찬성한다.
  const bots = members.filter((m) => Number(m.is_bot || 0) === 1);

  const progress = await roomProgress(env, room.id);
  const statements = guards(env, [
    { sql: "(SELECT status FROM rooms WHERE id = ?) = 'playing'", params: [room.id] },
    { sql: '(SELECT COUNT(*) FROM room_members WHERE room_id = ?) = ?', params: [room.id, ROOM_SIZE] },
  ]);
  statements.push(
    q(
      env,
      "INSERT INTO rebirth_votes(room_id, round, host_id, pool, detail, status, created_at) VALUES(?,?,?,?,?, 'open', ?) RETURNING id",
      room.id,
      room.round,
      user.id,
      progress.pool,
      JSON.stringify(progress),
      now,
    ),
  );
  const res = await batch(env, statements);
  const inserted = res.find((r) => r.results && r.results.length && r.results[0].id);
  const voteId = inserted ? inserted.results[0].id : null;

  const votes = [
    q(env, 'INSERT OR REPLACE INTO rebirth_ballots(vote_id, user_id, choice, ts) VALUES(?,?,?,?)', voteId, user.id, 'yes', now),
    ...bots.map((b) =>
      q(env, 'INSERT OR REPLACE INTO rebirth_ballots(vote_id, user_id, choice, ts) VALUES(?,?,?,?)', voteId, b.user_id, 'yes', now),
    ),
  ];
  await batch(env, [
    ...votes,
    q(env, 'UPDATE rooms SET vote_id = ?, pool = ?, pool_detail = ? WHERE id = ?', voteId, progress.pool, JSON.stringify(progress), room.id),
    q(env, 'UPDATE room_members SET share = 0 WHERE room_id = ?', room.id),
    q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'rebirth_vote', String(voteId), now),
  ]);

  const voteRow = await first(env, 'SELECT * FROM rebirth_votes WHERE id = ?', voteId);
  const ballots = await all(env, 'SELECT user_id, choice FROM rebirth_ballots WHERE vote_id = ?', voteId);
  const yes = ballots.filter((b) => b.choice === 'yes').length;
  const no = ballots.filter((b) => b.choice === 'no').length;
  let result = 'counting';
  if (no > 0) {
    result = 'rejected';
  } else if (yes >= members.length) {
    // 사람이 방장 혼자면 봇들이 채워 4/4가 되는 순간 바로 환생 준비로 넘어간다.
    result = 'passed';
    await closeVotePassed(env, room, voteRow, members, now, user.id);
  }
  return {
    room: await roomPayload(env, user, now),
    vote_id: voteId,
    pool: progress.pool,
    result,
    bots_voted: bots.length,
  };
}

/** 찬성/반대 한 표. 반대가 하나라도 나오면 즉시 부결, 4명 전원 찬성이면 rebirth_setup. */
export async function castRebirthVote(env, user, choice, now = Date.now()) {
  const room = await roomOf(env, user.id);
  if (!room) throw new GameError('no_room', '방에 들어 있지 않습니다.', 404);
  if (room.status !== 'playing') throw new GameError('room_not_playing', '지금은 투표할 수 없습니다.', 409);
  const vote = room.vote_id ? await first(env, 'SELECT * FROM rebirth_votes WHERE id = ?', room.vote_id) : null;
  if (!vote || vote.status !== 'open') throw new GameError('no_vote', '진행 중인 환생 투표가 없습니다.', 404);
  const members = await membersOf(env, room.id);
  if (!members.some((m) => m.user_id === user.id)) throw new GameError('not_member', '이 방의 멤버가 아닙니다.', 403);
  const mine = await first(env, 'SELECT choice FROM rebirth_ballots WHERE vote_id = ? AND user_id = ?', vote.id, user.id);
  if (mine) throw new GameError('already_voted', '이미 투표했습니다.', 409);

  const pick = choice === 'no' ? 'no' : 'yes';
  const statements = guards(env, [
    { sql: "(SELECT status FROM rebirth_votes WHERE id = ?) = 'open'", params: [vote.id] },
    { sql: "(SELECT status FROM rooms WHERE id = ?) = 'playing'", params: [room.id] },
  ]);
  statements.push(q(env, 'INSERT INTO rebirth_ballots(vote_id, user_id, choice, ts) VALUES(?,?,?,?)', vote.id, user.id, pick, now));
  await batch(env, statements);

  const ballots = await all(env, 'SELECT user_id, choice FROM rebirth_ballots WHERE vote_id = ?', vote.id);
  const yes = ballots.filter((b) => b.choice === 'yes').length;
  const no = ballots.filter((b) => b.choice === 'no').length;
  const total = members.length;

  let result = 'counting';
  if (pick === 'no' || no > 0) {
    result = 'rejected';
    await batch(env, [
      q(env, "UPDATE rebirth_votes SET status = 'rejected', closed_at = ? WHERE id = ?", now, vote.id),
      q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'rebirth_reject', String(vote.id), now),
    ]);
  } else if (yes >= total) {
    result = 'passed';
    await closeVotePassed(env, room, vote, members, now, user.id);
  }
  return { result, vote: { yes, no, total }, room: await roomPayload(env, user, now) };
}

/* ------------------------------------------------------------------ 배분·직업 배정 */

export async function setupRoom(env, user, data = {}, now = Date.now()) {
  const room = await roomOf(env, user.id);
  if (!room) throw new GameError('no_room', '방에 들어 있지 않습니다.', 404);
  if (room.host_id !== user.id) throw new GameError('not_host', '방장만 배분을 정할 수 있습니다.', 403);
  if (room.status !== 'rebirth_setup') throw new GameError('not_setup', '환생 준비 단계가 아닙니다.', 409);
  const members = await membersOf(env, room.id);
  const ids = members.map((m) => m.user_id);

  const shares = data.shares && typeof data.shares === 'object' ? data.shares : null;
  const jobs = data.jobs && typeof data.jobs === 'object' ? data.jobs : null;
  if (!shares && !jobs) throw new GameError('bad_setup', '배분이나 직업 배정 중 하나는 보내야 합니다.');

  const updates = [];
  if (shares) {
    let sum = 0;
    for (const id of ids) {
      const raw = shares[id] ?? shares[String(id)];
      if (raw == null) continue;
      const n = Number(raw);
      if (!Number.isInteger(n) || n < 0) throw new GameError('bad_share', '배분은 0 이상의 정수여야 합니다.');
      sum += n;
      updates.push({ id, share: n });
    }
    if (updates.length !== ids.length) throw new GameError('bad_share', '4명 모두의 배분을 정해 주세요.');
    if (sum !== room.pool) {
      throw new GameError('share_sum', `배분 합계가 환생 코인 풀(${room.pool})과 같아야 합니다. (지금 ${sum})`, 400, {
        pool: room.pool,
        sum,
      });
    }
  }
  if (jobs) {
    const next = ids.map((id) => jobs[id] ?? jobs[String(id)]);
    if (next.some((j) => !JOBS[j])) throw new GameError('bad_job', '4직업 중에서 골라 주세요.');
    if (new Set(next).size !== ids.length) throw new GameError('job_dup', '같은 직업을 두 명이 가질 수 없습니다.');
    ids.forEach((id, i) => {
      const found = updates.find((u) => u.id === id);
      if (found) found.next_job = next[i];
      else updates.push({ id, next_job: next[i] });
    });
  }

  const statements = guards(env, [
    { sql: "(SELECT status FROM rooms WHERE id = ?) = 'rebirth_setup'", params: [room.id] },
    { sql: '(SELECT COALESCE(SUM(share), 0) FROM room_members WHERE room_id = ?) >= 0', params: [room.id] },
  ]);
  for (const u of updates) {
    if (u.share != null) statements.push(q(env, 'UPDATE room_members SET share = ? WHERE user_id = ? AND room_id = ?', u.share, u.id, room.id));
    if (u.next_job) statements.push(q(env, 'UPDATE room_members SET next_job = ? WHERE user_id = ? AND room_id = ?', u.next_job, u.id, room.id));
  }
  statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'rebirth_setup', room.code, now));
  await batch(env, statements);
  return { room: await roomPayload(env, user, now) };
}

/**
 * 멤버가 직접 다음 직업을 고른다. 다른 멤버가 쓰던 직업을 고르면 서로 맞바꾼다
 * (4직업 중복 없음은 항상 유지되고, 방장이 나중에 최종 배정할 수 있다).
 */
export async function setupMyJob(env, user, job, now = Date.now()) {
  const room = await roomOf(env, user.id);
  if (!room) throw new GameError('no_room', '방에 들어 있지 않습니다.', 404);
  if (room.status !== 'rebirth_setup') throw new GameError('not_setup', '환생 준비 단계가 아닙니다.', 409);
  if (!JOBS[job]) throw new GameError('bad_job', '존재하지 않는 직업입니다.');
  const members = await membersOf(env, room.id);
  const mine = members.find((m) => m.user_id === user.id);
  if (!mine) throw new GameError('not_member', '이 방의 멤버가 아닙니다.', 403);
  const myNext = mine.next_job || mine.job;
  if (myNext === job) return { room: await roomPayload(env, user, now) };
  const other = members.find((m) => m.user_id !== user.id && (m.next_job || m.job) === job);
  const statements = [
    q(env, 'UPDATE room_members SET next_job = ? WHERE user_id = ? AND room_id = ?', job, user.id, room.id),
  ];
  if (other) {
    statements.push(
      q(env, 'UPDATE room_members SET next_job = ? WHERE user_id = ? AND room_id = ?', myNext, other.user_id, room.id),
    );
    statements.push(
      q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', other.user_id, 'rebirth_next_job', myNext, now),
    );
  }
  statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'rebirth_next_job', job, now));
  await batch(env, statements);
  return { room: await roomPayload(env, user, now) };
}

/* ------------------------------------------------------------------ 새 회차 시작 */

/**
 * 4명 전원의 진행 데이터를 초기화하고 배분한 환생 코인을 지급한 뒤 다시 playing.
 * 초기화 대상: 코인(START_COINS) · 도구(+0) · 가방(스타터 5개) · 농장 · 방 안 장터 매물 · 의뢰.
 */
export async function restartRound(env, user, now = Date.now()) {
  const room = await roomOf(env, user.id);
  if (!room) throw new GameError('no_room', '방에 들어 있지 않습니다.', 404);
  if (room.host_id !== user.id) throw new GameError('not_host', '방장만 새 회차를 시작할 수 있습니다.', 403);
  if (room.status !== 'rebirth_setup') throw new GameError('not_setup', '환생 준비 단계가 아닙니다.', 409);
  const members = await membersOf(env, room.id);
  if (members.length !== ROOM_SIZE) throw new GameError('need_four', '4명이 모두 있어야 새 회차를 시작할 수 있습니다.', 409);
  const shareSum = members.reduce((s, m) => s + Number(m.share || 0), 0);
  if (shareSum !== room.pool) {
    throw new GameError('share_sum', `배분 합계가 환생 코인 풀(${room.pool})과 같아야 합니다. (지금 ${shareSum})`, 409);
  }
  const nextJobs = members.map((m) => m.next_job || m.job);
  if (new Set(nextJobs).size !== ROOM_SIZE || nextJobs.some((j) => !JOBS[j])) {
    throw new GameError('job_dup', '4명의 다음 직업이 서로 겹치지 않게 정해 주세요.', 409);
  }

  const statements = guards(env, [
    { sql: "(SELECT status FROM rooms WHERE id = ?) = 'rebirth_setup'", params: [room.id] },
    { sql: '(SELECT COUNT(*) FROM room_members WHERE room_id = ?) = ?', params: [room.id, ROOM_SIZE] },
    {
      sql: '(SELECT COALESCE(SUM(share), 0) FROM room_members WHERE room_id = ?) = ?',
      params: [room.id, room.pool],
    },
    {
      sql: '(SELECT COUNT(DISTINCT COALESCE(next_job, job)) FROM room_members WHERE room_id = ?) = ?',
      params: [room.id, ROOM_SIZE],
    },
  ]);

  members.forEach((m, i) => {
    const nextJob = nextJobs[i];
    const starter = ACTIVITY_SUPPLY[nextJob];
    // 1) 환생 코인은 누적(초기화 대상 아님)
    statements.push(
      q(
        env,
        'INSERT INTO user_rebirth(user_id, coins, blacksmith, fisher, farmer, warrior) VALUES(?,?,0,0,0,0) ' +
          'ON CONFLICT(user_id) DO UPDATE SET coins = coins + excluded.coins',
        m.user_id,
        Number(m.share || 0),
      ),
    );
    // 2) 코인·직업 초기화, 도구 +0, 가방 비우고 스타터 지급
    statements.push(q(env, 'UPDATE users SET coins = ?, job = ?, last_action = 0 WHERE id = ?', START_COINS, nextJob, m.user_id));
    statements.push(q(env, 'UPDATE tools SET level = 0, listed = 0 WHERE owner_id = ?', m.user_id));
    statements.push(q(env, 'DELETE FROM inventory WHERE user_id = ?', m.user_id));
    if (starter) statements.push(addItemStmt(env, m.user_id, starter, STARTER_SUPPLY_QTY));
    // 3) 농장 초기화
    statements.push(
      q(
        env,
        'INSERT INTO farm_state(user_id, plots, crops) VALUES(?,?,?) ' +
          "ON CONFLICT(user_id) DO UPDATE SET plots = excluded.plots, crops = 'wheat'",
        m.user_id,
        FARM_START_PLOTS,
        'wheat',
      ),
    );
    statements.push(q(env, 'DELETE FROM farm_plots WHERE user_id = ?', m.user_id));
    // 4) 방의 직업/배분 정리
    statements.push(q(env, 'UPDATE room_members SET job = ?, next_job = ?, share = 0 WHERE user_id = ?', nextJob, nextJob, m.user_id));
  });

  // 5) 방 안의 장터·의뢰 정리(에스크로도 함께 사라진다)
  statements.push(q(env, "UPDATE market_listings SET status = 'cancelled', closed_at = ? WHERE room_id = ? AND status = 'open'", now, room.id));
  statements.push(
    q(
      env,
      "UPDATE quest_deliveries SET status = 'rejected', resolved_at = ? WHERE status = 'pending' " +
        'AND quest_id IN (SELECT id FROM quests WHERE room_id = ?)',
      now,
      room.id,
    ),
  );
  statements.push(q(env, "UPDATE quests SET status = 'cancelled', closed_at = ? WHERE room_id = ? AND status IN ('open', 'claimed', 'pending_approval')", now, room.id));
  // 6) 방을 다시 진행 상태로
  statements.push(
    q(
      env,
      "UPDATE rooms SET status = 'playing', round = round + 1, pool = 0, pool_detail = NULL, vote_id = NULL, started_at = ? WHERE id = ?",
      now,
      room.id,
    ),
  );
  statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'rebirth_start', String(room.round + 1), now));

  try {
    await batch(env, statements);
  } catch (_err) {
    throw new GameError('state_changed', '방 상태가 바뀌었습니다. 화면을 새로고침해 주세요.', 409);
  }
  const fresh = await first(env, 'SELECT * FROM users WHERE id = ?', user.id);
  return { room: await roomPayload(env, fresh, now), user: fresh, round: room.round + 1 };
}

/* ------------------------------------------------------------------ 환생 코인 강화 */

const REBIRTH_COLUMN = { blacksmith: 'blacksmith', fisher: 'fisher', farmer: 'farmer', warrior: 'warrior' };

export async function upgradeRebirth(env, user, now = Date.now()) {
  await ensureRoomSchema(env);
  const row = await rebirthRow(env, user.id);
  const column = REBIRTH_COLUMN[user.job];
  if (!column) throw new GameError('bad_job', '존재하지 않는 직업입니다.');
  const level = Number(row[column] || 0);
  if (level >= REBIRTH_MAX_LEVEL) throw new GameError('max_level', `이미 최대 ${REBIRTH_MAX_LEVEL}레벨입니다.`);
  const cost = rebirthUpgradeCost(level);
  if (Number(row.coins || 0) < cost) {
    throw new GameError('not_enough_rebirth', `환생 코인이 부족합니다. (필요 ${cost} · 보유 ${Number(row.coins || 0)})`, 400, {
      need: cost,
      have: Number(row.coins || 0),
    });
  }
  const statements = guards(env, [
    { sql: 'COALESCE((SELECT coins FROM user_rebirth WHERE user_id = ?), 0) >= ?', params: [user.id, cost] },
    { sql: `COALESCE((SELECT ${column} FROM user_rebirth WHERE user_id = ?), 0) = ?`, params: [user.id, level] },
  ]);
  statements.push(
    q(env, 'INSERT INTO user_rebirth(user_id, coins) VALUES(?, 0) ON CONFLICT(user_id) DO NOTHING', user.id),
  );
  statements.push(q(env, `UPDATE user_rebirth SET coins = coins - ?, ${column} = ${level + 1} WHERE user_id = ?`, cost, user.id));
  statements.push(q(env, 'INSERT INTO action_log(user_id, kind, detail, ts) VALUES(?,?,?,?)', user.id, 'rebirth_upgrade', `${column}:${level + 1}`, now));
  try {
    await batch(env, statements);
  } catch (_err) {
    throw new GameError('state_changed', '환생 코인이 바뀌었습니다. 새로고침 후 다시 시도하세요.', 409);
  }
  const fresh = await first(env, 'SELECT * FROM users WHERE id = ?', user.id);
  return {
    job: user.job,
    level: level + 1,
    cost,
    rebirth: await rebirthOf(env, fresh),
    user: fresh,
  };
}
