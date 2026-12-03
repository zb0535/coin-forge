/**
 * 대기실 UI 테스트 — public/index.html + public/app.js 를 jsdom에 그대로 올리고,
 * fetch만 실제 Worker 로직(rooms.js)으로 연결해 화면과 버튼을 확인한다.
 *   npm test
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

import { D1Shim } from './d1-shim.js';
import worker from '../src/index.js';
import * as G from '../src/game.js';
import * as R from '../src/rooms.js';
import { first } from '../src/db.js';

const SCHEMA = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8');
const HTML = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const APP = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
const TOKEN_KEY = 'coinforge.token';

function makeEnv(cooldownMs = 0) {
  const db = new D1Shim();
  db.db.exec(SCHEMA);
  R.resetRoomSchemaCache();
  return { DB: db, PIN_PEPPER: 'test-pepper', ACTION_COOLDOWN_MS: String(cooldownMs) };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(check, label = '조건', timeout = 4000) {
  const started = Date.now();
  for (;;) {
    if (await check()) return;
    if (Date.now() - started > timeout) throw new Error(`시간 초과: ${label}`);
    await new Promise((r) => setTimeout(r, 15));
  }
}

/** 페이지의 fetch를 실제 Worker/방 로직으로 연결한다. */
function makeFetch(env, token) {
  return async (url, opts = {}) => {
    const method = (opts.method || 'GET').toUpperCase();
    const path = String(url);
    const body = opts.body ? JSON.parse(opts.body) : {};
    const user = await first(env, 'SELECT * FROM users WHERE id = (SELECT user_id FROM sessions WHERE token = ?)', token);
    let payload;
    let status = 200;

    if (path === '/api/config') {
      payload = { ok: true, config: G.publicConfig(0) };
    } else if (path === '/api/me') {
      payload = { ok: true, user: await G.serializeUser(env, user, Date.now(), 0), now: Date.now() };
    } else if (path === '/api/room') {
      payload = { ok: true, room: await R.roomPayload(env, user, Date.now()) };
    } else if (path === '/api/rooms/fill-bots' && method === 'POST') {
      payload = { ok: true, ...(await R.fillBots(env, user, Date.now())) };
    } else if (path === '/api/rooms/start' && method === 'POST') {
      const { room } = await R.startRound(env, user, Date.now());
      payload = { ok: true, room };
    } else if (path === '/api/rooms/vote' && method === 'POST') {
      payload = { ok: true, ...(await R.openRebirthVote(env, user, Date.now())) };
    } else if (path === '/api/action' && method === 'POST') {
      const now = Date.now();
      try {
        const result = await G.doActivity(env, user, now, undefined, body);
        const fresh = await first(env, 'SELECT * FROM users WHERE id = ?', user.id);
        result.user = await G.serializeUser(env, fresh, Date.now(), 0);
        payload = { ok: true, ...result };
      } catch (e) {
        status = e.status || 500;
        payload = { ok: false, error: { code: e.code || 'error', message: e.message, ...(e.extra || {}) } };
      }
    } else if (path === '/api/rankings') {
      const room = await R.roomOf(env, user.id);
      payload = { ok: true, ...(await G.rankings(env, Date.now(), room ? room.id : null)), online_users: await G.onlineUsers(env, Date.now(), room ? room.id : null) };
    } else {
      status = 404;
      payload = { ok: false, error: { code: 'not_found', message: `테스트에 없는 경로: ${method} ${path}` } };
    }
    return { ok: status < 400, status, json: async () => payload };
  };
}

