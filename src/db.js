/**
 * D1 헬퍼 — 쿼리 준비, batch, 조건부 원자성 가드, PIN 해시.
 *
 * D1은 대화형 트랜잭션(BEGIN/COMMIT)을 지원하지 않는다. 대신 `batch()`가
 * 암묵적 트랜잭션으로 실행되고, 안의 문장 하나라도 실패하면 전체가 롤백된다.
 * 그래서 "지금 코인이 충분한가" 같은 조건은 tx_guard 테이블에 CHECK(ok=1)
 * 위반을 일으키는 문장으로 넣어, 조건이 깨지면 배치 전체를 되돌린다.
 */

const encoder = new TextEncoder();

export function q(env, sql, ...params) {
  const stmt = env.DB.prepare(sql);
  return params.length ? stmt.bind(...params) : stmt;
}

export async function all(env, sql, ...params) {
  const res = await q(env, sql, ...params).all();
  return res.results || [];
}

export async function first(env, sql, ...params) {
  return (await q(env, sql, ...params).first()) || null;
}

export async function run(env, sql, ...params) {
  return q(env, sql, ...params).run();
}

export async function batch(env, statements) {
  if (!statements.length) return [];
  return env.DB.batch(statements);
}

/**
 * 조건부 가드 문장들. checks: [{ sql, params }]
 * 첫 문장이 이전 가드 행을 지우고, 각 조건은 참이면 1, 거짓이면 0을 넣는다.
 */
export function guardStmt(env, sql, params = []) {
  const stmt = env.DB.prepare(`INSERT INTO tx_guard(ok) SELECT CASE WHEN (${sql}) THEN 1 ELSE 0 END`);
  return params.length ? stmt.bind(...params) : stmt;
}

export function guards(env, checks) {
  return [env.DB.prepare('DELETE FROM tx_guard'), ...checks.map((c) => guardStmt(env, c.sql, c.params || []))];
}

export function addItemStmt(env, userId, itemKey, qty) {
  return env.DB
    .prepare(
      'INSERT INTO inventory(user_id, item_key, qty) VALUES(?,?,?) ' +
        'ON CONFLICT(user_id, item_key) DO UPDATE SET qty = qty + excluded.qty',
    )
    .bind(userId, itemKey, qty);
}

export async function itemQty(env, userId, key) {
  const row = await first(env, 'SELECT qty FROM inventory WHERE user_id=? AND item_key=?', userId, key);
  return row ? row.qty : 0;
}

/* ------------------------------------------------------------------ PIN */

function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function randomHex(n) {
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return toHex(bytes);
}

export function newToken() {
  return randomHex(24);
}

/** 4자리 PIN은 게임용 간이 인증이라 PBKDF2 대신 SHA-256(솔트+페퍼)을 쓴다.
 *  Workers 무료 플랜의 10ms CPU 한도 안에서 동작해야 하기 때문. */
export async function pinHash(pin, salt, pepper = '') {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(`${salt}:${pin}:${pepper}`));
  return toHex(new Uint8Array(digest));
}

export async function makePinRecord(pin, pepper = '') {
  const salt = randomHex(16);
  const hash = await pinHash(pin, salt, pepper);
  return { salt, hash };
}

export async function verifyPin(pin, salt, expected, pepper = '') {
  const actual = await pinHash(pin, salt, pepper);
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i += 1) diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
