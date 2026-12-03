/**
 * 운영 D1 자동 마이그레이션용 DDL.
 * game.js(농장)와 rooms.js(4인 방·환생)가 같은 문자열을 쓴다.
 * 운영 DB에는 수동 SQL 없이 Worker 첫 접근 때 CREATE TABLE IF NOT EXISTS / ALTER ADD COLUMN으로 적용된다.
 */

/** 4인 방 — 방·멤버·환생 투표·누적 환생 코인. */
export const ROOM_DDL = [
  'CREATE TABLE IF NOT EXISTS rooms (' +
    'id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL UNIQUE, host_id INTEGER NOT NULL, ' +
    "status TEXT NOT NULL DEFAULT 'waiting', round INTEGER NOT NULL DEFAULT 1, " +
    'pool INTEGER NOT NULL DEFAULT 0, pool_detail TEXT, vote_id INTEGER, ' +
    'created_at INTEGER NOT NULL, started_at INTEGER, closed_at INTEGER)',
  'CREATE TABLE IF NOT EXISTS room_members (' +
    'user_id INTEGER PRIMARY KEY, room_id INTEGER NOT NULL, job TEXT NOT NULL, next_job TEXT, ' +
    'share INTEGER NOT NULL DEFAULT 0, joined_at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS idx_room_members_room ON room_members(room_id)',
  'CREATE TABLE IF NOT EXISTS rebirth_votes (' +
    'id INTEGER PRIMARY KEY AUTOINCREMENT, room_id INTEGER NOT NULL, round INTEGER NOT NULL, ' +
    'host_id INTEGER NOT NULL, pool INTEGER NOT NULL, detail TEXT, ' +
    "status TEXT NOT NULL DEFAULT 'open', created_at INTEGER NOT NULL, closed_at INTEGER)",
  'CREATE INDEX IF NOT EXISTS idx_rebirth_votes_room ON rebirth_votes(room_id, status)',
  'CREATE TABLE IF NOT EXISTS rebirth_ballots (' +
    'vote_id INTEGER NOT NULL, user_id INTEGER NOT NULL, choice TEXT NOT NULL, ts INTEGER NOT NULL, ' +
    'PRIMARY KEY(vote_id, user_id))',
  'CREATE TABLE IF NOT EXISTS user_rebirth (' +
    'user_id INTEGER PRIMARY KEY, coins INTEGER NOT NULL DEFAULT 0, ' +
    'blacksmith INTEGER NOT NULL DEFAULT 0, fisher INTEGER NOT NULL DEFAULT 0, ' +
    'farmer INTEGER NOT NULL DEFAULT 0, warrior INTEGER NOT NULL DEFAULT 0)',
];

/** 새 컬럼이 붙는 기존 테이블 — 운영 D1에는 room_id 가 없다. */
export const ROOM_COLUMNS = [
  ['market_listings', 'room_id', 'INTEGER'],
  ['quests', 'room_id', 'INTEGER'],
  ['trades', 'room_id', 'INTEGER'],
];

/** 운영 D1의 users 테이블에는 봇 구분 컬럼이 없다(대기실 봇 채우기). */
export const USER_COLUMNS = [['users', 'is_bot', 'INTEGER NOT NULL DEFAULT 0']];

/** 농부 방치형 농장 — 방 진행도(농장 확장·작물 해금) 계산에도 필요하다. */
export const FARM_DDL = [
  'CREATE TABLE IF NOT EXISTS farm_state (' +
    'user_id INTEGER PRIMARY KEY, plots INTEGER NOT NULL, crops TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS farm_plots (' +
    'user_id INTEGER NOT NULL, plot INTEGER NOT NULL, crop TEXT NOT NULL, ' +
    'planted_at INTEGER NOT NULL, ready_at INTEGER NOT NULL, PRIMARY KEY(user_id, plot))',
];