/** index.html + app.js 를 jsdom에 올리고 첫 화면이 그려질 때까지 기다린다. */
async function openApp(env, token, readySel = '#screen-room') {
  const dom = new JSDOM(HTML, { url: 'https://coin-forge.test/', runScripts: 'outside-only', pretendToBeVisual: true });
  const { window } = dom;
  window.scrollTo = () => {};
  window.confirm = () => true;
  window.localStorage.setItem(TOKEN_KEY, token);
  window.fetch = makeFetch(env, token);
  window.eval(APP);
  window.document.dispatchEvent(new window.Event('DOMContentLoaded'));
  await waitFor(() => !window.document.querySelector(readySel).classList.contains('hidden'), readySel);
  return { dom, window, $: (sel) => window.document.querySelector(sel), $$: (sel) => Array.from(window.document.querySelectorAll(sel)) };
}

async function newUser(env, nickname, job, now = 1_700_000_000_000) {
  const { token, user } = await G.register(env, { nickname, pin: '1234', job }, now);
  return { token, user };
}

test('대기실 — 방장에게만 🤖 봇 채우기 버튼이 보이고, 누르면 봇이 차며 게임 시작이 열린다', async () => {
  const env = makeEnv();
  const host = await newUser(env, 'UI방장', 'blacksmith');
  await R.createRoom(env, host.user, {}, 1000);
  const friend = await newUser(env, 'UI친구', 'fisher');
  await R.joinRoom(env, friend.user, { code: (await R.roomOf(env, host.user.id)).code }, 1100);

  const hostApp = await openApp(env, host.token);
  const fillBtn = hostApp.$('#fillBotsBtn');
  assert.ok(fillBtn, '봇 채우기 버튼이 있어야 한다');
  assert.equal(fillBtn.classList.contains('hidden'), false, '빈 자리가 있으면 방장에게 버튼이 보인다');
  assert.match(fillBtn.textContent, /봇 채우기/);
  assert.match(fillBtn.textContent, /2자리/);
  assert.equal(hostApp.$$('#roomSlots .room-slot.filled').length, 2);
  assert.equal(hostApp.$$('#roomSlots .room-slot.filled.bot').length, 0);

  // 방장이 아니면 버튼이 보이지 않는다.
  const friendApp = await openApp(env, friend.token);
  assert.equal(friendApp.$('#fillBotsBtn').classList.contains('hidden'), true, '멤버에게는 버튼이 숨겨진다');

  // 클릭 → POST /api/rooms/fill-bots → 슬롯 4칸이 봇으로 채워진다.
  fillBtn.click();
  await waitFor(() => hostApp.$$('#roomSlots .room-slot.filled').length === 4, '봇으로 채워진 슬롯 4칸');
  assert.equal(hostApp.$$('#roomSlots .room-slot.filled.bot').length, 2);
  assert.equal(hostApp.$$('#roomSlots .slot-bot').length, 2);
  const names = hostApp.$$('#roomSlots .slot-nick').map((el) => el.textContent);
  assert.ok(names.includes('봇(농부)'), '봇 닉네임이 보인다');
  assert.ok(names.includes('봇(용사)'), '봇 닉네임이 보인다');

  // 자리가 다 차면 버튼이 사라지고 게임 시작이 열린다.
  assert.equal(hostApp.$('#fillBotsBtn').classList.contains('hidden'), true);
  assert.equal(hostApp.$('#startBtn').disabled, false);

  // 시작을 누르면 게임 화면으로 넘어간다.
  hostApp.$('#startBtn').click();
  await waitFor(() => !hostApp.$('#screen-game').classList.contains('hidden'), '게임 화면');
  assert.equal((await R.roomOf(env, host.user.id)).status, 'playing');

  hostApp.dom.window.close();
  friendApp.dom.window.close();
});

