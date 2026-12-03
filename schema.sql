-- Coin Forge — Cloudflare D1 스키마
-- 적용: npx wrangler d1 execute coin-forge-db --file=./schema.sql --remote
-- 로컬: npx wrangler d1 execute coin-forge-db --file=./schema.sql --local

CREATE TABLE IF NOT EXISTS users (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  nickname    TEXT    NOT NULL,
  nick_lower  TEXT    NOT NULL UNIQUE,
  pin_salt    TEXT    NOT NULL,
  pin_hash    TEXT    NOT NULL,
  job         TEXT    NOT NULL,
  coins       INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL,
  last_active INTEGER NOT NULL DEFAULT 0,
  last_action INTEGER NOT NULL DEFAULT 0,
  is_bot      INTEGER NOT NULL DEFAULT 0   -- 대기실 '봇 채우기'로 만든 봇 계정
);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS tools (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id   INTEGER NOT NULL,
  tool_type  TEXT    NOT NULL,
  level      INTEGER NOT NULL DEFAULT 0,
  listed     INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tools_owner ON tools(owner_id, listed);

CREATE TABLE IF NOT EXISTS inventory (
  user_id  INTEGER NOT NULL,
  item_key TEXT    NOT NULL,
  qty      INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, item_key)
);

CREATE TABLE IF NOT EXISTS market_listings (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  seller_id  INTEGER NOT NULL,
  kind       TEXT    NOT NULL,               -- item | tool
  item_key   TEXT,
  tool_id    INTEGER,
  qty        INTEGER NOT NULL DEFAULT 1,
  price      INTEGER NOT NULL,
  status     TEXT    NOT NULL DEFAULT 'open', -- open | sold | cancelled
  created_at INTEGER NOT NULL,
  closed_at  INTEGER,
  room_id    INTEGER                         -- 4인 방 격리(NULL = 방 밖)
);
CREATE INDEX IF NOT EXISTS idx_listings_open ON market_listings(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_listings_seller ON market_listings(seller_id, status);

CREATE TABLE IF NOT EXISTS trades (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  listing_id INTEGER NOT NULL,
  kind       TEXT    NOT NULL,
  item_key   TEXT,
  tool_type  TEXT,
  level      INTEGER,
  qty        INTEGER NOT NULL,
  price      INTEGER NOT NULL,
  buyer_id   INTEGER NOT NULL,
  seller_id  INTEGER NOT NULL,
  ts         INTEGER NOT NULL,
  room_id    INTEGER
);
-- 같은 매물이 두 번 결제되는 것을 DB 차원에서 막는다 (원자적 구매의 마지막 잠금장치)
CREATE UNIQUE INDEX IF NOT EXISTS idx_trades_listing ON trades(listing_id);
CREATE INDEX IF NOT EXISTS idx_trades_key ON trades(item_key, ts DESC);

CREATE TABLE IF NOT EXISTS action_log (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  kind    TEXT    NOT NULL,
  detail  TEXT,
  ts      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_log_user ON action_log(user_id, ts DESC);

-- 조건부 원자성용 가드. batch() 안에서 CHECK(ok=1) 위반 시 배치 전체가 롤백된다.
CREATE TABLE IF NOT EXISTS tx_guard (
  ok INTEGER NOT NULL CHECK (ok = 1)
);

-- 의뢰 게시판: 보상 코인은 등록 시 의뢰자 계좌에서 예치(잠금)된다.
CREATE TABLE IF NOT EXISTS quests (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  requester_id INTEGER NOT NULL,
  kind         TEXT    NOT NULL,            -- item | tool
  item_key     TEXT,
  tool_type    TEXT,
  min_level    INTEGER NOT NULL DEFAULT 0,  -- tool 의뢰: 필요한 최소 강화 단계
  qty          INTEGER NOT NULL DEFAULT 1,
  reward       INTEGER NOT NULL,
  target_job   TEXT,                        -- NULL = 누구나
  note         TEXT,
  status       TEXT    NOT NULL DEFAULT 'open', -- open | claimed | done | cancelled
  claimed_by   INTEGER,
  claimed_at   INTEGER,
  created_at   INTEGER NOT NULL,
  closed_at    INTEGER,
  room_id      INTEGER
);
CREATE INDEX IF NOT EXISTS idx_quests_status ON quests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_quests_requester ON quests(requester_id, status);

-- 납품 신청(에스크로)과 승인/거절 이력.
-- pending 상태는 의뢰당 하나만 존재할 수 있어, 두 번 신청/두 번 승인을 DB가 막는다.
CREATE TABLE IF NOT EXISTS quest_deliveries (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  quest_id    INTEGER NOT NULL,
  worker_id   INTEGER NOT NULL,
  requester_id INTEGER NOT NULL,
  reward      INTEGER NOT NULL,
  kind        TEXT    NOT NULL DEFAULT 'item',  -- item | tool
  item_key    TEXT,
  tool_id     INTEGER,
  qty         INTEGER NOT NULL DEFAULT 1,
  level       INTEGER,
  status      TEXT    NOT NULL DEFAULT 'pending', -- pending | approved | rejected
  ts          INTEGER NOT NULL,
  resolved_at INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_delivery_pending
  ON quest_deliveries(quest_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_delivery_worker ON quest_deliveries(worker_id, status);

-- 농부 방치형 농장 — 운영 D1에도 Worker가 CREATE TABLE IF NOT EXISTS로 자동 생성한다.
CREATE TABLE IF NOT EXISTS farm_state (
  user_id INTEGER PRIMARY KEY,
  plots   INTEGER NOT NULL,
  crops   TEXT    NOT NULL
);
CREATE TABLE IF NOT EXISTS farm_plots (
  user_id    INTEGER NOT NULL,
  plot       INTEGER NOT NULL,
  crop       TEXT    NOT NULL,
  planted_at INTEGER NOT NULL,
  ready_at   INTEGER NOT NULL,
  PRIMARY KEY (user_id, plot)
);

-- ──────────────────────────────────────────────────────────────────────────
-- 4인 방 · 환생(프레스티지)
-- 운영 D1에도 Worker가 첫 접근 때 CREATE TABLE IF NOT EXISTS + ALTER ADD COLUMN
-- 으로 같은 것을 자동 생성한다(src/rooms.js). 아래 주석은 테스트가 '예전 스키마'를
-- 잘라 내는 기준점이다.
-- @room-schema

CREATE TABLE IF NOT EXISTS rooms (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  code        TEXT    NOT NULL UNIQUE,      -- 6자리 영문+숫자
  host_id     INTEGER NOT NULL,
  status      TEXT    NOT NULL DEFAULT 'waiting', -- waiting | playing | rebirth_setup | closed
  round       INTEGER NOT NULL DEFAULT 1,
  pool        INTEGER NOT NULL DEFAULT 0,   -- 이번 회차 환생 코인 풀
  pool_detail TEXT,                         -- 진행도 계산 내역(JSON)
  vote_id     INTEGER,                      -- 마지막 환생 투표
  created_at  INTEGER NOT NULL,
  started_at  INTEGER,
  closed_at   INTEGER
);

CREATE TABLE IF NOT EXISTS room_members (
  user_id   INTEGER PRIMARY KEY,            -- 한 유저는 한 방에만
  room_id   INTEGER NOT NULL,
  job       TEXT    NOT NULL,               -- 이번 회차 직업(방 안에서 4직업 각 1명)
  next_job  TEXT,                           -- 다음 회차 직업(환생 준비에서 확정)
  share     INTEGER NOT NULL DEFAULT 0,     -- 이번에 받을 환생 코인
  joined_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_room_members_room ON room_members(room_id);

CREATE TABLE IF NOT EXISTS rebirth_votes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id    INTEGER NOT NULL,
  round      INTEGER NOT NULL,
  host_id    INTEGER NOT NULL,
  pool       INTEGER NOT NULL,
  detail     TEXT,
  status     TEXT    NOT NULL DEFAULT 'open', -- open | rejected | passed
  created_at INTEGER NOT NULL,
  closed_at  INTEGER
);
CREATE INDEX IF NOT EXISTS idx_rebirth_votes_room ON rebirth_votes(room_id, status);

CREATE TABLE IF NOT EXISTS rebirth_ballots (
  vote_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  choice  TEXT    NOT NULL,                 -- yes | no
  ts      INTEGER NOT NULL,
  PRIMARY KEY (vote_id, user_id)
);

CREATE TABLE IF NOT EXISTS user_rebirth (
  user_id    INTEGER PRIMARY KEY,
  coins      INTEGER NOT NULL DEFAULT 0,    -- 누적 환생 코인(회차 초기화 대상 아님)
  blacksmith INTEGER NOT NULL DEFAULT 0,    -- 직업별 환생 강화 레벨(0~5)
  fisher     INTEGER NOT NULL DEFAULT 0,
  farmer     INTEGER NOT NULL DEFAULT 0,
  warrior    INTEGER NOT NULL DEFAULT 0
);
