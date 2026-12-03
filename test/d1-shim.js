/**
 * 테스트/로컬 개발용 D1 호환 어댑터.
 * Cloudflare D1의 prepare().bind().first()/.all()/.run() 과 batch() 만 구현한다.
 * 내부는 Node 22 내장 SQLite(node:sqlite)를 사용한다.
 */
import { DatabaseSync } from 'node:sqlite';

const RETURNING_RE = /\breturning\b/i;

class ShimStatement {
  constructor(db, sql, params = []) {
    this.db = db;
    this.sql = sql;
    this.params = params;
  }

  bind(...params) {
    return new ShimStatement(this.db, this.sql, params);
  }

  _stmt() {
    return this.db.prepare(this.sql);
  }

  async first() {
    const row = this._stmt().get(...this.params);
    return row === undefined ? null : row;
  }

  async all() {
    const results = this._stmt().all(...this.params);
    return { success: true, results };
  }

  async run() {
    if (RETURNING_RE.test(this.sql)) {
      const results = this._stmt().all(...this.params);
      const changes = this.db.prepare('SELECT changes() AS c').get();
      return { success: true, results, meta: { changes: Number(changes.c || 0), last_row_id: null } };
    }
    const info = this._stmt().run(...this.params);
    return {
      success: true,
      results: [],
      meta: { changes: Number(info.changes || 0), last_row_id: Number(info.lastInsertRowid || 0) },
    };
  }
}

export class D1Shim {
  constructor(location = ':memory:') {
    this.db = new DatabaseSync(location);
    this.db.exec('PRAGMA foreign_keys = ON');
  }

  prepare(sql) {
    return new ShimStatement(this.db, sql);
  }

  /** D1처럼 암묵적 트랜잭션으로 실행하고, 하나라도 실패하면 전체 롤백. */
  async batch(statements) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const out = [];
      for (const statement of statements) {
        out.push(await statement.run());
      }
      this.db.exec('COMMIT');
      return out;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  async exec(sql) {
    this.db.exec(sql);
    return { count: 0, duration: 0 };
  }

  close() {
    this.db.close();
  }
}