test('대기실 — 방장 혼자 봇 3명을 채우고, 환생 투표를 열면 화면이 환생 준비로 넘어간다', async () => {
  const env = makeEnv();
  const host = await newUser(env, 'UI솔로', 'warrior');
  await R.createRoom(env, host.user, {}, 1000);

  const app = await openApp(env, host.token);
  assert.match(app.$('#fillBotsBtn').textContent, /3자리/);
  app.$('#fillBotsBtn').click();
  await waitFor(() => app.$$('#roomSlots .room-slot.filled').length === 4, '봇 3명 포함 4칸');
  assert.equal(app.$$('#roomSlots .slot-bot').length, 3);

  app.$('#startBtn').click();
  await waitFor(() => !app.$('#screen-game').classList.contains('hidden'), '게임 화면');

  // 환생 투표 올리기 → 봇 자동 찬성으로 바로 rebirth_setup 화면.
  await waitFor(() => app.$('#voteOpen'), '환생 투표 버튼');
  app.$('#voteOpen').click();
  await waitFor(() => !app.$('#screen-rebirth').classList.contains('hidden'), '환생 준비 화면');
  assert.equal((await R.roomOf(env, host.user.id)).status, 'rebirth_setup');
  assert.equal(app.$('#rbStartBtn').disabled, false, '배분이 이미 맞아 새 회차 시작이 열린다');
  assert.ok(app.$('#rbMembers').textContent.includes('봇(대장장이)'), '환생 준비 명단에도 봇이 보인다');

  app.dom.window.close();
});

test('대기실 — HTTP 경로도 같은 응답을 준다(POST /api/rooms/fill-bots)', async () => {
  const env = makeEnv();
  const host = await newUser(env, 'HTTPUI', 'farmer');
  await R.createRoom(env, host.user, {}, 1000);
  const res = await worker.fetch(
    new Request('https://coin-forge.test/api/rooms/fill-bots', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${host.token}` },
      body: '{}',
    }),
    env,
  );
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.filled, 3);
  assert.equal(body.room.members.filter((m) => m.is_bot).length, 3);
});

test('대장장이 타이밍 게이지 — 채굴을 누르면 그 자리에 멈추고, 쿨타임이 끝나면 다시 움직인다', async () => {
  const env = makeEnv(400); // 쿨타임 0.4초 — 멈춘 상태를 관찰할 수 있게
  const host = await newUser(env, 'UI장인', 'blacksmith');
  await R.createRoom(env, host.user, {}, 1000);
  await R.fillBots(env, host.user, 1100);
  await R.startRound(env, host.user, 1200);

  const app = await openApp(env, host.token, '#screen-game');
  const needle = app.$('#gaugeNeedle');
  assert.ok(needle, '타이밍 게이지 바늘이 그려져야 한다');

  // 1) 시간이 흐르면 바늘이 움직인다 — left가 아니라 transform만 바뀐다(리플로우 없음).
  const first = needle.style.transform;
  await sleep(150);
  const second = needle.style.transform;
  assert.match(second, /^translate3d\(/, 'transform 기반으로 움직여야 한다');
  assert.notEqual(second, first, '바늘이 움직여야 한다');
  assert.equal(needle.style.left, '', 'left를 직접 바꾸지 않는다');

  // 2) 채굴 버튼을 누르면 그 위치에서 즉시 멈춘다.
  const clickedAt = Date.now();
  app.$('#actionBtn').click();
  const frozen = needle.style.transform;
  await sleep(160);
  assert.equal(needle.style.transform, frozen, '쿨타임 동안 바늘이 찍은 자리에 고정된다');

  // 3) 응답이 오면 등급과 안내가 표시된다.
  await waitFor(() => app.$('#gradeFlash').textContent.trim().length > 0, '등급 표시');
  assert.match(app.$('#gradeFlash').textContent, /PERFECT!|GOOD!|MISS/);
  assert.equal(app.$('#gradeFlash').querySelector('span') !== null, true, '안내 문구도 함께 보여 준다');

  // 4) 쿨타임이 지나 다시 채굴할 수 있게 되면 바늘이 다시 움직인다.
  await waitFor(() => needle.style.transform !== frozen, '바늘 재시작', 3000);
  assert.ok(Date.now() - clickedAt >= 300, '쿨타임을 기다린 뒤에 재시작한다');

  app.dom.window.close();
});
