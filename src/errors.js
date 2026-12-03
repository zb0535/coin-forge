/**
 * 공용 에러 타입 — game.js와 rooms.js가 함께 쓴다.
 * (Worker는 GameError만 골라 JSON 에러 응답으로 바꾼다.)
 */
export class GameError extends Error {
  constructor(code, message, status = 400, extra = {}) {
    super(message);
    this.name = 'GameError';
    this.code = code;
    this.status = status;
    this.extra = extra;
  }
}
