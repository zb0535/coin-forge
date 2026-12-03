/* ==========================================================================
   COIN FORGE — 클라이언트 (바닐라 JS, 픽셀 도트 UI)
   ========================================================================== */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fmt = (n) => Number(n || 0).toLocaleString('ko-KR');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ══════════════════════════════════════════════ 픽셀 아이콘 */
  const ICONS = {
    hammer: {
      w: 16, h: 16, p: { M: '#e2e8f0', m: '#94a3b8', W: '#b45309', w: '#78350f' },
      rows: [
        '................', '................', '....MMMMMMMM....', '...MMMMMMMMMM...',
        '..MMMMMMMMMMMM..', '..MMMmmmmmmMMM..', '..MMMmmmmmmMMM..', '..MMMMMMMMMMMM..',
        '..MMMMMMMMMMMM..', '...MMMMMMMMMM...', '.....WWWWWW.....', '......WWWW......',
        '......WwWw......', '......WwWw......', '......WwWw......', '......WwWw......',
      ],
    },
    rod: {
      w: 16, h: 16, p: { B: '#b45309', T: '#e2e8f0', H: '#cbd5e1' },
      rows: [
        '................', '................', '.............B..', '............B.T.',
        '...........B..T.', '..........B...T.', '.........B....T.', '........B.....T.',
        '.......B......T.', '......B.......T.', '.....B........T.', '....B.........T.',
        '...B..........H.', '..BB.........HH.', '..B.............', '................',
      ],
    },
    hoe: {
      w: 16, h: 16, p: { B: '#b45309', M: '#cbd5e1', m: '#64748b' },
      rows: [
        '................', '..............BB', '.............B..', '............B...',
        '...........B....', '..........B.....', '.........B......', '........B.......',
        '.......B........', '......B.........', '.....B..........', '....B...........',
        '..MMMMMMMMMM....', '..MMmmmmmmMM....', '...MMMMMMMM.....', '................',
      ],
    },
    sword: {
      w: 16, h: 16, p: { M: '#e2e8f0', m: '#94a3b8', G: '#facc15', h: '#b45309' },
      rows: [
        '.......MM.......', '.......MM.......', '......MMMM......', '.......MM.......',
        '.......MM.......', '.......MM.......', '.......mM.......', '.......Mm.......',
        '.......mM.......', '.......Mm.......', '...GGGGGGGGGG...', '.......hh.......',
        '.......hh.......', '......hhhh......', '......hhhh......', '................',
      ],
    },
    coin: {
      w: 12, h: 12, p: { G: '#b8860b', Y: '#facc15', w: '#fff6c9' },
      rows: [
        '....GGGG....', '..GGYYYYGG..', '.GYYYYYYYYG.', '.GYYYGGYYYG.',
        'GYYYwGGwYYYG', 'GYYYwGGwYYYG', 'GYYYYGGYYYYG', 'GYYYwGGwYYYG',
        '.GYYYGGYYYG.', '.GYYYYYYYYG.', '..GGYYYYGG..', '....GGGG....',
      ],
    },
    anvil: {
      w: 16, h: 12, p: { A: '#cbd5e1', a: '#64748b' },
      rows: [
        '................', '...AAAAAAAAAA...', '..AAAAAAAAAAAA..', '..AAAAAAAAAAAA..',
        '...AAAAAAAAAA...', '.....AAAAAA.....', '....AAAAAAAA....', '...AAAAAAAAAA...',
        '.....AAAAAA.....', '....AAAAAAAA....', '..aaAAAAAAAAaa..', '................',
      ],
    },
    ingot: {
      w: 12, h: 6, p: { I: '#e2e8f0', i: '#94a3b8', d: '#475569' },
      rows: [
        '..dddddddd..', '.dIIIIIIIId.', '.dIIIIIIIId.', '.diiiiiiiid.', '..dddddddd..', '............',
      ],
    },
    scroll: {
      w: 12, h: 12, p: { P: '#f3e3bd', p: '#b98a4a' },
      rows: [
        '..PPPPPPPP..', '.PPPPPPPPPP.', '.PpPPPPPPpP.', '.PPPPPPPPPP.',
        '.PpPPPPPPpP.', '.PPPPPPPPPP.', '.PpPPPPPPpP.', '.PPPPPPPPPP.',
        '.PpPPPPPPpP.', '.PPPPPPPPPP.', '.PPPPPPPPPP.', '..PPPPPPPP..',
      ],
    },
    gem: {
      w: 12, h: 12, p: { G: '#38bdf8', g: '#0ea5e9', w: '#e0f2fe' },
      rows: [
        '............', '....GGGG....', '...GGGGGG...', '..GGwwGGGG..',
        '.GGwwGGGGGG.', 'GGwwGGGGGGGG', '.GGwwGGGGGG.', '..GGwwGGGG..',
        '...GGwwGG...', '....GGGG....', '.....GG.....', '............',
      ],
    },
    fish: {
      w: 12, h: 12, p: { F: '#60a5fa', T: '#f97316', w: '#0f172a' },
      rows: [
        '............', '...T.FFFF...', '..TTFFFFFF..', '.TTFFFwFFFF.',
        '.TTFFFwFFFF.', '..TTFFFFFF..', '...T.FFFF...', '............',
        '............', '............', '............', '............',
      ],
    },
    apple: {
      w: 12, h: 12, p: { R: '#f87171', r: '#ef4444', b: '#a16207' },
      rows: [
        '.....bb.....', '....b..b....', '...RRRRRR...', '..RRRRRRRR..',
        '.RRRRrrRRRR.', '.RRRrrrrRRR.', '.RRRRrrRRRR.', '..RRRRRRRR..',
        '...RRRRRR...', '....RRRR....', '............', '............',
      ],
    },
    potion: {
      w: 12, h: 12, p: { b: '#a16207', c: '#94a3b8', g: '#a78bfa' },
      rows: [
        '............', '....bbbb....', '....b..b....', '....b..b....',
        '...cccccc...', '..cggggggc..', '..cggggggc..', '..cggggggc..',
        '..cggggggc..', '...cccccc...', '............', '............',
      ],
    },
    pickaxe: {
      w: 16, h: 16, p: { M: '#cbd5e1', B: '#b45309' },
      rows: [
        '................', '....MM....MM....', '...MMMM..MMMM...', '..MM..MMMM..MM..',
        '..M....MM....M..', '.......BB.......', '......BB........', '.....BB.........',
        '....BB..........', '...BB...........', '..BB............', '..BB............',
        '..B.............', '................', '................', '................',
      ],
    },
    shop: {
      w: 16, h: 16, p: { R: '#f87171', r: '#b91c1c', W: '#e2e8f0', w: '#94a3b8' },
      rows: [
        '................', '....RRRRRRRR....', '...RRRRRRRRRR...', '...WWWWWWWWWW...',
        '...WwWWWWWWwW...', '...WWWWWWWWWW...', '...WwWWWWWWwW...', '...WWWWWWWWWW...',
        '...WwWWWWWWwW...', '...WWWWWWWWWW...', '...WwWWWWWWwW...', '...WWWWWWWWWW...',
        '...wWWWWWWWWw...', '................', '................', '................',
      ],
    },
    trophy: {
      w: 12, h: 12, p: { Y: '#facc15', G: '#b8860b' },
      rows: [
        '..GGGGGGGG..', '..GYYYYYYG..', '..GYYYYYYG..', '...GYYYYG...',
        '....GYYG....', '.....GG.....', '.....GG.....', '....GGGG....',
        '...GGGGGG...', '..GGGGGGGG..', '............', '............',
      ],
    },
    chest: {
      w: 12, h: 12, p: { Y: '#b45309', b: '#3b2a1a', G: '#facc15' },
      rows: [
        '............', '..bbbbbbbb..', '.bYYYYYYYYb.', '.bYYYYYYYYb.',
        '.bYYYGGYYYb.', '.bYYYGGYYYb.', '.bYYYYYYYYb.', '.bYYYYYYYYb.',
        '..bbbbbbbb..', '............', '............', '............',
      ],
    },
    scale: {
      w: 12, h: 12, p: { S: '#4ade80', s: '#15803d', w: '#dcfce7' },
      rows: [
        '............', '.....SS.....', '....SSSS....', '...SSSSSS...',
        '..SSSSSSSS..', '..SSwwSSSS..', '..SSwwSSSS..', '...SSSSSS...',
        '....SSSS....', '.....ss.....', '............', '............',
      ],
    },
    bone: {
      w: 12, h: 12, p: { B: '#f8fafc', b: '#cbd5e1', d: '#64748b' },
      rows: [
        '............', '..BB....BB..', '.BbBB..BBbB.', 'dBBBBBBBBBBd',
        'dBBBBBBBBBBd', '.BbBB..BBbB.', '..BB....BB..', '............',
        '............', '............', '............', '............',
      ],
    },
    worm: {
      w: 12, h: 12, p: { W: '#f9a8d4', w: '#be185d', d: '#831843' },
      rows: [
        '............', '..WWW.......', '.W...W......', '.W...WWWWW..',
        '..WWW....W..', '.......W.W..', '.......WW...', '............',
        '............', '............', '............', '............',
      ],
    },
    dung: {
      w: 12, h: 12, p: { D: '#a16207', d: '#713f12', l: '#d97706' },
      rows: [
        '............', '....dddd....', '...dDDDDd...', '..dDlDDDDd..',
        '.dDDlDDDDDd.', '.dDDDDlDDDd.', '.dDdDDDDdDd.', '..ddddddddd.',
        '............', '............', '............', '............',
      ],
    },
  };

  function pixelSvg(name, size = 24) {
    const def = ICONS[name];
    if (!def) return '';
    let rects = '';
    def.rows.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        const ch = row[x];
        if (ch === '.' || !def.p[ch]) { x += 1; continue; }
        let run = 1;
        while (x + run < row.length && row[x + run] === ch) run += 1;
        rects += `<rect x="${x}" y="${y}" width="${run}" height="1" fill="${def.p[ch]}"/>`;
        x += run;
      }
    });
    return `<svg class="px" width="${size}" height="${size}" viewBox="0 0 ${def.w} ${def.h}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
  }

  const TOOL_ICON = { hammer: 'hammer', rod: 'rod', hoe: 'hoe', sword: 'sword' };
  const ICON_FOR_ITEM = {
    stone: 'gem', iron: 'ingot', mithril: 'gem', charm: 'potion', dragon_scale: 'scale', monster_bone: 'bone',
    bait: 'worm', monster_dung: 'dung', potion: 'potion',
    carp: 'fish', salmon: 'fish', golden_carp: 'fish', deep_tuna: 'fish', treasure_box: 'chest',
    wheat: 'apple', pumpkin: 'apple', golden_apple: 'apple', mandrake: 'apple',
  };
  const iconFor = (key) => pixelSvg(ICON_FOR_ITEM[key] || 'gem', 20);
  const itemIcon = (it) => (ICON_FOR_ITEM[it.key] ? iconFor(it.key) : `<span class="emoji">${it.icon || '❔'}</span>`);

  /* ══════════════════════════════════════════════ 상태 */
  const TOKEN_KEY = 'coinforge.token';
  const store = { token: localStorage.getItem(TOKEN_KEY) || '' };

  const state = {
    config: null,
    user: null,
    tab: 'act',
    authMode: 'login',
    jobPick: null,
    marketTab: 'quests',
    marketSub: 'buy',
    marketFilter: 'all',
    rankTab: 'coins',
    questFilter: 'all',
    quests: null,
    market: null,
    shop: null,
    rankings: null,
    feed: [],
    cooldownUntil: 0,
    sellKind: 'item',
    oddsTool: null,
    actJob: null,
    farm: null,
    clicker: null,
    fishing: false,
    busy: false,
    gaugeLocked: false,
    screen: 'auth',
    room: null,
    joinJob: null,
    sharesDraft: null,
  };

  /* ══════════════════════════════════════════════ API */
  async function api(path, { method = 'GET', body } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (store.token) headers.Authorization = 'Bearer ' + store.token;
    let res;
    try {
      res = await fetch('/api' + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch (_e) {
      const err = new Error('서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.');
      err.payload = { code: 'network' };
      throw err;
    }
    let data = null;
    try { data = await res.json(); } catch (_e) { /* noop */ }
    if (!res.ok || !data || data.ok === false) {
      if (res.status === 401 && store.token) logoutLocal();
      const info = (data && data.error) || { code: 'unknown', message: '요청을 처리하지 못했습니다.' };
      const err = new Error(info.message || '요청을 처리하지 못했습니다.');
      err.payload = info;
      err.status = res.status;
      throw err;
    }
    return data;
  }

  /* ══════════════════════════════════════════════ 토스트 */
  function toast(message, kind = '') {
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.innerHTML = message;
    $('#toasts').appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 2800);
  }

  /* ══════════════════════════════════════════════ 부팅 */
  async function boot() {
    $('#logoAnvil').innerHTML = pixelSvg('anvil', 62);
    if ($('#lobbyAnvil')) $('#lobbyAnvil').innerHTML = pixelSvg('anvil', 54);
    $('#boardScroll').innerHTML = pixelSvg('scroll', 28);
    $('#fxHammer').innerHTML = pixelSvg('hammer', 64);
    $$('[data-px]').forEach((el) => { el.innerHTML = pixelSvg(el.dataset.px, Number(el.dataset.size) || 18); });
    try {
      state.config = (await api('/config')).config;
    } catch (_e) {
      document.body.innerHTML = '<p style="padding:24px">서버에 연결할 수 없습니다. 새로고침해 주세요.</p>';
      return;
    }
    renderJobCards();
    bindAuth();
    if (store.token) {
      try {
        enterGame((await api('/me')).user);
        return;
      } catch (_e) { logoutLocal(); }
    }
    showAuth();
  }

  function hideScreens() {
    ['#screen-auth', '#screen-lobby', '#screen-room', '#screen-rebirth', '#screen-game'].forEach((sel) => {
      const el = $(sel);
      if (el) el.classList.add('hidden');
    });
  }

  function showAuth() {
    hideScreens();
    state.screen = 'auth';
    $('#screen-auth').classList.remove('hidden');
  }

  function logoutLocal() {
    store.token = '';
    localStorage.removeItem(TOKEN_KEY);
    state.user = null;
    state.actJob = null;
    state.farm = null;
    state.clicker = null;
    state.room = null;
    state.sharesDraft = null;
    if (document.body) delete document.body.dataset.job;
  }

  /* ══════════════════════════════════════════════ 인증 */
  function renderJobCards() {
    const wrap = $('#jobCards');
    wrap.innerHTML = Object.entries(state.config.jobs).map(([key, job]) => `
      <button class="job-card ${state.jobPick === key ? 'selected' : ''}" data-job="${key}" type="button">
        ${pixelSvg(TOOL_ICON[job.tool], 30)}
        <b>${esc(job.name)}</b>
        <small>${esc(job.tagline)}</small>
      </button>`).join('');
    $$('.job-card', wrap).forEach((btn) => {
      btn.onclick = () => {
        state.jobPick = btn.dataset.job;
        renderJobCards();
        $('#jobHint').textContent = state.config.jobs[state.jobPick].desc;
      };
    });
  }

  function setAuthMode(mode) {
    state.authMode = mode;
    $$('#authTabs button').forEach((b) => b.classList.toggle('active', b.dataset.auth === mode));
    $('#jobPick').classList.toggle('hidden', mode !== 'join');
    $('#authSubmit').textContent = mode === 'join' ? '캐릭터 만들기' : '대장간 입장';
    $('#inPin').setAttribute('autocomplete', mode === 'join' ? 'new-password' : 'current-password');
    hideAuthError();
  }

  function showAuthError(msg) { const el = $('#authError'); el.textContent = msg; el.classList.remove('hidden'); }
  function hideAuthError() { $('#authError').classList.add('hidden'); }

  function bindAuth() {
    $$('#authTabs button').forEach((b) => { b.onclick = () => setAuthMode(b.dataset.auth); });
    setAuthMode('login');
    $('#authForm').onsubmit = async (e) => {
      e.preventDefault();
      hideAuthError();
      const nickname = $('#inNick').value.trim();
      const pin = $('#inPin').value.trim();
      if (!nickname) return showAuthError('닉네임을 입력해 주세요.');
      if (!/^\d{4}$/.test(pin)) return showAuthError('PIN은 숫자 4자리입니다.');
      if (state.authMode === 'join' && !state.jobPick) return showAuthError('직업을 선택해 주세요.');
      const btn = $('#authSubmit');
      btn.disabled = true;
      try {
        const body = state.authMode === 'join' ? { nickname, pin, job: state.jobPick } : { nickname, pin };
        const data = await api(state.authMode === 'join' ? '/register' : '/login', { method: 'POST', body });
        store.token = data.token;
        localStorage.setItem(TOKEN_KEY, data.token);
        $('#inPin').value = '';
        enterGame(data.user);
        toast(state.authMode === 'join'
          ? `<b>${esc(nickname)}</b> 님, ${esc(data.user.job_name)}로 시작합니다!`
          : `어서 오세요, <b>${esc(nickname)}</b> 님.`, 'gold');
      } catch (err) {
        showAuthError(err.message);
      } finally {
        btn.disabled = false;
        setAuthMode(state.authMode);
      }
    };
  }

  /* ══════════════════════════════════════════════ 게임 진입 */
  function setTheme(job) {
    if (job) document.body.dataset.job = job;
    else delete document.body.dataset.job;
  }

  function enterGame(user) {
    state.user = user;
    state.feed = [];
    state.actJob = null;
    state.farm = null;
    state.clicker = null;
    state.gaugeLocked = false;
    stopGauge();
    state.room = user.room || null;
    setTheme(user.job);
    $('#screen-auth').classList.add('hidden');
    routeToRoom();
    startCooldownTicker();
    startPolling();
    startRoomPolling();
  }

  /* ── 방 상태에 따라 로비 / 대기실 / 환생 준비 / 게임으로 ── */
  async function routeToRoom() {
    if (!state.user) return;
    const badge = state.user.room;
    state.room = badge || null;
    if (!badge) { showLobby(); return; }
    if (badge.status === 'playing') { showGameScreen(); return; }
    try {
      const data = await api('/room');
      state.room = data.room;
    } catch (_e) { /* noop */ }
    if (!state.room) { showLobby(); return; }
    if (state.room.status === 'waiting') showRoom();
    else if (state.room.status === 'rebirth_setup') showRebirth();
    else if (state.room.status === 'playing') showGameScreen();
    else showLobby();
  }

  function applyUser(user) {
    state.user = user;
    if (user.room) {
      // /me 는 요약(room badge)만 준다 — 화면이 들고 있던 멤버 목록은 유지하고 상태만 덮어쓴다.
      const same = state.room && state.room.id === user.room.id;
      state.room = { ...(same ? state.room : {}), ...user.room };
    }
    setTheme(user.job);
    renderHeader();
    renderRoomChip();
    if (state.actJob !== user.job) renderAct();
    else refreshAct();
    renderForge();
    renderVoteBar();
    if (state.tab === 'market') {
      if (state.marketTab === 'quests' && state.quests) renderQuests();
      if (state.marketTab === 'buy') renderMarket();
    }
  }

  function myTool() {
    if (!state.user) return null;
    const type = state.config.jobs[state.user.job].tool;
    return state.user.tools.filter((t) => t.tool_type === type && !t.listed).sort((a, b) => b.level - a.level)[0] || null;
  }

  function renderHeader() {
    const u = state.user;
    if (!u) return;
    const job = state.config.jobs[u.job];
    $('#hudIcon').innerHTML = pixelSvg(TOOL_ICON[job.tool], 26);
    $('#hudNick').textContent = u.nickname;
    $('#hudJob').textContent = `${job.icon} ${job.name} · ${job.tool_name}`;
    const coin = $('#coinValue');
    const before = coin.textContent;
    coin.textContent = fmt(u.coins);
    if (before !== coin.textContent) {
      $('#hudCoins').classList.remove('pop');
      void $('#hudCoins').offsetWidth;
      $('#hudCoins').classList.add('pop');
    }
    $('#onlineCount').textContent = u.online;
    const eq = myTool();
    $('#toolChip').textContent = `${job.tool_name} +${eq ? eq.level : 0}`;
    const forgeLabel = document.querySelector('[data-tab="forge"] .tab-label');
    if (forgeLabel) forgeLabel.textContent = u.job === 'blacksmith' ? '강화·제작' : '장비';
    renderRoomChip();
  }

  /* ══════════════════════════════════════════════ 탭 */
  function switchTab(tab) {
    state.tab = tab;
    // 낚시 중에 다른 탭으로 가면 줄다리기를 접는다(미끼는 아직 안 씀).
    if (tab !== 'act' && state.fishing) {
      state.fishing = false;
      state.fish = null;
    }
    $$('.tabpanel').forEach((p) => p.classList.add('hidden'));
    $('#tab-' + tab).classList.remove('hidden');
    $$('#tabbar button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    if (tab === 'market') {
      if (state.marketTab === 'quests') loadQuests();
      if (state.marketTab === 'buy') loadMarket();
      if (state.marketTab === 'shop') loadShop();
    }
    if (tab === 'rank') loadRankings();
    if (tab === 'act') renderAct();
    refreshUser();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function refreshUser() {
    if (!state.user) return;
    try {
      const data = await api('/me');
      state.user = data.user;
      renderHeader();
    } catch (_e) { /* noop */ }
  }

  function renderAll() {
    renderHeader();
    renderAct();
    renderForge();
    if (state.tab === 'market') {
      if (state.marketTab === 'quests') loadQuests();
      else if (state.marketTab === 'buy') loadMarket();
      else if (state.marketTab === 'shop') loadShop();
    }
    if (state.tab === 'rank') renderRankings();
  }

  /* ══════════════════════════════════════════════ 활동 */
  function pips(level) {
    return Array.from({ length: 10 }, (_, i) => `<i class="${i < level ? 'on' : ''}"></i>`).join('');
  }

  function invQty(key) {
    const row = (state.user.inventory || []).find((i) => i.key === key);
    return row ? row.qty : 0;
  }

  function renderAct() {
    const u = state.user;
    if (!u) return;
    state.actJob = u.job;
    // 다른 직업으로 바뀌면 게이지 잠금은 의미가 없다.
    if (u.job !== 'blacksmith') state.gaugeLocked = false;
    const job = state.config.jobs[u.job];
    const tool = myTool();
    const level = tool ? tool.level : 0;
    $('#actToolIcon').innerHTML = pixelSvg(TOOL_ICON[job.tool], 46);
    $('#actPips').innerHTML = pips(level);
    $('#actEyebrow').textContent = `${job.name} · ${job.tool_name}`;
    $('#actToolName').innerHTML = `${esc(job.tool_name)} <span class="plus">+${level}</span>`;
    $('#actDesc').textContent = job.desc;
    $('#actionLabel').textContent = job.action;
    $('#actionIcon').innerHTML = pixelSvg(job.tool === 'hammer' ? 'pickaxe' : job.tool, 30);
    $('#actControls').classList.toggle('hidden', u.job === 'farmer' || u.job === 'warrior');
    if (u.job === 'warrior') initClicker();
    renderGamePanel(u);
    if (u.job === 'farmer') loadFarm();
    renderStage(u);
    renderSupplyBar(u);
    renderJobPanel(u);
    renderOdds();
    renderInventory();
    renderFeed();
    updateCooldownUI();
  }

  /** 같은 직업에서 수치만 바뀐 경우 — 미니게임 DOM은 건드리지 않는다. */
  function refreshAct() {
    const u = state.user;
    if (!u) return;
    const job = state.config.jobs[u.job];
    const tool = myTool();
    const level = tool ? tool.level : 0;
    $('#actPips').innerHTML = pips(level);
    if (u.job === 'warrior') syncClickerStats();
    $('#actToolName').innerHTML = `${esc(job.tool_name)} <span class="plus">+${level}</span>`;
    renderSupplyBar(u);
    renderJobPanel(u);
    renderOdds();
    renderInventory();
    renderFeed();
    updateCooldownUI();
  }

  /* ────────────── 직업별 무대 ────────────── */
  const MONSTER_EMOJI = { slime: '🟢', goblin: '👺', orc: '👹', golem: '🗿', dragon: '🐉' };

  function renderStage(u) {
    const el = $('#stage');
    if (!el) return;
    const level = u.equipped_level || 0;
    if (u.job === 'blacksmith') {
      el.className = 'stage smith';
      el.innerHTML = `<div class="stage-inner">
        <span class="stage-prop forge" style="left:18px;bottom:12px">🔥</span>
        <i class="spark a"></i><i class="spark b"></i>
        <span class="stage-prop anvil">${pixelSvg('anvil', 58)}</span>
        <span class="stage-cap">용광로 · 모루 — 캔 광석을 벼린다</span>
        <span class="stage-tag">🔨 망치 +${level}</span>
      </div>`;
      return;
    }
    if (u.job === 'fisher') {
      el.className = 'stage fisher';
      el.innerHTML = `<div class="stage-inner"><div class="waves"></div>
        <span class="stage-prop fish" style="left:24px;bottom:52px">🐟</span>
        <span class="stage-prop rod">${pixelSvg('rod', 46)}</span>
        <span class="stage-cap">심해 부두 · 물고기가 당긴다</span>
        <span class="stage-tag">🎣 낚싯대 +${level}</span>
      </div>`;
      return;
    }
    if (u.job === 'farmer') {
      el.className = 'stage farmer';
      el.innerHTML = `<div class="stage-inner"><div class="soil"></div>
        <span class="stage-prop sprout" style="left:18px;bottom:64px">🌱</span>
        <span class="stage-prop sprout" style="left:58px;bottom:82px">🌾</span>
        <span class="stage-prop sprout" style="left:104px;bottom:58px">🌱</span>
        <span class="stage-cap">햇살 농장 · 밭을 가꾸면 알아서 자란다</span>
        <span class="stage-tag">🌾 호미 +${level}</span>
      </div>`;
      return;
    }
    const m = state.clicker && state.clicker.monster;
    el.className = 'stage warrior';
    el.innerHTML = `<div class="stage-inner">
      <span class="stage-prop monster">${m ? (MONSTER_EMOJI[m.key] || '👹') : '🕯️'}</span>
      <span class="stage-cap">던전 B1 · ${m ? esc(m.name) : '몬스터 탐색 중'}</span>
      <span class="stage-tag">⚔️ 검 +${level}</span>
    </div>`;
  }

  /* ────────────── 소모 자원 바 ────────────── */
  function renderSupplyBar(u) {
    const el = $('#supplyBar');
    if (!el) return;
    const s = u.supply;
    if (!s) { el.classList.add('hidden'); el.innerHTML = ''; return; }
    const low = s.qty < 1;
    el.classList.remove('hidden');
    el.classList.toggle('low', low);
    el.innerHTML = `
      <span class="sup-ico">${s.icon}</span>
      <div class="sup-main">
        <b>${esc(s.name)}</b>
        <small>${low ? esc(s.hint) : '활동·사냥 1회에 1개 소모'}</small>
        ${low ? `<div class="supply-actions">
          <button class="mini-btn" type="button" id="supQuest">의뢰 올리기</button>
          <button class="mini-btn" type="button" id="supMarket">장터 가기</button>
        </div>` : ''}
      </div>
      <span class="sup-qty">${fmt(s.qty)}개</span>`;
    if (low) {
      const meta = state.config.items[s.key] || {};
      $('#supQuest').onclick = () => openQuestForm({ item_key: s.key, qty: 5 });
      $('#supMarket').onclick = () => jumpToMarket(meta.group || 'all');
    }
  }

  /* ────────────── 직업별 미니게임 틀 ────────────── */
  function renderGamePanel(u) {
    const panel = $('#gamePanel');
    if (!panel) return;
    if (u.job === 'blacksmith') {
      stopGauge();
      panel.innerHTML = `<div class="panel">
        <div class="panel-head"><h3>⛏ 타이밍 채굴</h3><span class="muted small">가운데 PERFECT</span></div>
        <div class="gauge-wrap">
          <div class="gauge">
            <div class="zone miss"></div><div class="zone good"></div>
            <div class="zone perfect"></div><div class="zone good r"></div><div class="zone miss r"></div>
            <i class="gauge-needle" id="gaugeNeedle"></i>
          </div>
          <div class="gauge-legend"><span>MISS</span><span>GOOD</span><b>PERFECT</b><span>GOOD</span><span>MISS</span></div>
          <div class="grade-flash" id="gradeFlash"></div>
        </div>
      </div>`;
      startGauge();
      return;
    }
    if (u.job === 'fisher') {
      panel.innerHTML = `<div class="panel tug">
        <div class="panel-head"><h3>🎣 줄다리기 낚시</h3><span class="muted small">반대로 당겨라 · 3라운드</span></div>
        <div class="tug-prompt" id="tugPrompt"><span class="tug-fish">🐟</span><b>낚시 시작!</b><small>물고기가 당기는 반대 방향을 누르세요</small></div>
        <div class="tug-bar" id="tugBar"><i></i></div>
        <div class="tug-btns">
          <button type="button" id="tugLeft" ${state.fishing ? '' : 'disabled'}>◀ 왼쪽</button>
          <button type="button" id="tugRight" ${state.fishing ? '' : 'disabled'}>오른쪽 ▶</button>
        </div>
        <div class="tug-score" id="tugScore">라운드 0/3 · 성공 0</div>
        <div class="tug-flash" id="tugFlash"></div>
      </div>`;
      $('#tugLeft').onclick = () => answerTug('left');
      $('#tugRight').onclick = () => answerTug('right');
      if (state.fish) runFishRound();
      return;
    }
    if (u.job === 'farmer') {
      if (state.farm) renderFarm();
      else panel.innerHTML = '<div class="panel"><p class="empty">밭을 불러오는 중…</p></div>';
      return;
    }
    if (u.job === 'warrior') renderClicker();
  }

  /* ────────────── 🔨 대장장이: 타이밍 게이지 ────────────── */
  // 바늘은 게이지 폭의 0~100%를 초당 100%(편도 1초) 속도로 왕복한다.
  // 프레임 수가 아니라 흐른 시간으로 위치를 계산하므로 60Hz·120Hz 기기에서 속도가 같고,
  // 위치는 transform만 바꿔 레이아웃 재계산 없이 합성 단계에서 움직인다.
  const GAUGE_SPEED = 100; // %/초
  const GAUGE_MAX_DT = 0.05; // 탭 복귀 등으로 프레임 간격이 벌어져도 튀지 않게 제한
  let gaugeRAF = null;
  let gaugePos = 50;
  let gaugeDir = 1;
  let gaugeLastTs = 0;

  function paintGauge() {
    const needle = $('#gaugeNeedle');
    if (!needle) return;
    needle.style.transform = `translate3d(${gaugePos.toFixed(2)}%, 0, 0)`;
  }

  function startGauge() {
    stopGauge();
    if (state.actJob !== 'blacksmith' || state.tab !== 'act') return;
    if (!$('#gaugeNeedle')) return;
    paintGauge();
    if (state.gaugeLocked) return; // 잠금 중에는 찍은 자리에 그대로 둔다
    gaugeLastTs = 0;
    const tick = (ts) => {
      gaugeRAF = null;
      if (state.actJob !== 'blacksmith' || state.tab !== 'act' || state.gaugeLocked) return;
      if (!gaugeLastTs) gaugeLastTs = ts;
      const dt = Math.min(GAUGE_MAX_DT, Math.max(0, (ts - gaugeLastTs) / 1000));
      gaugeLastTs = ts;
      gaugePos += gaugeDir * GAUGE_SPEED * dt;
      if (gaugePos >= 100) { gaugePos = 200 - gaugePos; gaugeDir = -1; }
      else if (gaugePos <= 0) { gaugePos = -gaugePos; gaugeDir = 1; }
      if (gaugePos < 0) gaugePos = 0;
      if (gaugePos > 100) gaugePos = 100;
      paintGauge();
      gaugeRAF = requestAnimationFrame(tick);
    };
    gaugeRAF = requestAnimationFrame(tick);
  }

  function stopGauge() {
    if (gaugeRAF) cancelAnimationFrame(gaugeRAF);
    gaugeRAF = null;
    gaugeLastTs = 0;
  }

  /** 채굴 버튼을 누른 순간 — 바늘을 찍은 위치에 그대로 고정한다. */
  function lockGauge() {
    stopGauge();
    state.gaugeLocked = true;
    paintGauge();
  }

  /** 쿨타임이 끝나 다시 채굴할 수 있을 때 — 잠금을 풀고 바늘을 다시 움직인다. */
  function releaseGauge() {
    if (!state.gaugeLocked) return;
    state.gaugeLocked = false;
    const flash = $('#gradeFlash');
    if (flash) { flash.className = 'grade-flash'; flash.innerHTML = ''; }
    startGauge();
  }

  /** 잠금을 풀 때가 됐는지 확인 — 쿨타임 틱과 액션 응답 뒤에 호출된다. */
  function syncGaugeLock() {
    if (!state.gaugeLocked) return;
    if (!state.user || state.user.job !== 'blacksmith') return;
    if (state.busy) return; // API 응답 대기 중
    if (Date.now() < state.cooldownUntil) return; // 아직 쿨타임
    releaseGauge();
  }

  function gaugeGrade() {
    const d = Math.abs(gaugePos - 50);
    if (d <= 6) return 'perfect';
    if (d <= 26) return 'good';
    return 'miss';
  }

  const GRADE_FLASH = {
    perfect: { tag: 'PERFECT!', hint: '가운데 명중 — 최고 등급 광맥' },
    good: { tag: 'GOOD!', hint: '좋은 타격 — 쓸만한 광석' },
    miss: { tag: 'MISS…', hint: '바늘이 빗나갔다 — 철 조각만' },
  };

  function gradeFlashHtml(grade) {
    const g = GRADE_FLASH[grade];
    return g ? `<b>${g.tag}</b><span>${g.hint}</span>` : '';
  }

  /* ────────────── 🎣 낚시꾼: 줄다리기 ────────────── */
  function startFishing() {
    if (state.fishing || !state.user) return;
    const s = state.user.supply;
    if (s && s.qty < 1) { toast(esc(s.hint), 'bad'); return; }
    state.fishing = true;
    state.fish = { round: 0, hits: 0, answered: false, dir: 'left' };
    renderGamePanel(state.user);
    updateCooldownUI();
    nextFishRound();
  }

  function nextFishRound() {
    const f = state.fish;
    if (!f) return;
    if (f.round >= 3) { finishFishing(); return; }
    f.round += 1;
    f.answered = false;
    f.dir = Math.random() < 0.5 ? 'left' : 'right';
    const prompt = $('#tugPrompt');
    if (prompt) {
      prompt.innerHTML = `<span class="tug-fish ${f.dir}">🐟</span><b>${f.dir === 'left' ? '◀ 왼쪽으로 당긴다!' : '오른쪽으로 당긴다! ▶'}</b><small>반대 방향을 눌러라!</small>`;
    }
    const flash = $('#tugFlash');
    if (flash) { flash.className = 'tug-flash'; flash.textContent = ''; }
    runFishRound();
    updateFishScore();
  }

  function runFishRound() {
    const f = state.fish;
    if (!f) return;
    const round = f.round;
    const bar = $('#tugBar > i');
    if (bar) bar.style.width = '100%';
    const t0 = performance.now();
    // 환생(낚시꾼) 레벨마다 판정 시간이 +150ms 늘어난다.
    const limit = state.user.tug_window_ms || 1800;
    const tick = (t) => {
      if (!state.fish || state.fish !== f || f.round !== round || f.answered) return;
      const p = Math.min(1, (t - t0) / limit);
      if (bar) bar.style.width = (100 - p * 100) + '%';
      if (p >= 1) { f.answered = true; endFishRound(false); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function answerTug(side) {
    const f = state.fish;
    if (!f || f.answered) return;
    const correct = (f.dir === 'left' && side === 'right') || (f.dir === 'right' && side === 'left');
    f.answered = true;
    if (correct) f.hits += 1;
    endFishRound(correct);
  }

  function endFishRound(ok) {
    const flash = $('#tugFlash');
    if (flash) {
      flash.className = 'tug-flash ' + (ok ? 'ok' : 'no');
      flash.textContent = ok ? '좋아! 반대로 당겼다' : '놓쳤다…';
    }
    updateFishScore();
    const round = state.fish ? state.fish.round : 3;
    setTimeout(() => {
      if (!state.fish || state.fish.round !== round) return;
      if (state.fish.round >= 3) finishFishing();
      else nextFishRound();
    }, 420);
  }

  function updateFishScore() {
    const f = state.fish;
    const el = $('#tugScore');
    if (el && f) el.textContent = `라운드 ${Math.min(3, f.round)}/3 · 성공 ${f.hits}`;
  }

  async function finishFishing() {
    const f = state.fish;
    const hits = f ? f.hits : 0;
    state.fish = null;
    state.fishing = false;
    const flash = $('#tugFlash');
    if (flash) {
      flash.className = 'tug-flash ' + (hits >= 2 ? 'ok' : 'no');
      flash.textContent = hits === 3 ? '완벽한 줄다리기! 대어가 걸렸다!' : hits === 0 ? '물고기를 놓쳤다…' : `성공 ${hits}/3`;
    }
    const left = $('#tugLeft'); const right = $('#tugRight');
    if (left) left.disabled = true;
    if (right) right.disabled = true;
    await runAction({ hits });
  }

  /* ────────────── 🌾 농부: 방치형 농장 ────────────── */
  let farmTimer = null;

  function farmNow() { return Date.now() + (state.farmOffset || 0); }

  function countdownText(ms) {
    const sec = Math.max(0, Math.ceil(ms / 1000));
    return sec <= 0 ? '수확 가능! ✨' : `${sec}s 남음`;
  }

  async function loadFarm() {
    if (!state.user || state.user.job !== 'farmer') return;
    try {
      const data = await api('/farm');
      state.farm = data.farm;
      state.farmOffset = (data.now || Date.now()) - Date.now();
      renderFarm();
    } catch (e) { toast(esc(e.message), 'bad'); }
  }

  function renderFarm() {
    const farm = state.farm;
    if (!farm || !state.user || state.user.job !== 'farmer') return;
    const panel = $('#gamePanel');
    const plots = farm.plots.map((p) => {
      if (!p.crop) {
        const opts = farm.crops.filter((c) => c.unlocked)
          .map((c) => `<option value="${c.key}">${c.icon} ${esc(c.name)} (${c.grow_sec}s)</option>`).join('');
        return `<div class="plot empty">
          <div class="plot-top">밭 ${p.plot + 1} · 비어 있음</div>
          <select class="plot-crop" data-plot-sel="${p.plot}">${opts}</select>
          <button class="mini-btn" type="button" data-plant="${p.plot}">💩 심기</button>
        </div>`;
      }
      return `<div class="plot ${p.ready ? 'ripe' : ''}">
        <div class="plot-top">밭 ${p.plot + 1}</div>
        <div class="plot-crop-name">${p.icon} ${esc(p.name)}</div>
        <div class="plot-time" data-ready-at="${p.ready_at}">${countdownText(p.ready_at - farmNow())}</div>
        <button class="mini-btn" type="button" data-harvest="${p.plot}" ${p.ready ? '' : 'disabled'}>수확</button>
      </div>`;
    }).join('');
    const unlockBtns = farm.crops.filter((c) => !c.unlocked)
      .map((c) => `<button class="mini-btn" type="button" data-unlock="${c.key}" ${state.user.coins < c.unlock_cost ? 'disabled' : ''}>${c.icon} ${esc(c.name)} 해금 ${fmt(c.unlock_cost)}🪙</button>`)
      .join('') || '<span class="muted small">모든 작물 해금 완료</span>';
    const expandBtn = farm.expand
      ? `<button class="mini-btn" type="button" id="expandBtn" ${state.user.coins < farm.expand.cost ? 'disabled' : ''}>밭 확장 ${farm.expand.plots}칸 · ${fmt(farm.expand.cost)}🪙</button>`
      : '<span class="muted small">밭 최대 6칸</span>';
    panel.innerHTML = `<div class="panel">
      <div class="farm-head">
        <div><b>🌾 내 농장</b><div class="seed-count">💩 비료 ${fmt(farm.dung)} · 🪱 미끼 ${fmt(farm.bait)}</div></div>
        <button class="mini-btn" type="button" id="harvestAllBtn">다 자란 밭 모두 수확</button>
      </div>
      <div class="farm-plots">${plots}</div>
      <div class="farm-upgrades">${expandBtn}${unlockBtns}</div>
      <p class="muted small">밭마다 비료 1개를 쓰고 심으면 앱을 닫아도 시간이 흘러 자랍니다. 수확하면 작물과 함께 확률적으로 미끼도 나옵니다.</p>
    </div>`;
    if ($('#harvestAllBtn')) $('#harvestAllBtn').onclick = () => harvestFarm(null);
    $$('[data-plant]', panel).forEach((b) => {
      b.onclick = () => {
        const sel = panel.querySelector(`select[data-plot-sel="${b.dataset.plant}"]`);
        plantFarm(Number(b.dataset.plant), sel ? sel.value : 'wheat');
      };
    });
    $$('[data-harvest]', panel).forEach((b) => { b.onclick = () => harvestFarm(Number(b.dataset.harvest)); });
    $$('[data-unlock]', panel).forEach((b) => { b.onclick = () => unlockCrop(b.dataset.unlock); });
    if ($('#expandBtn')) $('#expandBtn').onclick = expandFarm;
    startFarmTicker();
  }

  function startFarmTicker() {
    if (farmTimer) return;
    farmTimer = setInterval(() => {
      if (!state.user || state.user.job !== 'farmer' || state.tab !== 'act') return;
      const now = farmNow();
      $$('[data-ready-at]').forEach((el) => {
        const readyAt = Number(el.dataset.readyAt);
        const left = readyAt - now;
        el.textContent = countdownText(left);
        const plot = el.closest('.plot');
        if (left <= 0 && plot) {
          plot.classList.add('ripe');
          const btn = plot.querySelector('[data-harvest]');
          if (btn) btn.disabled = false;
        }
      });
    }, 500);
  }

  async function plantFarm(plot, crop) {
    if (state.busy) return;
    state.busy = true;
    try {
      const data = await api('/farm/plant', { method: 'POST', body: { plot, crop } });
      applyUser(data.user);
      state.farm = null;
      await loadFarm();
      toast(`${data.planted.icon} ${esc(data.planted.name)} 심기 완료 · ${data.planted.grow_sec}초`, 'good');
    } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
  }

  async function harvestFarm(plot) {
    if (state.busy) return;
    state.busy = true;
    try {
      const data = await api('/farm/harvest', { method: 'POST', body: plot == null ? {} : { plot } });
      applyUser(data.user);
      state.farm = null;
      await loadFarm();
      const parts = (data.harvested || []).map((h) => `${h.icon} ${h.qty}`).join(' · ');
      toast(`수확! ${parts}${data.bait ? ` · 🪱 ${data.bait}` : ''}`, 'gold');
    } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
  }

  async function expandFarm() {
    if (state.busy) return;
    state.busy = true;
    try {
      const data = await api('/farm/expand', { method: 'POST', body: {} });
      applyUser(data.user);
      state.farm = null;
      await loadFarm();
      toast(`밭을 ${data.expanded.plots}칸으로 넓혔습니다`, 'gold');
    } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
  }

  async function unlockCrop(crop) {
    if (state.busy) return;
    state.busy = true;
    try {
      const data = await api('/farm/unlock', { method: 'POST', body: { crop } });
      applyUser(data.user);
      state.farm = null;
      await loadFarm();
      toast(`${data.unlocked.icon} ${esc(data.unlocked.name)} 해금!`, 'gold');
    } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
  }

  /* ────────────── ⚔️ 용사: 던전 클리커 ────────────── */
  const TICK_MS = 250;

  function monsterPool() {
    const monsters = state.config.monsters || [];
    const odds = state.user.odds || [];
    const pool = odds.map((o) => {
      const m = monsters.find((x) => x.name === o.name);
      return m ? { ...m, chance: o.chance } : null;
    }).filter(Boolean);
    return pool.length ? pool : monsters.slice(0, 1);
  }

  function pickMonster() {
    const pool = monsterPool();
    const total = pool.reduce((s, m) => s + (m.chance || 1), 0) || 1;
    let r = Math.random() * total;
    for (const m of pool) { r -= (m.chance || 1); if (r < 0) return m; }
    return pool[pool.length - 1];
  }

  function initClicker() {
    if (state.clicker && state.clicker.stunTimer) clearInterval(state.clicker.stunTimer);
    const w = state.config.warrior || {};
    const level = state.user.equipped_level || 0;
    // 서버가 계산한 최대 HP(검 등급 + 환생 HP 보너스)를 그대로 쓴다.
    const wmax = state.user.max_hp || (w.hp_base || 100) + level * (w.hp_per_level || 10);
    state.clicker = { monster: null, hp: 0, maxHp: 0, whp: wmax, wmax, kills: 0, hits: 0, stunned: false, stunTimer: null };
    spawnMonster();
  }

  /** 환생 강화로 공격력·최대 HP가 바뀌면 클리커 수치도 갱신한다. */
  function syncClickerStats() {
    const c = state.clicker;
    const u = state.user;
    if (!c || !u || u.job !== 'warrior') return;
    const wmax = u.max_hp || c.wmax;
    if (wmax !== c.wmax) {
      const ratio = c.wmax ? c.whp / c.wmax : 1;
      c.wmax = wmax;
      c.whp = Math.min(wmax, c.stunned ? c.whp : Math.round(wmax * ratio));
    }
    updateWarriorHp();
  }

  function spawnMonster() {
    if (!state.clicker || !state.user || state.user.job !== 'warrior') return;
    const m = pickMonster();
    if (!m) return;
    state.clicker.monster = m;
    state.clicker.maxHp = m.hp;
    state.clicker.hp = m.hp;
    renderClicker();
    renderStage(state.user);
  }

  function renderClicker() {
    const c = state.clicker;
    if (!c || !c.monster) return;
    const m = c.monster;
    // 서버가 계산한 공격력(검 등급 + 환생 공격력 보너스).
    const dmg = state.user.attack || 5 + (state.user.equipped_level || 0) * 3;
    const drops = state.config.hunt_drops || {};
    const w = state.config.warrior || {};
    const panel = $('#gamePanel');
    panel.innerHTML = `<div class="panel clicker">
      <div class="clicker-top"><span>⚔️ 던전 B1</span><span>공격력 ${dmg} · 처치 ${c.kills}</span></div>
      <div class="w-hp">
        <span class="w-label">❤️ 용사 HP</span>
        <div class="hpbar warrior"><i id="whpFill"></i></div>
        <span class="w-text" id="whpText"></span>
        <button class="mini-btn" type="button" id="healBtn">🧪 회복</button>
      </div>
      <div class="mon-wrap">
        <button class="monster-hit" type="button" id="monsterHit" aria-label="몬스터 공격">
          <div class="mon-body">${MONSTER_EMOJI[m.key] || '👹'}</div>
          <div class="mon-name">${esc(m.name)} <span class="risk ${esc(m.risk)}">${esc(m.risk)}</span></div>
          <div class="hpbar"><i id="hpFill" style="width:100%"></i></div>
          <div class="hp-text" id="hpText">${c.hp} / ${c.maxHp}</div>
        </button>
        <div class="stun-overlay hidden" id="stunOverlay">
          <b>😵 기절했다!</b>
          <small id="stunTimer">${Math.round((w.stun_ms || 5000) / 1000)}초 후 회복…</small>
          <button class="btn gold small" type="button" id="stunPotion">🧪 포션으로 즉시 회복</button>
        </div>
      </div>
      <div class="drop-badges">
        <span>💩 배설물 ${Math.round((drops.dung || 0) * 100)}%</span>
        <span>🦴 마수 뼈</span>
        <span>🐉 용의 비늘</span>
        <span>🧪 포션 1 소모</span>
      </div>
      <p class="muted small">몬스터를 연타해 HP를 0으로 만들면 포션 1개를 쓰고 사냥이 성사됩니다. ${w.counter_every || 3}타렸다 반격하니 HP를 보세요. 기절하면 몬스터가 천천히 회복됩니다.</p>
    </div>`;
    $('#monsterHit').onclick = (e) => attackMonster(e, dmg);
    $('#healBtn').onclick = () => drinkPotionNow();
    $('#stunPotion').onclick = () => drinkPotionNow();
    updateClickerHp();
    updateWarriorHp();
  }

  function updateClickerHp() {
    const c = state.clicker;
    if (!c) return;
    const hp = Math.max(0, Math.round(c.hp));
    const fill = $('#hpFill'); const text = $('#hpText');
    if (fill) fill.style.width = Math.max(0, (hp / c.maxHp) * 100) + '%';
    if (text) text.textContent = `${hp} / ${c.maxHp}`;
  }

  function updateWarriorHp() {
    const c = state.clicker;
    if (!c) return;
    const fill = $('#whpFill'); const text = $('#whpText');
    if (fill) fill.style.width = Math.max(0, (c.whp / c.wmax) * 100) + '%';
    if (text) text.textContent = `${Math.max(0, Math.round(c.whp))} / ${c.wmax}`;
    const heal = $('#healBtn');
    if (heal) heal.disabled = c.stunned || c.whp >= c.wmax || invQty('potion') < 1;
    const stunPotion = $('#stunPotion');
    if (stunPotion) stunPotion.disabled = invQty('potion') < 1;
  }

  function attackMonster(ev, dmg) {
    const c = state.clicker;
    const host = $('#monsterHit');
    if (!c || !c.monster || !host || host.disabled || c.stunned) return;
    if (state.busy) return;
    const s = state.user.supply;
    if (s && s.qty < 1) { toast(esc(s.hint), 'bad'); return; }
    c.hp = Math.max(0, c.hp - dmg);
    updateClickerHp();
    host.classList.remove('hit');
    void host.offsetWidth;
    host.classList.add('hit');
    const float = document.createElement('span');
    float.className = 'dmg-float';
    float.textContent = `-${dmg}`;
    host.appendChild(float);
    setTimeout(() => float.remove(), 700);
    if (c.hp <= 0) {
      host.disabled = true;
      c.kills += 1;
      runAction({});
      return;
    }
    // 3~4타렸다 몬스터가 반격한다.
    c.hits += 1;
    const every = (state.config.warrior || {}).counter_every || 3;
    if (c.hits % every === 0) counterAttack();
  }

  function counterAttack() {
    const c = state.clicker;
    if (!c || !c.monster) return;
    const dmg = c.monster.counter || 15;
    c.whp = Math.max(0, c.whp - dmg);
    updateWarriorHp();
    const wrap = $('.w-hp');
    if (wrap) {
      wrap.classList.remove('hurt');
      void wrap.offsetWidth;
      wrap.classList.add('hurt');
    }
    const bar = $('#whpFill');
    if (bar && bar.parentElement) {
      const float = document.createElement('span');
      float.className = 'dmg-float warrior';
      float.textContent = `-${dmg}`;
      bar.parentElement.appendChild(float);
      setTimeout(() => float.remove(), 700);
    }
    if (c.whp <= 0) startStun();
  }

  function startStun() {
    const c = state.clicker;
    if (!c) return;
    c.stunned = true;
    const overlay = $('#stunOverlay');
    if (overlay) overlay.classList.remove('hidden');
    const host = $('#monsterHit');
    if (host) host.disabled = true;
    const stunMs = (state.config.warrior || {}).stun_ms || 5000;
    const until = Date.now() + stunMs;
    const tick = () => {
      const left = Math.max(0, until - Date.now());
      const el = $('#stunTimer');
      if (el) el.textContent = left > 0 ? `${Math.ceil(left / 1000)}초 후 회복…` : '회복 중…';
      // 기절한 동안 몬스터도 천천히 피를 채운다(초당 8%).
      if (c.hp < c.maxHp) {
        c.hp = Math.min(c.maxHp, c.hp + c.maxHp * 0.08 * (TICK_MS / 1000));
        updateClickerHp();
      }
      if (left <= 0) {
        if (c.stunTimer) clearInterval(c.stunTimer);
        c.stunTimer = null;
        reviveWarrior(false);
      }
    };
    if (c.stunTimer) clearInterval(c.stunTimer);
    c.stunTimer = setInterval(tick, TICK_MS);
    tick();
    // 기절 중에는 포션으로만 즉시 회복할 수 있다.
    updateWarriorHp();
  }

  function reviveWarrior(viaPotion) {
    const c = state.clicker;
    if (!c) return;
    c.stunned = false;
    c.whp = c.wmax;
    if (c.stunTimer) { clearInterval(c.stunTimer); c.stunTimer = null; }
    const overlay = $('#stunOverlay');
    if (overlay) overlay.classList.add('hidden');
    const host = $('#monsterHit');
    if (host) host.disabled = false;
    updateWarriorHp();
    updateClickerHp();
    if (viaPotion) toast('🧪 포션을 마시고 벌떡 일어났습니다', 'gold');
  }

  async function drinkPotionNow() {
    if (state.busy || !state.user) return;
    if (state.user.job !== 'warrior') return;
    state.busy = true;
    try {
      const data = await api('/warrior/potion', { method: 'POST', body: {} });
      applyUser(data.user);
      reviveWarrior(true);
    } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
  }

  /* ────────────── 직업별 보조 패널 ────────────── */
  function renderJobPanel(u) {
    const el = $('#jobPanel');
    if (!el) return;
    if (u.job === 'blacksmith') renderSmithCraft(el);
    else if (u.job === 'farmer') renderBrew(el);
    else if (u.job === 'fisher') renderRareNet(el);
    else el.innerHTML = '';
  }

  function renderSmithCraft(el) {
    const craft = state.config.craft;
    const rows = Object.entries(craft.recipes).map(([tool, recipe]) => {
      const parts = Object.entries(recipe).map(([key, qty]) => {
        const have = invQty(key);
        const meta = state.config.items[key] || {};
        return `<span class="${have >= qty ? '' : 'short'}">${meta.icon || ''}${esc(meta.name || key)} ${have}/${qty}</span>`;
      }).join('');
      const can = Object.entries(recipe).every(([k, q]) => invQty(k) >= q) && state.user.coins >= craft.coins;
      return `<div class="craft-row">
        ${pixelSvg(TOOL_ICON[tool], 22)}
        <b>${esc(state.config.tools[tool].name)}</b>
        <span class="recipe">${parts}</span>
        <button class="mini-btn" type="button" data-craftbtn="${tool}" ${can ? '' : 'disabled'}>제작</button>
      </div>`;
    }).join('');
    el.innerHTML = `<div class="panel">
      <div class="panel-head"><h3>🔨 도구 제작소</h3><span class="muted small">${fmt(craft.coins)}🪙 + 세 직업 재료</span></div>
      ${rows}
      <p class="muted small">도구는 대장장이만 만들고 강화합니다. 재료는 의뢰·장터로 모으세요.</p>
      <button class="btn wide" type="button" id="gotoForge">강화 · 제작 화면으로</button>
    </div>`;
    $$('[data-craftbtn]', el).forEach((b) => { b.onclick = () => craftTool(b.dataset.craftbtn); });
    $('#gotoForge').onclick = () => switchTab('forge');
  }

  function renderBrew(el) {
    const r = state.config.potion;
    const parts = Object.entries(r.recipe).map(([k, q]) => {
      const have = invQty(k);
      const meta = state.config.items[k] || {};
      return `<span class="${have >= q ? '' : 'short'}">${meta.icon} ${esc(meta.name)} <b class="have">${have}</b>/${q}</span>`;
    }).join(' · ');
    const can = Object.entries(r.recipe).every(([k, q]) => invQty(k) >= q);
    el.innerHTML = `<div class="panel">
      <div class="panel-head"><h3>🧪 포션 양조대</h3><span class="muted small">농부 전용</span></div>
      <div class="brew-row">${parts}</div>
      <button class="btn gold wide" type="button" id="brewBtn" ${can ? '' : 'disabled'}>포션 ${r.yield}개 양조</button>
      <p class="muted small">포션은 용사의 사냥 1회에 1개 쓰입니다. 양조한 포션은 의뢰·장터로 팔 수 있습니다.</p>
    </div>`;
    $('#brewBtn').onclick = brewPotion;
  }

  function renderRareNet(el) {
    const rare = ['golden_carp', 'deep_tuna', 'treasure_box'];
    const odds = state.user.odds || [];
    const rows = rare.map((key) => {
      const o = odds.find((x) => x.key === key);
      const meta = state.config.items[key] || {};
      const pct = o ? o.chance : 0;
      return `<div class="rn-row"><span>${meta.icon}</span><span>${esc(meta.name)}</span>
        <span class="bar"><i style="width:${Math.min(100, pct)}%"></i></span><span class="muted small">${pct}%</span></div>`;
    }).join('');
    el.innerHTML = `<div class="panel">
      <div class="panel-head"><h3>🎣 어획 어망</h3><span class="muted small">희귀 어종</span></div>
      <div class="rare-net">${rows}</div>
      <p class="muted small">줄다리기 3/3 성공이면 더 깊은 바다를 친 것으로 쳐서 희귀 확률이 크게 오릅니다.</p>
    </div>`;
  }

  function renderOdds() {
    const odds = state.user.odds || [];
    $('#activityOdds').innerHTML = odds.length
      ? odds.map((o) => `<li>
          <span class="o-name">${esc(o.name)}</span>
          <span class="o-bar"><i style="width:${Math.min(100, o.chance)}%"></i></span>
          <span class="o-pct">${o.chance}%</span>
        </li>`).join('')
      : '<li class="muted">정보 없음</li>';
  }

  function renderFeed() {
    const wrap = $('#dropFeed');
    if (!state.feed.length) {
      wrap.innerHTML = '<p class="empty">아직 아무것도 없습니다. 한 번 돌려 보세요!</p>';
      return;
    }
    wrap.innerHTML = state.feed.slice(0, 8).map((f) => `
      <div class="drop ${f.rare ? 'rare' : ''} ${f.coins ? 'coins' : ''}">
        <span class="d-ico">${f.ico || ''}</span>
        <span class="d-name">${esc(f.name)}</span>
        ${f.qty ? `<span class="d-qty">×${f.qty}</span>` : ''}
        ${f.value ? `<span class="d-val">${f.value}</span>` : ''}
      </div>`).join('');
  }

  function renderInventory() {
    const inv = state.user.inventory || [];
    const wrap = $('#inventory');
    if (!inv.length) { wrap.innerHTML = '<p class="empty">가방이 비었습니다.</p>'; return; }
    wrap.innerHTML = inv.map((it) => `
      <div class="inv-row">
        <span class="i-ico">${itemIcon(it)}</span>
        <span class="i-name">${esc(it.name)}</span>
        <span class="i-qty">×${fmt(it.qty)}</span>
        ${it.key === 'charm'
          ? '<span class="i-val muted small">파괴 방지</span>'
          : `<button class="mini-btn" data-sell="${it.key}" data-qty="${it.qty}">${fmt(it.sell * it.qty)}🪙</button>`}
      </div>`).join('');
    $$('[data-sell]', wrap).forEach((btn) => { btn.onclick = () => sellItem(btn.dataset.sell, Number(btn.dataset.qty)); });
  }

  async function sellItem(key, qty) {
    if (state.busy) return;
    state.busy = true;
    try {
      const data = await api('/shop/sell', { method: 'POST', body: { item_key: key, qty } });
      applyUser(data.user);
      toast(`${qty}개 판매 · <b>+${fmt(data.sold.earned)}</b> 코인`, 'good');
    } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
  }

  function doAction() {
    if (!state.user || state.busy || state.fishing || Date.now() < state.cooldownUntil) return;
    if (state.user.job === 'fisher') { startFishing(); return; }
    if (state.user.job === 'farmer' || state.user.job === 'warrior') return;
    const payload = {};
    if (state.user.job === 'blacksmith') {
      payload.grade = gaugeGrade();
      lockGauge(); // 찍은 위치에서 즉시 멈춘다
    }
    runAction(payload);
  }

  async function runAction(payload = {}) {
    if (state.busy || !state.user) return;
    state.busy = true;
    const btn = $('#actionBtn');
    if (btn) btn.classList.add('busy');
    try {
      const data = await api('/action', { method: 'POST', body: payload });
      applyUser(data.user);
      presentAction(data);
      startCooldown(data.cooldown);
      if (data.job === 'warrior') spawnMonster();
    } catch (e) {
      if (e.payload && e.payload.code === 'cooldown') startCooldown(e.payload.remaining || 1);
      else toast(esc(e.message), 'bad');
      if (state.user && state.user.job === 'warrior') spawnMonster();
    } finally {
      state.busy = false;
      if (btn) btn.classList.remove('busy');
      updateCooldownUI();
      // 쿨타임이 없는 오류(네트워크·재료 부족)로 끝났다면 바로 다시 채굴할 수 있게 한다.
      syncGaugeLock();
    }
  }

  function presentAction(data) {
    const entries = data.returns
      .slice()
      .sort((a, b) => b.sell - a.sell)
      .map((r) => ({
        ico: iconFor(r.key),
        name: r.name,
        qty: r.qty,
        rare: ['golden_carp', 'deep_tuna', 'treasure_box', 'golden_apple', 'mandrake', 'mithril', 'dragon_scale'].includes(r.key),
        value: r.sell ? `${fmt(r.sell * r.qty)}🪙` : '',
      }));
    if (data.coins) entries.push({ name: data.monster ? `${data.monster} 처치!` : '코인', value: `+${fmt(data.coins)}`, coins: true });
    if (data.grade) {
      entries.unshift({
        name: data.grade === 'perfect' ? 'PERFECT! 광맥 대박' : data.grade === 'miss' ? 'MISS… 빗나갔다' : 'GOOD! 채굴 성공',
        value: '',
      });
    }
    if (data.hits != null && data.job === 'fisher') {
      entries.unshift({ name: `줄다리기 ${data.hits}/3`, value: data.missed ? '놓침' : '' });
    }
    if (!entries.length) entries.push({ name: '빈손…', value: '' });
    state.feed = entries.concat(state.feed).slice(0, 12);
    renderFeed();
    const flash = $('#gradeFlash');
    if (flash && data.grade) {
      flash.className = `grade-flash ${data.grade}`;
      flash.innerHTML = gradeFlashHtml(data.grade);
    }
    if (data.grade === 'perfect') toast('PERFECT! 미스릴까지 캤습니다', 'gold');
    if (data.grade === 'miss') toast('MISS… 철 1개만 건졌습니다', 'bad');
  }

  /* ══════════════════════════════════════════════ 쿨다운 */
  let cdTimer = null;
  function startCooldown(seconds) {
    state.cooldownUntil = Date.now() + Math.max(0, seconds) * 1000;
    updateCooldownUI();
  }

  function updateCooldownUI() {
    const btn = $('#actionBtn');
    if (!btn || !state.user) return;
    if (state.user.job === 'farmer' || state.user.job === 'warrior') return;
    const fill = $('#cdFill');
    if (state.fishing) {
      btn.disabled = true;
      $('#actionCd').textContent = '줄다리기 중…';
      if (fill) { fill.classList.remove('ready'); fill.style.width = '0%'; }
      return;
    }
    const supply = state.user.supply;
    if (supply && supply.qty < 1) {
      btn.disabled = true;
      $('#actionCd').textContent = `${supply.name} 부족`;
      if (fill) { fill.classList.remove('ready'); fill.style.width = '0%'; }
      return;
    }
    const total = (state.user && state.user.cooldown) || 2;
    const left = Math.max(0, state.cooldownUntil - Date.now()) / 1000;
    if (left <= 0.02) {
      btn.disabled = false;
      $('#actionCd').textContent = '';
      if (fill) { fill.classList.add('ready'); fill.style.width = '100%'; }
    } else {
      btn.disabled = true;
      $('#actionCd').textContent = left.toFixed(1) + 's';
      if (fill) { fill.classList.remove('ready'); fill.style.width = Math.min(100, (1 - left / total) * 100) + '%'; }
    }
  }

  function startCooldownTicker() {
    if (cdTimer) clearInterval(cdTimer);
    cdTimer = setInterval(() => { updateCooldownUI(); syncGaugeLock(); }, 100);
  }

  /* ══════════════════════════════════════════════ 강화 */
  const isSmith = (u) => !!u && u.job === 'blacksmith';

  function renderForge() {
    const u = state.user;
    if (!u) return;
    const smith = isSmith(u);
    $('#bonusNote').textContent = smith ? `성공률 +${u.bonus}%p 적용 중` : '대장장이 전용';
    renderForgeGate(u);
    const wrap = $('#toolList');
    if (!u.tools.length) {
      wrap.innerHTML = '<p class="empty">도구가 없습니다. 상점이나 장터에서 구해 보세요.</p>';
    } else {
      wrap.innerHTML = u.tools.map((t) => toolCard(t, u)).join('');
      if (smith) {
        $$('[data-enhance]', wrap).forEach((btn) => {
          btn.onclick = () => {
            const charmEl = wrap.querySelector(`input[data-charm="${btn.dataset.enhance}"]`);
            enhance(Number(btn.dataset.enhance), !!(charmEl && charmEl.checked));
          };
        });
        $$('.charm-toggle input', wrap).forEach((input) => {
          input.onchange = () => input.closest('.charm-toggle').classList.toggle('on', input.checked);
        });
        $$('[data-ask]', wrap).forEach((btn) => {
          btn.onclick = () => openQuestForm({ item_key: btn.dataset.ask, qty: Number(btn.dataset.askQty) || 1 });
        });
        $$('[data-gomarket]', wrap).forEach((btn) => {
          btn.onclick = () => jumpToMarket(btn.dataset.gomarket);
        });
      }
      $$('[data-asktool]', wrap).forEach((btn) => {
        btn.onclick = () => openQuestForm({
          kind: 'tool',
          tool_type: btn.dataset.asktool,
          min_level: Number(btn.dataset.asklevel) || 0,
        });
      });
    }

    const craftCard = $('#craftCard');
    if (smith) {
      craftCard.classList.remove('hidden');
      const craft = state.config.craft;
      $('#craftCost').textContent = `${fmt(craft.coins)} 코인 + 철·강화석 + 다른 세 직업의 재료`;
      $('#craftGrid').innerHTML = Object.entries(state.config.tools).map(([key, t]) => {
        const recipe = craft.recipes[key] || {};
        const ok = Object.entries(recipe).every(([k, qty]) => invQty(k) >= qty) && state.user.coins >= craft.coins;
        const missing = Object.entries(recipe).filter(([k, qty]) => invQty(k) < qty).length;
        return `<button class="craft-btn ${ok ? '' : 'short'}" data-craft="${key}" type="button">${pixelSvg(TOOL_ICON[key], 26)}${esc(t.name)}<small>${ok ? '제작 가능' : `재료 ${missing}종 부족`}</small></button>`;
      }).join('');
      $$('[data-craft]').forEach((btn) => { btn.onclick = () => craftTool(btn.dataset.craft); });
    } else {
      craftCard.classList.add('hidden');
    }
    renderCycle();
    renderOddsTable();
    renderRebirthCard();
  }

  /** 비대장장이 — 강화 실행 대신 의뢰·장터로 안내한다. */
  function renderForgeGate(u) {
    const gate = $('#forgeGate');
    if (!gate) return;
    if (isSmith(u)) { gate.classList.add('hidden'); gate.innerHTML = ''; return; }
    const job = state.config.jobs[u.job];
    const tool = myTool();
    const nextLevel = Math.min(10, (tool ? tool.level : 0) + 1);
    gate.classList.remove('hidden');
    gate.innerHTML = `
      <b class="gate-title">🔨 강화는 대장장이 전용입니다</b>
      <p class="muted small">모루를 다룰 수 있는 건 대장장이뿐입니다. ${esc(job.icon)} ${esc(job.name)}의 ${esc(job.tool_name)} +${nextLevel} 강화를 의뢰로 맡기거나, 장터에서 강화된 도구를 사세요.</p>
      <div class="gate-actions">
        <button class="btn gold small" id="gateQuestBtn" type="button">도구 강화 의뢰 올리기</button>
        <button class="btn small" id="gateMarketBtn" type="button">장터에서 강화 도구 사기</button>
      </div>`;
    $('#gateQuestBtn').onclick = () => openQuestForm({ kind: 'tool', tool_type: job.tool, min_level: nextLevel });
    $('#gateMarketBtn').onclick = () => jumpToMarket('tool');
  }

  /** 4직업 순환 관계 — 실제 규칙을 설정값에서 뽑아 만든다. */
  function renderCycle() {
    const box = $('#cycleBody');
    if (!box) return;
    const cfg = state.config;
    const jobs = cfg.jobs;
    const items = cfg.items;
    const supply = cfg.activity_supply || {};
    const how = { fisher: '낚시 1회에 1개', farmer: '밭 1칸에 1개(비료)', warrior: '사냥 1회에 1개' };
    const lines = Object.entries(supply).map(([consumer, key]) => {
      const item = items[key] || {};
      const producer = cfg.group_job[item.group];
      const p = jobs[producer] || {};
      const c = jobs[consumer] || {};
      return `<div class="cycle-line"><b>${p.icon || ''} ${esc(p.name || '')} → ${item.icon || ''} ${esc(item.name || '')} → ${c.icon || ''} ${esc(c.name || '')}</b><span>${how[consumer] || ''}</span></div>`;
    }).join('');
    box.innerHTML = `${lines}
      <div class="cycle-line"><b>🎣🌾⚔️ 재료 → 🔨 대장장이</b><span>도구 제작·강화는 대장장이 전용. 물고기·작물·전리품을 모아 네 가지 도구를 만듭니다.</span></div>
      <p class="muted small cycle-foot">미끼·배설물·포션은 세 직업 사이를 돌고, 그 재료가 대장장이의 도구로 모입니다. 강화는 모든 도구 +4강부터 다른 직업 재료가 듭니다.</p>`;
  }

  function ownedToolTypes() {
    const set = new Set(state.user.tools.filter((t) => !t.listed).map((t) => t.tool_type));
    set.add(state.config.jobs[state.user.job].tool);
    return [...set];
  }

  function oddsToolType() {
    const owned = ownedToolTypes();
    if (state.oddsTool && owned.includes(state.oddsTool)) return state.oddsTool;
    return state.config.jobs[state.user.job].tool;
  }

  /** 강화 1회에 필요한 재료 — 강화석 + (망치면) 다른 직업의 자원 */
  function enhanceReqs(t, u) {
    const invQty = (key) => {
      const row = u.inventory.find((i) => i.key === key);
      return row ? row.qty : 0;
    };
    return [
      { key: 'stone', name: '강화석', group: 'material', job: 'blacksmith', job_name: '대장장이', need: t.next.stones, have: invQty('stone') },
      ...(t.next.extra || []).map((m) => ({ ...m, need: m.qty, have: m.have != null ? m.have : invQty(m.key) })),
    ];
  }

  function matList(reqs, smith = true) {
    const rows = reqs.map((m) => {
      const short = m.have < m.need;
      const ico = m.key === 'stone' ? pixelSvg('gem', 16) : itemIcon({ key: m.key, icon: m.icon });
      return `<div class="mat${short ? ' short' : ''}">
        <span class="m-ico">${ico}</span>
        <span class="m-name">${esc(m.name)}${m.job_name ? `<small>${esc(m.job_name)}</small>` : ''}</span>
        <span class="m-qty"><b>${fmt(m.have)}</b> / ${m.need}</span>
      </div>`;
    }).join('');
    return `<div class="enh-mats"><div class="m-cap">${smith ? '보유 / 필요' : '필요 (대장장이가 청구)'}</div>${rows}</div>`;
  }

  function toolCard(t, u) {
    const smith = isSmith(u);
    let enh = '';
    if (t.next) {
      const d = t.next.dist;
      const charms = (u.inventory.find((i) => i.key === 'charm') || { qty: 0 }).qty;
      const reqs = enhanceReqs(t, u);
      const missing = reqs.filter((m) => m.have < m.need);
      const short = u.coins < t.next.coins ? '코인 부족' : missing.length ? `${missing[0].name} 부족` : '';
      const jobs = [...new Set(missing.map((m) => m.job_name).filter(Boolean))];
      const need = smith && missing.length
        ? `<div class="enh-short">
             <span>${missing.map((m) => `${esc(m.name)} ${m.need - m.have}개`).join(' · ')} 더 필요${jobs.length ? ` · ${jobs.map(esc).join('·')}에게` : ''}</span>
             <div class="short-actions">
               <button class="mini-btn" type="button" data-ask="${missing[0].key}" data-ask-qty="${missing[0].need - missing[0].have}">의뢰 올리기</button>
               <button class="mini-btn" type="button" data-gomarket="${missing[0].group || 'all'}">장터</button>
             </div>
           </div>`
        : '';
      const actions = smith
        ? `<div class="enh-actions">
            <label class="charm-toggle ${charms ? '' : 'off'}">
              <input type="checkbox" data-charm="${t.id}" ${charms ? '' : 'disabled'} />부적 ${charms}
            </label>
            <button class="forge-btn" data-enhance="${t.id}" type="button" ${short ? 'disabled' : ''}>
              ${short || '강화하기'}
            </button>
          </div>`
        : `<div class="enh-actions">
            <button class="mini-btn" type="button" data-asktool="${t.tool_type}" data-asklevel="${t.next.target}">강화 의뢰</button>
            <button class="forge-btn" type="button" disabled>대장장이 전용</button>
          </div>`;
      enh = `
        <div class="enh">
          <div class="enh-top">
            <span>다음 <b style="color:var(--gold)">+${t.next.target}</b></span>
            <span class="enh-cost${u.coins < t.next.coins ? ' short' : ''}"><span>${fmt(t.next.coins)}🪙</span></span>
          </div>
          ${matList(reqs, smith)}
          <div class="probs">
            ${probRow('success', '성공', d.success)}
            ${probRow('maintain', '유지', d.maintain)}
            ${probRow('down', '하락', d.down)}
            ${probRow('destroy', '파괴', d.destroy)}
          </div>
          ${need}
          ${actions}
        </div>`;
    } else {
      enh = '<div class="enh"><button class="forge-btn max" type="button" disabled>+10 · 최대 강화</button></div>';
    }
    return `
      <div class="tool-card ${t.equipped ? 'equipped' : ''}">
        <div class="tool-head">
          ${pixelSvg(TOOL_ICON[t.tool_type], 28)}
          <span class="t-name">${esc(t.name)} <em>+${t.level}</em></span>
          <span class="t-tag">${t.equipped ? '장착 중' : ''}</span>
        </div>
        <div class="lvl-bar">${pips(t.level)}</div>
        ${enh}
      </div>`;
  }

  function probRow(kind, label, pct) {
    return `<div class="prob ${kind}">
      <span class="p-l">${label}</span>
      <span class="p-b"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></span>
      <span class="p-v">${pct}%</span>
    </div>`;
  }

  function renderOddsTable() {
    const steps = state.config.enhance_steps;
    const toolType = oddsToolType();
    const sel = $('#oddsTool');
    const owned = ownedToolTypes();
    sel.innerHTML = owned.map((key) => {
      const t = state.config.tools[key];
      return `<option value="${key}">${t.icon} ${esc(t.name)}</option>`;
    }).join('');
    sel.value = toolType;
    sel.onchange = () => { state.oddsTool = sel.value; renderOddsTable(); };

    const rows = Object.keys(steps).map((lvl) => {
      const s = steps[lvl];
      // 강화는 대장장이만 하므로 실제 확률은 항상 대장장이 보너스(+10%p) 기준.
      const d = s.blacksmith;
      const mats = (s.extras && s.extras[toolType]) || (toolType === 'hammer' ? s.extra : null) || [];
      const extra = mats.length
        ? mats.map((m) => `<span title="${esc(m.name)}${m.job_name ? ' · ' + esc(m.job_name) : ''}">${m.icon}${m.qty}</span>`).join(' ')
        : '<span class="muted">—</span>';
      return `<tr>
        <td>+${lvl}</td><td>${fmt(s.coins)}</td><td>${s.stones}</td>
        <td class="c-s">${d.success}%</td><td class="c-m">${d.maintain}%</td>
        <td class="c-h">${d.down}%</td><td class="c-d">${d.destroy}%</td>
        <td class="c-x">${extra}</td>
      </tr>`;
    }).join('');
    const toolName = state.config.tools[toolType].name;
    $('#oddsTable').innerHTML = `<thead><tr><th>단계</th><th>코인</th><th>돌</th><th>성공</th><th>유지</th><th>하락</th><th>파괴</th><th>${esc(toolName)} 재료</th></tr></thead><tbody>${rows}</tbody>`;
  }

  async function craftTool(toolType) {
    if (state.busy) return;
    const c = state.config.craft;
    const name = state.config.tools[toolType].name;
    const recipe = Object.entries(c.recipes[toolType] || {})
      .map(([k, qty]) => `${(state.config.items[k] || {}).name || k} ${qty}`)
      .join(' · ');
    if (!confirm(`${name}을(를) 제작할까요?\n${recipe} · ${c.coins} 코인`)) return;
    state.busy = true;
    try {
      const data = await api('/craft', { method: 'POST', body: { tool_type: toolType } });
      applyUser(data.user);
      toast(`${esc(name)} 제작 완료! <b>+0</b>`, 'gold');
    } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
  }

  async function brewPotion() {
    if (state.busy) return;
    state.busy = true;
    try {
      const data = await api('/craft/potion', { method: 'POST', body: {} });
      applyUser(data.user);
      toast(`🧪 포션 ${data.brewed.made}개 양조 완료`, 'gold');
    } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
  }

  async function enhance(toolId, useCharm) {
    if (state.busy) return;
    state.busy = true;
    const fx = $('#enhanceFx');
    fx.classList.remove('hidden', 'shake');
    $('#fxTitle').className = 'fx-title';
    $('#fxTitle').textContent = '철컥…';
    $('#fxSub').textContent = '모루 위에서 망치가 내려온다';
    const hammer = $('#fxHammer');
    hammer.style.animation = 'none';
    void hammer.offsetWidth;
    hammer.style.animation = '';
    await sleep(430);
    try {
      const r = await api('/enhance', { method: 'POST', body: { tool_id: toolId, charm: useCharm } });
      applyUser(r.user);
      const label = { success: '강화 성공!', maintain: '유지…', down: '하락!', destroy: '파괴!' }[r.outcome];
      const title = $('#fxTitle');
      title.textContent = label;
      title.className = 'fx-title ' + (r.outcome === 'success' ? 'success' : r.outcome === 'destroy' ? 'fail' : r.outcome);
      if (r.outcome === 'success') {
        $('#fxSub').textContent = `+${r.from_level} → +${r.to_level}${r.bonus ? ` · 성공률 +${r.bonus}%p` : ''}`;
      } else if (r.outcome === 'maintain') {
        $('#fxSub').innerHTML = `+${r.from_level} 그대로${r.charm_used ? '<br/>부적이 파괴를 막았다!' : ''}<br/>-${r.cost.coins}🪙 -${r.cost.stones}💎`;
      } else if (r.outcome === 'down') {
        $('#fxSub').innerHTML = `+${r.from_level} → +${r.to_level}<br/>-${r.cost.coins}🪙 -${r.cost.stones}💎`;
      } else {
        fx.classList.add('shake');
        $('#fxSub').innerHTML = `+${r.from_level} → +0<br/>도구가 부서졌습니다…`;
      }
      await sleep(1250);
    } catch (e) {
      $('#fxTitle').textContent = '강화 실패';
      $('#fxTitle').className = 'fx-title fail';
      $('#fxSub').textContent = e.message;
      await sleep(950);
    } finally {
      fx.classList.add('hidden');
      state.busy = false;
    }
  }

  /* ══════════════════════════════════════════════ 거래소: 패널 전환 */
  function setMarketTab(tab) {
    state.marketTab = tab;
    $$('#marketSeg button').forEach((b) => b.classList.toggle('active', b.dataset.mtab === tab));
    ['quests', 'buy', 'shop'].forEach((k) => $('#market-' + k).classList.toggle('hidden', k !== tab));
    if (tab === 'quests') loadQuests();
    if (tab === 'buy') loadMarket();
    if (tab === 'shop') loadShop();
    refreshUser();
  }

  function setMarketSub(sub) {
    state.marketSub = sub;
    $$('#marketSub button').forEach((b) => b.classList.toggle('active', b.dataset.sub === sub));
    ['buy', 'sell', 'mine'].forEach((k) => $('#sub-' + k).classList.toggle('hidden', k !== sub));
    if (sub === 'sell') renderSellForm();
    if (sub === 'mine') renderMine();
    if (sub === 'buy') renderListings();
  }

  /** 강화 재료가 모자랄 때 장터 '사기'로 바로 보낸다. */
  function jumpToMarket(filter) {
    state.marketFilter = filter || 'all';
    state.marketTab = 'buy';
    state.marketSub = 'buy';
    state.tab = 'market';
    $$('.tabpanel').forEach((p) => p.classList.add('hidden'));
    $('#tab-market').classList.remove('hidden');
    $$('#tabbar button').forEach((b) => b.classList.toggle('active', b.dataset.tab === 'market'));
    $$('#marketSeg button').forEach((b) => b.classList.toggle('active', b.dataset.mtab === 'buy'));
    ['quests', 'buy', 'shop'].forEach((k) => $('#market-' + k).classList.toggle('hidden', k !== 'buy'));
    $$('#marketSub button').forEach((b) => b.classList.toggle('active', b.dataset.sub === 'buy'));
    ['buy', 'sell', 'mine'].forEach((k) => $('#sub-' + k).classList.toggle('hidden', k !== 'buy'));
    $$('#marketFilters button').forEach((b) => b.classList.toggle('active', b.dataset.filter === state.marketFilter));
    window.scrollTo({ top: 0, behavior: 'smooth' });
    loadMarket();
  }

  /* ══════════════════════════════════════════════ 의뢰 게시판 */
  async function loadQuests() {
    try {
      state.quests = await api('/quests');
      renderQuests();
    } catch (e) { toast(esc(e.message), 'bad'); }
  }

  function questBadgeText(q) {
    return q.badge.job ? `${q.badge.icon} ${q.badge.name}에게` : '📜 누구에게나';
  }

  function questStatusText(q) {
    if (q.status === 'open') return '모집 중';
    if (q.status === 'claimed') return `${q.claimed_by_name || '누군가'} 수락 중`;
    if (q.status === 'pending_approval') return '🔔 승인 대기';
    if (q.status === 'completed' || q.status === 'done') return '완료';
    return '취소됨';
  }

  function questProgress(q) {
    if (q.kind === 'item') return `가방에 ${q.have} / ${q.qty}개`;
    return q.min_level === 0 ? `도구 보유: ${q.have ? '+' + q.have : '없음'}` : `최고 +${q.have} / 필요 +${q.min_level}`;
  }

  function questCard(q) {
    const actions = [];
    if (q.mine) {
      if (q.status === 'pending_approval' && q.delivery) {
        actions.push(`<button class="q-btn ok" data-qapprove="${q.id}">✅ 승인</button>`);
        actions.push(`<button class="q-btn no" data-qreject="${q.id}">❌ 거절</button>`);
      } else if (q.status === 'open' || q.status === 'claimed') {
        actions.push(`<button class="q-btn sub" data-qcancel="${q.id}">취소·환불</button>`);
      }
    } else if (q.status === 'pending_approval') {
      if (q.my_delivery) actions.push('<span class="q-wait">승인 대기 중…</span>');
      else actions.push('<span class="q-wait">다른 유저 납품 검토 중</span>');
    } else if (q.status === 'open' || q.status === 'claimed') {
      if (q.claimed_by_me) actions.push(`<button class="q-btn sub" data-qrelease="${q.id}">수락 취소</button>`);
      else if (q.status === 'open') actions.push(`<button class="q-btn sub" data-qclaim="${q.id}">수락</button>`);
      const label = q.can_deliver ? '납품 신청' : q.status === 'claimed' && !q.claimed_by_me ? '수락 중' : '재료 부족';
      actions.push(`<button class="q-btn" data-qdeliver="${q.id}" ${q.can_deliver ? '' : 'disabled'}>${label}</button>`);
    }
    const statusCls = q.status === 'completed' ? 'done' : q.status === 'pending_approval' ? 'pending' : '';
    const deliveryBox = q.delivery
      ? `<div class="q-delivery">
           <span class="q-delivery-tag">납품</span> ${esc(q.delivery.worker)} · ${esc(q.delivery.name)}
         </div>`
      : '';
    return `
      <article class="quest ${q.status !== 'open' ? 'closed' : ''} ${q.status === 'claimed' ? 'claimed' : ''} ${q.status === 'pending_approval' ? 'pending' : ''}">
        <div class="q-icon">${q.kind === 'tool' ? pixelSvg(TOOL_ICON[q.tool_type], 26) : iconFor(q.item_key)}</div>
        <div class="q-main">
          <span class="q-badge ${q.badge.job ? '' : 'any'}">${esc(questBadgeText(q))}</span>
          <div class="q-title">${esc(q.name)}</div>
          ${q.note ? `<p class="q-note">“${esc(q.note)}”</p>` : ''}
          <div class="q-meta">${esc(q.requester)} · ${ago(q.created_at)} 전 · <span class="q-status ${statusCls}">${esc(questStatusText(q))}</span></div>
          <div class="q-progress">${esc(questProgress(q))}</div>
          ${deliveryBox}
        </div>
        <div class="q-side">
          <div class="q-reward">${fmt(q.reward)}${pixelSvg('coin', 14)}</div>
          ${actions.join('')}
        </div>
      </article>`;
  }

  function renderQuests() {
    const data = state.quests;
    const wrap = $('#questList');
    if (!data) { wrap.innerHTML = '<p class="empty">게시판을 불러오는 중…</p>'; return; }
    $('#questSummary').textContent = `${data.counts.open}건 모집 중 · 승인 대기 ${data.counts.pending}건`;
    let rows;
    if (state.questFilter === 'open') rows = data.quests.filter((q) => q.status === 'open' && !q.mine);
    else if (state.questFilter === 'mine') rows = data.posted;
    else if (state.questFilter === 'claimed') rows = data.claimed;
    else rows = data.quests;

    if (!rows.length) {
      wrap.innerHTML = `<p class="empty">${state.questFilter === 'mine' ? '아직 올린 의뢰가 없습니다.<br/>오른쪽 위 [+ 의뢰 올리기]로 첫 의뢰를 걸어 보세요.' : '표시할 의뢰가 없습니다.<br/>첫 의뢰를 올려 보세요!'}</p>`;
      return;
    }
    wrap.innerHTML = rows.map(questCard).join('');
    $$('[data-qclaim]', wrap).forEach((b) => { b.onclick = () => questAction('claim', Number(b.dataset.qclaim)); });
    $$('[data-qrelease]', wrap).forEach((b) => { b.onclick = () => questAction('release', Number(b.dataset.qrelease)); });
    $$('[data-qcancel]', wrap).forEach((b) => { b.onclick = () => cancelQuest(Number(b.dataset.qcancel)); });
    $$('[data-qdeliver]', wrap).forEach((b) => { b.onclick = () => deliverQuest(Number(b.dataset.qdeliver)); });
    $$('[data-qapprove]', wrap).forEach((b) => { b.onclick = () => approveQuest(Number(b.dataset.qapprove)); });
    $$('[data-qreject]', wrap).forEach((b) => { b.onclick = () => rejectQuest(Number(b.dataset.qreject)); });
  }

  async function questAction(path, questId) {
    if (state.busy) return;
    state.busy = true;
    try {
      const data = await api('/quests/' + path, { method: 'POST', body: { quest_id: questId } });
      if (data.user) state.user = data.user;
      state.quests = data;
      renderHeader();
      renderQuests();
      toast(path === 'claim' ? '의뢰를 수락했습니다. 납품하면 보상을 받습니다.' : '수락을 취소했습니다.', '');
    } catch (e) { toast(esc(e.message), 'bad'); await loadQuests(); } finally { state.busy = false; }
  }

  async function cancelQuest(questId) {
    if (!confirm('의뢰를 취소하고 예치한 보상 코인을 돌려받을까요?')) return;
    if (state.busy) return;
    state.busy = true;
    try {
      const data = await api('/quests/cancel', { method: 'POST', body: { quest_id: questId } });
      state.user = data.user;
      state.quests = data;
      renderHeader();
      renderQuests();
      toast(`의뢰 취소 · <b>+${fmt(data.refund)}</b> 코인 환불`, 'good');
    } catch (e) { toast(esc(e.message), 'bad'); await loadQuests(); } finally { state.busy = false; }
  }

  async function deliverQuest(questId) {
    const q = [...(state.quests?.quests || []), ...(state.quests?.claimed || []), ...(state.quests?.posted || [])].find((x) => x.id === questId);
    if (!q) return;
    const what = q.kind === 'tool' ? `${q.name} 도구` : `${q.name}`;
    if (!confirm(`${what}을(를) 납품 신청할까요?\n의뢰자가 승인해야 ${fmt(q.reward)} 코인을 받습니다.`)) return;
    if (state.busy) return;
    state.busy = true;
    try {
      const body = { quest_id: questId };
      if (q.kind === 'tool' && q.deliverable_tool_id) body.tool_id = q.deliverable_tool_id;
      const data = await api('/quests/deliver', { method: 'POST', body });
      state.user = data.user;
      state.quests = data;
      renderHeader();
      renderQuests();
      toast('납품 신청 완료 · 의뢰자 승인을 기다립니다.', 'good');
    } catch (e) { toast(esc(e.message), 'bad'); await loadQuests(); } finally { state.busy = false; }
  }

  async function approveQuest(questId) {
    if (state.busy) return;
    if (!confirm('납품을 승인할까요? 보류된 아이템을 받고 의뢰금을 지급합니다.')) return;
    state.busy = true;
    try {
      const data = await api('/quests/approve', { method: 'POST', body: { quest_id: questId } });
      state.user = data.user;
      state.quests = data;
      renderHeader();
      renderQuests();
      toast(`✅ 승인 완료 · <b>${fmt(data.reward)}</b> 코인을 지급하고 아이템을 받았습니다.`, 'gold');
    } catch (e) { toast(esc(e.message), 'bad'); await loadQuests(); } finally { state.busy = false; }
  }

  async function rejectQuest(questId) {
    if (state.busy) return;
    if (!confirm('납품을 거절할까요? 보류된 아이템은 신청자에게 돌아가고 의뢰는 다시 열립니다.')) return;
    state.busy = true;
    try {
      const data = await api('/quests/reject', { method: 'POST', body: { quest_id: questId } });
      state.user = data.user;
      state.quests = data;
      renderHeader();
      renderQuests();
      toast('❌ 거절했습니다. 아이템은 신청자에게 돌아갑니다.', '');
    } catch (e) { toast(esc(e.message), 'bad'); await loadQuests(); } finally { state.busy = false; }
  }

  /* ── 의뢰 올리기 폼 ── */
  function openQuestForm(preset) {
    const u = state.user;
    const opt = preset && preset.item_key ? preset : null;
    const toolOpt = preset && preset.kind === 'tool' && preset.tool_type ? preset : null;
    const owned = u.inventory.filter((i) => i.qty > 0 && i.key !== 'charm');
    const ownedKeys = new Set(owned.map((i) => i.key));
    const rest = Object.entries(state.config.items)
      .filter(([k]) => !ownedKeys.has(k) && k !== 'charm')
      .map(([k, m]) => ({ key: k, name: m.name, qty: 0 }));
    const itemOptions = [...owned.map((i) => ({ key: i.key, name: i.name, qty: i.qty })), ...rest];
    const tools = u.tools.filter((t) => !t.listed);
    const jobs = state.config.jobs;
    $('#modalBody').innerHTML = `
        <h3>📜 의뢰 올리기</h3>
        <p>보상 코인은 등록하는 순간 예치됩니다. 취소하면 전액 돌려받습니다.</p>
        <div class="field">
          <span>무엇을 의뢰할까요?</span>
          <div class="seg sub" id="qKind">
            <button class="active" data-qkind="item" type="button">아이템</button>
            <button data-qkind="tool" type="button">도구</button>
          </div>
        </div>

        <div id="qItemBox">
          <label class="field"><span>품목 <small>가방에 없어도 됩니다</small></span><select id="qItem">
            ${itemOptions.length ? itemOptions.map((i) => `<option value="${i.key}">${esc(i.name)} ×${i.qty}${i.qty ? '' : ' (가방에 없음)'}</option>`).join('') : '<option value="">아이템이 없습니다</option>'}
          </select></label>
          <label class="field"><span>필요 수량</span><input id="qQty" type="number" min="1" max="99" value="1" inputmode="numeric" /></label>
        </div>

        <div id="qToolBox" class="hidden">
          <div class="row">
            <label class="field"><span>도구</span><select id="qTool">
              ${Object.entries(state.config.tools).map(([k, t]) => `<option value="${k}">${esc(t.name)}</option>`).join('')}
            </select></label>
            <label class="field"><span>최소 강화</span><select id="qLevel">
              <option value="0">등급 무관</option>
              ${Array.from({ length: 10 }, (_, i) => `<option value="${i + 1}">+${i + 1} 이상</option>`).join('')}
            </select></label>
          </div>
        </div>

        <div class="row">
          <label class="field"><span>보상 코인 <small>직접 입력</small></span><input id="qReward" type="number" min="1" max="100000" placeholder="예: 120" inputmode="numeric" /></label>
          <label class="field"><span>추천 직업</span><select id="qJob">
            <option value="">누구나</option>
            ${Object.entries(jobs).map(([k, j]) => `<option value="${k}">${j.icon} ${esc(j.name)}</option>`).join('')}
          </select></label>
        </div>

        <div class="chips" id="qPresets">
          <button type="button" data-preset="50">50</button>
          <button type="button" data-preset="100">100</button>
          <button type="button" data-preset="200">200</button>
          <button type="button" data-preset="500">500</button>
        </div>
        <label class="field"><span>한마디 <small>선택 · 40자</small></span><input id="qNote" type="text" maxlength="40" placeholder="예: 면접용으로 급해요" /></label>

        <p class="muted small" id="qBalance">보유 ${fmt(u.coins)} 코인 · 등록 후 예치됩니다.</p>
        <div class="modal-actions">
          <button class="btn" id="qCancel" type="button">닫기</button>
          <button class="btn gold" id="qSubmit" type="button">의뢰 등록</button>
        </div>`;
    $('#modal').classList.remove('hidden');

    const kindButtons = $$('#qKind button');
    const syncKind = () => {
      const kind = state.questKind || 'item';
      kindButtons.forEach((b) => b.classList.toggle('active', b.dataset.qkind === kind));
      $('#qItemBox').classList.toggle('hidden', kind !== 'item');
      $('#qToolBox').classList.toggle('hidden', kind !== 'tool');
    };
    state.questKind = toolOpt ? 'tool' : 'item';
    kindButtons.forEach((b) => {
      b.onclick = () => { state.questKind = b.dataset.qkind; syncKind(); suggestQuestJob(); };
    });
    syncKind();

    const suggestQuestJob = () => {
      const kind = state.questKind;
      let job = '';
      if (kind === 'tool') {
        const tool = $('#qTool').value;
        job = (state.config.tools[tool] || {}).job || '';
      } else {
        const key = $('#qItem').value;
        const group = (state.config.items[key] || {}).group;
        job = (state.config.group_job || { fish: 'fisher', crop: 'farmer', material: 'blacksmith', monster: 'warrior' })[group] || '';
      }
      $('#qJob').value = job;
      const meta = state.config.items[kind === 'item' ? $('#qItem').value : ''];
      if (kind === 'item' && meta && $('#qReward').value === '') {
        $('#qReward').placeholder = `시세 ${fmt((meta.sell || 10) * Math.max(1, Number($('#qQty').value) || 1) * 2)}`;
      }
    };
    ['#qItem', '#qTool', '#qLevel', '#qQty'].forEach((sel) => {
      const el = $(sel);
      if (el) el.onchange = suggestQuestJob;
    });
    if (opt) {
      const sel = $('#qItem');
      if (sel) sel.value = opt.item_key;
      if (opt.qty) $('#qQty').value = Math.min(99, Math.max(1, Number(opt.qty) || 1));
    }
    if (toolOpt) {
      $('#qTool').value = toolOpt.tool_type;
      $('#qLevel').value = String(Math.min(10, Math.max(0, Number(toolOpt.min_level) || 0)));
    }
    suggestQuestJob();

    $$('#qPresets button').forEach((b) => {
      b.onclick = () => {
        $('#qReward').value = b.dataset.preset;
        $$('#qPresets button').forEach((x) => x.classList.toggle('active', x === b));
      };
    });
    $('#qCancel').onclick = closeModal;
    $('#qSubmit').onclick = async () => {
      const kind = state.questKind;
      const reward = Number($('#qReward').value);
      if (!reward) return toast('보상 코인을 입력해 주세요.', 'bad');
      const body = { kind, reward, target_job: $('#qJob').value || null, note: $('#qNote').value.trim() };
      if (kind === 'item') {
        body.item_key = $('#qItem').value;
        body.qty = Number($('#qQty').value) || 1;
        if (!body.item_key) return toast('품목을 선택해 주세요.', 'bad');
      } else {
        body.tool_type = $('#qTool').value;
        body.min_level = Number($('#qLevel').value) || 0;
      }
      if (state.busy) return;
      state.busy = true;
      try {
        const data = await api('/quests', { method: 'POST', body });
        state.user = data.user;
        closeModal();
        renderHeader();
        await loadQuests();
        toast(`의뢰 등록 완료 · <b>${fmt(reward)}</b> 코인 예치`, 'gold');
      } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
    };
  }

  /* ══════════════════════════════════════════════ 유저 장터 */
  async function loadMarket() {
    try {
      state.market = await api('/market');
      renderMarket();
    } catch (e) { toast(esc(e.message), 'bad'); }
  }

  function renderMarket() {
    if (state.marketSub === 'buy') renderListings();
    if (state.marketSub === 'mine') renderMine();
    if (state.marketSub === 'sell') renderSellForm();
  }

  function priceHint(key, level) {
    if (!state.market || !state.market.prices) return null;
    const entry = state.market.prices[key];
    if (!entry) return null;
    if (level !== undefined && entry.variants) {
      const v = entry.variants[`${key}:${level}`];
      if (v) return v.avg_price;
    }
    return entry.avg_price;
  }

  function renderListings() {
    const wrap = $('#listingList');
    const data = state.market;
    if (!data) { wrap.innerHTML = '<p class="empty">불러오는 중…</p>'; return; }
    const items = state.config.items;
    const rows = data.listings.filter((l) => {
      if (state.marketFilter === 'all') return true;
      if (state.marketFilter === 'tool') return l.kind === 'tool';
      if (l.kind !== 'item') return false;
      return (items[l.item_key] || {}).group === state.marketFilter;
    });
    if (!rows.length) {
      wrap.innerHTML = '<p class="empty">매물이 없습니다.<br/>팔기 탭에서 첫 매물을 올려 보세요.</p>';
    } else {
      wrap.innerHTML = rows.map((l) => {
        const unit = l.kind === 'item' ? Math.round(l.price / l.qty) : l.price;
        const avg = priceHint(l.kind === 'tool' ? `tool:${l.tool_type}` : l.item_key, l.kind === 'tool' ? l.level : undefined);
        let cmp = '';
        if (avg) {
          const diff = ((unit - avg) / avg) * 100;
          if (Math.abs(diff) >= 1) cmp = `<span class="${diff > 0 ? 'badge-up' : 'badge-down'}">${diff > 0 ? '▲' : '▼'}${Math.abs(diff).toFixed(0)}%</span>`;
        }
        return `<div class="listing ${l.mine ? 'mine' : ''}">
          <span class="l-ico">${l.kind === 'tool' ? pixelSvg(TOOL_ICON[l.tool_type], 24) : iconFor(l.item_key)}</span>
          <div class="l-main">
            <div class="l-name">${esc(l.name)} ${l.qty > 1 ? `<span class="muted small">×${l.qty}</span>` : ''} ${cmp}</div>
            <div class="l-sub">${esc(l.seller)}${l.mine ? ' (나)' : ''} · ${l.kind === 'item' ? '개당 ' + fmt(unit) : '도구'}</div>
          </div>
          <div class="l-price">${fmt(l.price)}<small>${avg ? `시세 ${fmt(avg)}` : ''}</small></div>
          ${l.mine
            ? `<button class="mini-btn danger" data-unlist="${l.id}">취소</button>`
            : `<button class="mini-btn" data-buy="${l.id}" data-price="${l.price}" data-name="${esc(l.name)}">사기</button>`}
        </div>`;
      }).join('');
    }
    $$('[data-buy]', wrap).forEach((b) => { b.onclick = () => buyListing(Number(b.dataset.buy), Number(b.dataset.price), b.dataset.name); });
    $$('[data-unlist]', wrap).forEach((b) => { b.onclick = () => cancelListing(Number(b.dataset.unlist)); });
    renderTrades(data);
  }

  function renderTrades(data) {
    const wrap = $('#tradeFeed');
    if (!data.trades.length) { wrap.innerHTML = '<p class="empty">아직 거래 기록이 없습니다.</p>'; return; }
    wrap.innerHTML = data.trades.map((t) => {
      const unit = t.kind === 'item' ? Math.round(t.price / t.qty) : t.price;
      return `<div class="trade">
        <span>${t.icon}</span><span>${esc(t.name)}${t.qty > 1 ? ` ×${t.qty}` : ''}</span>
        <span class="t-p">${fmt(unit)}🪙</span><span class="t-ago">${ago(t.ts)}</span>
      </div>`;
    }).join('');
  }

  function ago(ts) {
    const d = Math.max(0, (Date.now() - Number(ts || 0)) / 1000);
    if (d < 60) return '방금';
    if (d < 3600) return Math.floor(d / 60) + '분';
    if (d < 86400) return Math.floor(d / 3600) + '시간';
    return Math.floor(d / 86400) + '일';
  }

  function renderMine() {
    const wrap = $('#myListings');
    const data = state.market;
    if (!data) { wrap.innerHTML = '<p class="empty">불러오는 중…</p>'; return; }
    if (!data.mine.length) {
      wrap.innerHTML = '<p class="empty">등록한 매물이 없습니다.<br/>팔기에서 내놓을 수 있습니다.</p>';
      return;
    }
    wrap.innerHTML = data.mine.map((l) => `
      <div class="listing">
        <span class="l-ico">${l.kind === 'tool' ? pixelSvg(TOOL_ICON[l.tool_type], 24) : iconFor(l.item_key)}</span>
        <div class="l-main"><div class="l-name">${esc(l.name)} ${l.qty > 1 ? `×${l.qty}` : ''}</div>
          <div class="l-sub">${ago(l.created_at)} 전 등록</div></div>
        <div class="l-price">${fmt(l.price)}<small>코인</small></div>
        <button class="mini-btn danger" data-unlist="${l.id}">취소</button>
      </div>`).join('');
    $$('[data-unlist]', wrap).forEach((b) => { b.onclick = () => cancelListing(Number(b.dataset.unlist)); });
  }

  function renderSellForm() {
    const u = state.user;
    if (state.market) $('#listQuota').textContent = `${state.market.mine.length} / ${state.market.max_listings} 등록`;
    const sel = $('#sellItem');
    const options = state.sellKind === 'item'
      ? u.inventory.filter((i) => i.qty > 0 && i.key !== 'charm').map((i) => ({ value: i.key, label: `${i.name} ×${i.qty}`, qty: i.qty, avg: priceHint(i.key) }))
      : u.tools.filter((t) => !t.listed).map((t) => ({ value: String(t.id), label: `${t.name} +${t.level}`, qty: 1, avg: priceHint(`tool:${t.tool_type}`, t.level) }));
    sel.innerHTML = options.length
      ? options.map((o) => `<option value="${o.value}" data-qty="${o.qty}" data-avg="${o.avg || ''}">${esc(o.label)}</option>`).join('')
      : '<option value="">내놓을 품목이 없습니다</option>';
    updateSellHint();
  }

  function updateSellHint() {
    const sel = $('#sellItem');
    const opt = sel.selectedOptions[0];
    const hint = $('#sellPriceHint');
    const qtyInput = $('#sellQty');
    if (!opt || !opt.value) { hint.textContent = ''; return; }
    const avg = Number(opt.dataset.avg || 0);
    const qty = state.sellKind === 'item' ? Math.max(1, Number(qtyInput.value) || 1) : 1;
    if (state.sellKind === 'item') qtyInput.max = opt.dataset.qty || 1;
    else qtyInput.value = 1;
    hint.textContent = avg ? `시세 ${fmt(avg * qty)}` : '시세 없음';
    const priceEl = $('#sellPrice');
    if (!priceEl.value && avg) priceEl.placeholder = fmt(avg * qty);
  }

  async function listItem() {
    const sel = $('#sellItem');
    const price = Number($('#sellPrice').value);
    const qty = state.sellKind === 'item' ? Number($('#sellQty').value) : 1;
    if (!sel.value) return toast('내놓을 품목을 선택해 주세요.', 'bad');
    if (!price || price < 1) return toast('가격을 입력해 주세요.', 'bad');
    if (state.busy) return;
    state.busy = true;
    try {
      const body = { kind: state.sellKind, price, qty };
      if (state.sellKind === 'item') body.item_key = sel.value;
      else body.tool_id = Number(sel.value);
      const data = await api('/market/list', { method: 'POST', body });
      applyUser(data.user);
      $('#sellPrice').value = '';
      toast(`${esc(data.listing.name)} 등록 완료 · ${fmt(price)} 코인`, 'gold');
      await loadMarket();
      renderSellForm();
    } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
  }

  async function buyListing(id, price, name) {
    if (state.busy) return;
    if (!confirm(`"${name}" 을(를) ${fmt(price)} 코인에 살까요?`)) return;
    state.busy = true;
    try {
      const data = await api('/market/buy', { method: 'POST', body: { listing_id: id } });
      applyUser(data.user);
      toast(`구매 완료 · ${esc(data.name)} (-${fmt(data.paid)})`, 'good');
      await loadMarket();
    } catch (e) { toast(esc(e.message), 'bad'); await loadMarket(); } finally { state.busy = false; }
  }

  async function cancelListing(id) {
    if (state.busy) return;
    state.busy = true;
    try {
      const data = await api('/market/cancel', { method: 'POST', body: { listing_id: id } });
      applyUser(data.user);
      toast('매물을 거둬들였습니다.', '');
      await loadMarket();
    } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
  }

  /* ══════════════════════════════════════════════ NPC 상점 */
  async function loadShop() {
    if (state.shop) { renderShop(); return; }
    try {
      state.shop = await api('/shop');
      renderShop();
    } catch (e) { toast(esc(e.message), 'bad'); }
  }

  function renderShop() {
    if (!state.shop) return;
    const isSmith = state.user.job === 'blacksmith';
    const rows = [];
    state.shop.tools.forEach((t) => {
      rows.push(`<div class="shop-row">
        <span class="s-ico">${pixelSvg(TOOL_ICON[t.tool_type], 24)}</span>
        <div class="s-main"><div class="s-name">${esc(t.name)} <span class="muted small">+0</span></div><div class="s-desc">기본 도구</div></div>
        <span class="s-price">${fmt(t.price)}🪙</span>
        ${isSmith ? `<button class="mini-btn" data-shop="tool_${t.tool_type}">사기</button>` : '<span class="s-lock">대장장이 전용</span>'}
      </div>`);
    });
    state.shop.items.forEach((i) => {
      if (!i.buy) return;
      rows.push(`<div class="shop-row">
        <span class="s-ico">${iconFor(i.key) || i.icon}</span>
        <div class="s-main"><div class="s-name">${esc(i.name)} <span class="muted small">판매 ${fmt(i.sell)}</span></div>
        <div class="s-desc">${esc(i.desc || '')}</div></div>
        <span class="s-price">${fmt(i.buy)}🪙</span>
        ${isSmith ? `<button class="mini-btn" data-shop="${i.key}">사기</button>` : '<span class="s-lock">대장장이 전용</span>'}
      </div>`);
    });
    const gate = isSmith
      ? ''
      : `<div class="shop-gate">
           <b>🔨 대장장이 전용 상점</b>
           <p>구매는 대장장이만 할 수 있습니다. 필요한 재료는 의뢰 게시판에서 대장장이에게 부탁하거나 장터에서 구해 보세요.</p>
           <div class="short-actions">
             <button class="mini-btn" type="button" data-gate="quests">의뢰 게시판</button>
             <button class="mini-btn" type="button" data-gate="buy">장터</button>
           </div>
         </div>`;
    $('#shopItems').innerHTML = gate + rows.join('');
    if (isSmith) $$('[data-shop]').forEach((b) => { b.onclick = () => shopBuy(b.dataset.shop); });
    $$('[data-gate]').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.gate === 'quests') { setMarketTab('quests'); return; }
        jumpToMarket('all');
      };
    });
  }

  async function shopBuy(sku) {
    if (state.busy) return;
    state.busy = true;
    try {
      const data = await api('/shop/buy', { method: 'POST', body: { sku, qty: 1 } });
      applyUser(data.user);
      toast(`구매 완료 · -${fmt(data.bought.paid)} 코인`, 'good');
      if (state.marketSub === 'sell') renderSellForm();
    } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
  }

  /* ══════════════════════════════════════════════ 랭킹 */
  async function loadRankings() {
    try {
      state.rankings = await api('/rankings');
      renderRankings();
    } catch (e) { toast(esc(e.message), 'bad'); }
  }

  function renderRankings() {
    const data = state.rankings;
    if (!data) return;
    $$('#rankSeg button').forEach((b) => b.classList.toggle('active', b.dataset.rtab === state.rankTab));
    const rows = data[state.rankTab] || [];
    const me = state.user.nickname;
    $('#rankList').innerHTML = rows.length ? rows.map((r) => `
      <li class="${r.rank <= 3 ? 'top' + r.rank : ''} ${r.nickname === me ? 'me' : ''}">
        <span class="r-no">${r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</span>
        <span class="r-name">${r.is_bot ? '🤖 ' : ''}${esc(r.nickname)} <small>${r.job_icon} ${esc(r.job_name)}${state.rankTab === 'enhance' ? ` · 도구 ${r.tools}개` : ''}</small></span>
        <span class="r-val">${fmt(r.value)}${state.rankTab === 'coins' ? '🪙' : '강'}</span>
      </li>`).join('') : '<p class="empty">아직 기록이 없습니다.</p>';
    $('#onlineNote').textContent = `${data.online}명 · 2분 기준`;
    $('#onlineList').innerHTML = data.online_users.length
      ? data.online_users.map((o) => `<span class="online-chip"><i></i>${o.is_bot ? '🤖 ' : ''}${o.job_icon} ${esc(o.nickname)}</span>`).join('')
      : '<p class="empty">지금은 아무도 없습니다.</p>';
  }

  /* ══════════════════════════════════════════════ 메뉴 */
  function openMenu() {
    const u = state.user;
    const job = state.config.jobs[u.job];
    const others = Object.entries(state.config.jobs).filter(([k]) => k !== u.job);
    const room = state.room;
    const rb = u.rebirth || { coins: 0, level: 0, buffs: [] };
    $('#modalBody').innerHTML = `
        <h3>${esc(u.nickname)}</h3>
        <p>${job.icon} ${esc(job.name)} · 보유 ${fmt(u.coins)} 코인 · 도구 ${u.tools.length}개</p>
        <p class="small">🪙 환생 코인 <b>${fmt(rb.coins)}</b> · ${esc(job.name)} 환생 Lv ${rb.level}</p>
        ${room ? `<p class="small muted">방 ${esc(room.code)} · R${room.round} · ${room.status === 'playing' ? '진행 중' : room.status}</p>` : ''}
        <div class="divider"></div>
        <h3 style="font-size:14px">전직 <span class="muted small">${fmt(state.config.job_change_cost)} 코인</span></h3>
        <p class="small">${room ? '방에서는 직업이 회차에 고정됩니다. 직업 변경은 환생 준비 화면에서 합니다.' : '직업을 바꿔도 도구와 아이템은 그대로 남습니다.'}</p>
        <div class="job-change">
          ${others.map(([key, j]) => `
            <button class="job-card" data-jobchange="${key}" type="button" ${room ? 'disabled' : ''}>
              ${pixelSvg(TOOL_ICON[j.tool], 26)}
              <b>${j.icon} ${esc(j.name)}</b><small>${esc(j.tagline)}</small>
            </button>`).join('')}
        </div>
        <div class="modal-actions">
          <button class="btn" id="logoutBtn" type="button">로그아웃</button>
          <button class="btn gold" id="closeModal" type="button">닫기</button>
        </div>`;
    $('#modal').classList.remove('hidden');
    $('#closeModal').onclick = closeModal;
    $('#logoutBtn').onclick = async () => {
      try { await api('/logout', { method: 'POST' }); } catch (_e) { /* noop */ }
      logoutLocal();
      closeModal();
      showAuth();
    };
    $$('[data-jobchange]').forEach((b) => { b.onclick = () => changeJob(b.dataset.jobchange); });
  }

  async function changeJob(jobKey) {
    const job = state.config.jobs[jobKey];
    if (!confirm(`${job.name}(으)로 전직할까요? ${fmt(state.config.job_change_cost)} 코인이 소모됩니다.`)) return;
    try {
      const data = await api('/job', { method: 'POST', body: { job: jobKey } });
      applyUser(data.user);
      closeModal();
      toast(`${job.icon} ${esc(job.name)}(으)로 전직했습니다.`, 'gold');
    } catch (e) { toast(esc(e.message), 'bad'); }
  }

  function closeModal() { $('#modal').classList.add('hidden'); }

  /* ══════════════════════════════════════════════ 4인 방 · 환생 */
  const JOB_ORDER = ['blacksmith', 'fisher', 'farmer', 'warrior'];
  const jobIcon = (job) => (state.config.jobs[job] ? state.config.jobs[job].icon : '❔');
  const jobName = (job) => (state.config.jobs[job] ? state.config.jobs[job].name : job);
  const jobTool = (job) => (state.config.jobs[job] ? state.config.jobs[job].tool : 'hammer');

  function showLobbyError(msg) {
    const el = $('#lobbyError');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function showLobby() {
    hideScreens();
    state.screen = 'lobby';
    state.room = null;
    $('#screen-lobby').classList.remove('hidden');
    const u = state.user;
    if (!u) return;
    $('#lobbyNick').textContent = `${u.nickname} 님`;
    $('#lobbyJob').textContent = `${jobIcon(u.job)} ${jobName(u.job)}`;
    $('#lobbyError').classList.add('hidden');
    $('#joinJobBox').classList.add('hidden');
    state.joinJob = null;
    $('#joinCode').value = '';
  }

  function renderJoinJobs(available) {
    const box = $('#joinJobBox');
    const wrap = $('#joinJobs');
    if (!available || !available.length) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    wrap.innerHTML = available.map((j) => `
      <button class="job-card ${state.joinJob === j ? 'selected' : ''}" data-joinjob="${j}" type="button">
        ${pixelSvg(TOOL_ICON[jobTool(j)], 24)}
        <b>${jobIcon(j)} ${esc(jobName(j))}</b>
      </button>`).join('');
    $$('[data-joinjob]', wrap).forEach((b) => {
      b.onclick = () => { state.joinJob = b.dataset.joinjob; renderJoinJobs(available); };
    });
  }

  async function createRoomNow() {
    if (state.busy) return;
    state.busy = true;
    try {
      const data = await api('/rooms', { method: 'POST', body: {} });
      state.user = data.user;
      state.room = data.room;
      setTheme(state.user.job);
      toast(`방 <b>${esc(data.room.code)}</b> 을(를) 만들었습니다.`, 'gold');
      showRoom();
    } catch (e) { showLobbyError(e.message); } finally { state.busy = false; }
  }

  async function joinRoomByCode() {
    const code = $('#joinCode').value.trim().toUpperCase();
    if (code.length !== 6) return showLobbyError('방 코드는 영문·숫자 6자리입니다.');
    if (state.busy) return;
    state.busy = true;
    $('#lobbyError').classList.add('hidden');
    try {
      const body = { code };
      if (state.joinJob) body.job = state.joinJob;
      const data = await api('/rooms/join', { method: 'POST', body });
      state.user = data.user;
      state.room = data.room;
      setTheme(state.user.job);
      showRoom();
    } catch (e) {
      const p = e.payload || {};
      if (p.code === 'job_taken' && Array.isArray(p.available)) renderJoinJobs(p.available);
      showLobbyError(e.message);
    } finally { state.busy = false; }
  }

  /* ────────────── 대기실 ────────────── */
  function showRoom() {
    hideScreens();
    state.screen = 'room';
    $('#screen-room').classList.remove('hidden');
    renderRoomScreen();
    window.scrollTo({ top: 0 });
  }

  function renderRoomScreen() {
    const room = state.room;
    const u = state.user;
    if (!room) return showLobby();
    if (!u) return;
    $('#roomHudIcon').innerHTML = pixelSvg(TOOL_ICON[jobTool(u.job)], 26);
    $('#roomHudNick').textContent = u.nickname;
    $('#roomHudJob').textContent = `${jobIcon(u.job)} ${jobName(u.job)} · 4인 방`;
    $('#roomCoinValue').textContent = fmt(u.coins);
    $('#roomCode').textContent = room.code;

    const slots = [];
    for (let i = 0; i < room.size; i += 1) {
      const m = room.members[i];
      if (!m) {
        slots.push(`<div class="room-slot empty-slot">
          <div class="slot-top"><span>${i + 1}번 자리</span></div>
          <div class="slot-job">➕</div><div class="slot-nick">빈 자리</div>
          <div class="muted small">코드를 기다리는 중</div></div>`);
        continue;
      }
      slots.push(`<div class="room-slot filled ${m.me ? 'me' : ''} ${m.is_bot ? 'bot' : ''}">
        <div class="slot-top"><span>${i + 1}번 자리</span><span class="slot-tags">${m.user_id === room.host_id ? '<span class="slot-host">방장</span>' : ''}${m.is_bot ? '<span class="slot-bot">🤖 봇</span>' : ''}</span></div>
        <div class="slot-job">${m.job_icon}</div>
        <div class="slot-nick">${esc(m.nickname)}${m.me ? ' (나)' : ''}</div>
        <div class="muted small">${esc(m.job_name)}</div></div>`);
    }
    $('#roomSlots').innerHTML = slots.join('');

    const pickable = room.pickable_jobs || [];
    $('#roomJobs').innerHTML = JOB_ORDER.map((j) => {
      const mine = u.job === j;
      const ok = mine || pickable.includes(j);
      return `<button class="job-card ${mine ? 'selected' : ''}" data-roomjob="${j}" type="button" ${ok ? '' : 'disabled'}>
        ${pixelSvg(TOOL_ICON[jobTool(j)], 24)}
        <b>${jobIcon(j)} ${esc(jobName(j))}</b>
      </button>`;
    }).join('');
    $$('[data-roomjob]').forEach((b) => { b.onclick = () => changeRoomJobNow(b.dataset.roomjob); });

    const hint = !room.full
      ? `${room.count}/4명 모임 · 빈 직업: ${room.free_jobs.map(jobName).join(', ') || '없음'}`
      : room.jobs_ready
        ? (room.is_host ? '4명 준비 완료! 게임을 시작하세요.' : '4명 준비 완료 · 방장이 시작하기를 기다리는 중…')
        : '직업이 겹칩니다. 4직업을 하나씩 맞춰 주세요.';
    $('#roomHint').textContent = hint;
    $('#startBtn').disabled = !room.can_start;
    $('#startBtn').classList.toggle('hidden', !room.is_host);
    const fillBtn = $('#fillBotsBtn');
    const openSlots = room.size - room.count;
    const canFill = Boolean(room.is_host && room.status === 'waiting' && openSlots > 0);
    fillBtn.classList.toggle('hidden', !canFill);
    fillBtn.disabled = !canFill;
    if (canFill) fillBtn.textContent = `🤖 봇 채우기 (${openSlots}자리)`;
  }

  async function fillBotsNow() {
    if (state.busy || !state.room) return;
    state.busy = true;
    try {
      const data = await api('/rooms/fill-bots', { method: 'POST', body: {} });
      state.room = data.room;
      renderRoomScreen();
      if (data.filled) toast(`🤖 봇 <b>${data.filled}명</b>이 들어왔습니다.`, 'gold');
      else toast('빈 자리가 없습니다.', '');
    } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
  }

  async function changeRoomJobNow(job) {
    if (state.busy || !state.room) return;
    if (state.user.job === job) return;
    state.busy = true;
    try {
      const data = await api('/rooms/job', { method: 'POST', body: { job } });
      state.user = data.user;
      state.room = data.room;
      setTheme(state.user.job);
      renderRoomScreen();
    } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
  }

  async function startRoomNow() {
    if (state.busy || !state.room || !state.room.can_start) return;
    state.busy = true;
    try {
      const data = await api('/rooms/start', { method: 'POST', body: {} });
      state.room = data.room;
      toast(`ROUND 1 시작! 4명이 각자 자기 자리에서 활동합니다.`, 'gold');
      await refreshUser();
      showGameScreen();
    } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
  }

  async function leaveRoomNow() {
    if (state.busy) return;
    if (!confirm('방을 나갈까요? 대기 중일 때만 나갈 수 있습니다.')) return;
    state.busy = true;
    try {
      const data = await api('/rooms/leave', { method: 'POST', body: {} });
      state.user = data.user;
      state.room = null;
      showLobby();
      toast('방을 나갔습니다.', '');
    } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
  }

  async function copyRoomCode() {
    const code = state.room ? state.room.code : '';
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      toast(`방 코드 <b>${esc(code)}</b> 복사됨`, 'good');
    } catch (_e) {
      toast(`방 코드: <b>${esc(code)}</b>`, '');
    }
  }

  /* ────────────── 게임 화면 ────────────── */
  function showGameScreen() {
    hideScreens();
    state.screen = 'game';
    $('#screen-game').classList.remove('hidden');
    switchTab(state.tab || 'act');
    renderAll();
    renderRoomChip();
    renderVoteBar();
  }

  function renderRoomChip() {
    const chip = $('#roomChip');
    if (!chip) return;
    if (state.room) {
      chip.textContent = `${state.room.code} · R${state.room.round}`;
      chip.classList.remove('hidden');
    } else {
      chip.classList.add('hidden');
    }
  }

  /* ────────────── 환생 투표 배너 ────────────── */
  function renderVoteBar() {
    const bar = $('#voteBar');
    const room = state.room;
    if (!bar) return;
    if (!state.user || !room || room.status !== 'playing') { bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    const vote = room.vote;
    if (vote && vote.status === 'open') {
      const mine = vote.my_choice;
      bar.innerHTML = `
        <div class="vb-main"><b>🔄 환생 투표</b> · 찬성 <b>${vote.yes}/${vote.total}</b>명
          <div class="small muted" style="color:#e6d0a3">코인 풀 ${fmt(vote.pool)} · 1명이라도 반대하면 부결</div></div>
        ${mine
          ? `<span class="vb-done">${mine === 'yes' ? '✅ 찬성함' : '❌ 반대함'}</span>`
          : '<button class="yes" id="voteYes">찬성 ✅</button><button class="no" id="voteNo">반대 ❌</button>'}`;
      if ($('#voteYes')) $('#voteYes').onclick = () => castVoteNow('yes');
      if ($('#voteNo')) $('#voteNo').onclick = () => castVoteNow('no');
      return;
    }
    if (room.is_host) {
      bar.innerHTML = `
        <div class="vb-main"><b>🔄 환생</b>
          <div class="small" style="color:#e6d0a3">${vote && vote.status === 'rejected' ? '지난 투표는 부결되었습니다.' : '방 진행도만큼 환생 코인을 4명이 나눠 갖습니다.'}</div></div>
        <button class="yes" id="voteOpen">환생 투표 올리기</button>`;
      $('#voteOpen').onclick = openVoteNow;
      return;
    }
    bar.innerHTML = `<div class="vb-main"><b>🔄 환생</b><div class="small" style="color:#e6d0a3">방장이 환생 투표를 올리면 전원 찬성으로 진행합니다.</div></div>`;
  }

  async function openVoteNow() {
    if (state.busy) return;
    state.busy = true;
    try {
      const data = await api('/rooms/vote', { method: 'POST', body: {} });
      state.room = data.room;
      renderVoteBar();
      if (data.result === 'passed') {
        toast(`✅ 전원 찬성! 환생 준비로 넘어갑니다 · 코인 풀 <b>${fmt(data.pool)}</b>`, 'gold');
        showRebirth();
      } else {
        toast(`환생 투표를 올렸습니다 · 코인 풀 <b>${fmt(data.pool)}</b>`, 'gold');
      }
    } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
  }

  async function castVoteNow(choice) {
    if (state.busy) return;
    if (choice === 'no' && !confirm('반대하면 이번 환생은 부결됩니다. 그래도 반대할까요?')) return;
    state.busy = true;
    try {
      const data = await api('/rooms/vote/ballot', { method: 'POST', body: { choice } });
      state.room = data.room;
      renderVoteBar();
      if (data.result === 'rejected') toast('❌ 반대가 나와 환생이 부결되었습니다. 계속 진행합니다.', 'bad');
      else if (data.result === 'passed') {
        toast('✅ 전원 찬성! 환생 준비로 넘어갑니다.', 'gold');
        showRebirth();
      } else toast(choice === 'yes' ? '찬성표를 던졌습니다.' : '반대표를 던졌습니다.', '');
    } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
  }

  /* ────────────── 환생 준비: 배분 · 직업 ────────────── */
  function showRebirth() {
    hideScreens();
    state.screen = 'rebirth';
    state.sharesDraft = null;
    $('#screen-rebirth').classList.remove('hidden');
    renderRebirthScreen();
    window.scrollTo({ top: 0 });
  }

  function renderRebirthScreen() {
    const room = state.room;
    const u = state.user;
    if (!room) return showLobby();
    if (!u) return;
    $('#rbHudIcon').innerHTML = pixelSvg(TOOL_ICON[jobTool(u.job)], 26);
    $('#rbHudNick').textContent = u.nickname;
    $('#rbHudJob').textContent = `${jobIcon(u.job)} ${jobName(u.job)} · R${room.round} 완료`;
    $('#rbCoinValue').textContent = fmt(u.coins);
    $('#rbRound').textContent = room.round;
    $('#rbPool').textContent = fmt(room.pool);
    const p = room.progress || {};
    $('#rbProgress').innerHTML = [
      ['도구 강화', p.tools], ['코인', p.coins], ['농장', p.farm],
      ['활동', p.acts], ['거래', p.trades], ['의뢰', p.quests],
    ].map(([label, v]) => `<span>${label}<b>${fmt(v || 0)}</b></span>`).join('');

    if (!state.sharesDraft || state.sharesDraft.roomId !== room.id) {
      state.sharesDraft = {
        roomId: room.id,
        shares: Object.fromEntries(room.members.map((m) => [m.user_id, m.share])),
        jobs: Object.fromEntries(room.members.map((m) => [m.user_id, m.next_job])),
      };
    }
    const draft = state.sharesDraft;

    $('#rbHostTag').textContent = room.is_host ? '방장이 배분합니다' : '방장이 배분 중';
    $('#rbMembers').innerHTML = room.members.map((m) => {
      const share = draft.shares[m.user_id] != null ? draft.shares[m.user_id] : m.share;
      const shareCtl = room.is_host
        ? `<div class="rb-share-ctl">
             <button type="button" data-share-dec="${m.user_id}">−</button>
             <input type="number" min="0" step="1" inputmode="numeric" data-share="${m.user_id}" value="${share}" />
             <button type="button" data-share-inc="${m.user_id}">+</button>
           </div>`
        : `<span class="rb-share">🪙 ${fmt(share)}</span>`;
      const jobSelect = room.is_host
        ? `<select data-jobpick="${m.user_id}">${JOB_ORDER.map((j) => `<option value="${j}" ${(draft.jobs[m.user_id] === j) ? 'selected' : ''}>${jobIcon(j)} ${jobName(j)}</option>`).join('')}</select>`
        : (m.me
          ? `<select data-myjob="1">${JOB_ORDER.map((j) => `<option value="${j}" ${(draft.jobs[m.user_id] === j) ? 'selected' : ''}>${jobIcon(j)} ${jobName(j)}</option>`).join('')}</select>`
          : `<span class="muted small">${jobIcon(draft.jobs[m.user_id])} ${esc(jobName(draft.jobs[m.user_id]))}</span>`);
      return `<div class="rb-row">
        <div class="rb-who"><b>${m.is_bot ? '🤖 ' : ''}${esc(m.nickname)}${m.me ? ' (나)' : ''}${m.user_id === room.host_id ? ' 👑' : ''}</b>
          <small>이번 직업 ${m.job_icon} ${esc(m.job_name)} · 누적 🪙 ${fmt(m.rebirth_coins)}</small></div>
        ${shareCtl}
        ${jobSelect}
      </div>`;
    }).join('');

    const ids = room.members.map((m) => m.user_id);
    const refreshSummary = () => {
      const sum = ids.reduce((s, id) => s + Number(draft.shares[id] || 0), 0);
      const uniq = new Set(ids.map((id) => draft.jobs[id])).size === ids.length;
      const ok = sum === room.pool && uniq && ids.length === room.size;
      $('#rbShareSum').className = 'rb-sum ' + (sum === room.pool ? 'ok' : 'bad');
      $('#rbShareSum').innerHTML = `배분 합계 <b>${fmt(sum)}</b> / ${fmt(room.pool)} · 다음 직업 ${uniq ? '4직업 OK' : '중복 있음'}`;
      $('#rbStartBtn').disabled = !(room.is_host && ok);
    };
    refreshSummary();
    $('#rbStartBtn').classList.toggle('hidden', !room.is_host);
    $('#rbEvenBtn').classList.toggle('hidden', !room.is_host);

    if (room.is_host) {
      $$('[data-share]').forEach((inp) => {
        inp.oninput = () => {
          draft.shares[Number(inp.dataset.share)] = Math.max(0, Math.floor(Number(inp.value) || 0));
          refreshSummary();
        };
      });
      $$('[data-share-inc]').forEach((b) => {
        b.onclick = () => {
          const id = Number(b.dataset.shareInc);
          draft.shares[id] = Math.max(0, Number(draft.shares[id] || 0) + 1);
          renderRebirthScreen();
        };
      });
      $$('[data-share-dec]').forEach((b) => {
        b.onclick = () => {
          const id = Number(b.dataset.shareDec);
          draft.shares[id] = Math.max(0, Number(draft.shares[id] || 0) - 1);
          renderRebirthScreen();
        };
      });
      $$('[data-jobpick]').forEach((sel) => {
        sel.onchange = () => {
          draft.jobs[Number(sel.dataset.jobpick)] = sel.value;
          renderRebirthScreen();
        };
      });
      $('#rbEvenBtn').onclick = () => {
        const base = Math.floor(room.pool / room.size);
        const rest = room.pool - base * room.size;
        ids.forEach((id, i) => { draft.shares[id] = base + (i === 0 ? rest : 0); });
        renderRebirthScreen();
      };
    } else {
      $$('[data-myjob]').forEach((sel) => {
        sel.onchange = () => setupMyJobNow(sel.value);
      });
    }
  }

  async function setupMyJobNow(job) {
    if (state.busy) return;
    state.busy = true;
    try {
      const data = await api('/rooms/setup/job', { method: 'POST', body: { job } });
      state.room = data.room;
      state.sharesDraft = null;
      renderRebirthScreen();
      toast(`다음 회차 직업: ${jobIcon(job)} ${jobName(job)}`, 'good');
    } catch (e) { toast(esc(e.message), 'bad'); state.sharesDraft = null; renderRebirthScreen(); } finally { state.busy = false; }
  }

  async function startNewRoundNow() {
    const room = state.room;
    const draft = state.sharesDraft;
    if (state.busy || !room || !draft || !room.is_host) return;
    state.busy = true;
    try {
      await api('/rooms/setup', { method: 'POST', body: { shares: draft.shares, jobs: draft.jobs } });
      const data = await api('/rooms/restart', { method: 'POST', body: {} });
      state.user = data.user;
      state.room = data.room;
      state.sharesDraft = null;
      setTheme(state.user.job);
      toast(`새 회차 <b>ROUND ${data.round}</b> 시작! 모두 초기화되었습니다.`, 'gold');
      showGameScreen();
    } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
  }

  /* ────────────── 환생 코인 강화 카드 ────────────── */
  function renderRebirthCard() {
    const el = $('#rebirthCard');
    const u = state.user;
    if (!el) return;
    if (!u || !u.rebirth) { el.classList.add('hidden'); return; }
    const rb = u.rebirth;
    el.classList.remove('hidden');
    el.innerHTML = `
      <div class="rb-card-head">
        <div><p class="eyebrow">환생 · ${esc(u.job_name)}</p><b>직업별 영구 강화</b></div>
        <div class="rb-card-coins">🪙 <b>${fmt(rb.coins)}</b></div>
      </div>
      <div class="rb-buffs">${rb.buffs.map((b) => `<span>${esc(b)}</span>`).join('')}</div>
      <div class="rb-lvl">${Array.from({ length: rb.max_level }, (_, i) => `<i class="${i < rb.level ? 'on' : ''}"></i>`).join('')}<span class="muted small">Lv ${rb.level}/${rb.max_level}</span></div>
      <button class="rb-upgrade" id="rbUpgradeBtn" type="button" ${rb.next_cost == null || rb.coins < rb.next_cost ? 'disabled' : ''}>
        ${rb.next_cost == null ? '최대 레벨' : `환생 코인 강화 · ${rb.next_cost}🪙`}
      </button>
      <p class="muted small">환생 코인은 4인 방 회차가 바뀌어도 남습니다. 직업을 바꿔도 직업별 레벨은 각각 남습니다.</p>`;
    $('#rbUpgradeBtn').onclick = upgradeRebirthNow;
  }

  async function upgradeRebirthNow() {
    if (state.busy) return;
    state.busy = true;
    try {
      const data = await api('/rebirth/upgrade', { method: 'POST', body: {} });
      applyUser(data.user);
      toast(`환생 강화! ${jobIcon(data.job)} ${jobName(data.job)} Lv ${data.level}`, 'gold');
    } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
  }

  /* ────────────── 방 상태 폴링 ────────────── */
  // 대기실·환생 준비는 3초마다 확인해야 하고, 일반 플레이 중에는 방 상태가 거의 바뀌지 않으므로 6초로 줄인다.
  const ROOM_POLL_MS = 3000;
  const ROOM_POLL_PLAYING_MS = 6000;
  let roomTimer = null;
  let roomPolledAt = 0;
  function startRoomPolling() {
    if (roomTimer) return;
    roomTimer = setInterval(pollRoom, ROOM_POLL_MS);
  }

  async function pollRoom() {
    if (!state.user || document.hidden || state.busy) return;
    const gap = state.room && state.room.status === 'playing' ? ROOM_POLL_PLAYING_MS : ROOM_POLL_MS;
    const nowMs = Date.now();
    if (nowMs - roomPolledAt < gap - 250) return;
    roomPolledAt = nowMs;
    try {
      const data = await api('/room');
      const prev = state.room;
      state.room = data.room;
      if (!state.room) {
        if (state.screen !== 'lobby' && state.screen !== 'auth') showLobby();
        return;
      }
      if (state.room.status === 'playing') {
        if (state.screen !== 'game') await enterPlayingFromRoom();
        else { renderRoomChip(); renderVoteBar(); }
        return;
      }
      if (state.room.status === 'waiting') {
        if (state.screen === 'room') renderRoomScreen();
        else showRoom();
        return;
      }
      if (state.room.status === 'rebirth_setup') {
        if (state.screen !== 'rebirth') {
          if (prev && prev.vote && prev.vote.status === 'open') toast('✅ 전원 찬성! 환생 준비로 넘어갑니다.', 'gold');
          showRebirth();
        } else if (!state.sharesDraft) renderRebirthScreen();
      }
    } catch (_e) { /* noop */ }
  }

  async function enterPlayingFromRoom() {
    await refreshUser();
    setTheme(state.user.job);
    showGameScreen();
  }

  /* ══════════════════════════════════════════════ 폴링 */
  let pollTimer = null;
  function startPolling() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(async () => {
      if (document.hidden || !state.user || state.busy) return;
      try {
        const data = await api('/me');
        state.user = data.user;
        renderHeader();
        if (state.tab === 'market' && state.marketTab === 'quests') loadQuests();
      } catch (_e) { /* noop */ }
    }, 25000);
  }

  /* ══════════════════════════════════════════════ 바인딩 */
  function bindGame() {
    $('#createRoomBtn').onclick = createRoomNow;
    $('#joinRoomBtn').onclick = joinRoomByCode;
    $('#joinCode').addEventListener('keydown', (e) => { if (e.key === 'Enter') joinRoomByCode(); });
    $('#lobbyLogout').onclick = async () => {
      try { await api('/logout', { method: 'POST' }); } catch (_e) { /* noop */ }
      logoutLocal();
      showAuth();
    };
    $('#startBtn').onclick = startRoomNow;
    $('#fillBotsBtn').onclick = fillBotsNow;
    $('#leaveBtn').onclick = leaveRoomNow;
    $('#copyCode').onclick = copyRoomCode;
    $('#rbStartBtn').onclick = startNewRoundNow;

    $('#actionBtn').onclick = doAction;
    $('#tabbar').onclick = (e) => {
      const btn = e.target.closest('button[data-tab]');
      if (btn) switchTab(btn.dataset.tab);
    };
    $('#menuBtn').onclick = openMenu;
    $('#modalX').onclick = closeModal;
    $('#modal').onclick = (e) => { if (e.target.id === 'modal') closeModal(); };

    $('#sellAllBtn').onclick = async () => {
      if (state.busy) return;
      state.busy = true;
      try {
        const data = await api('/shop/sell-all', { method: 'POST', body: { groups: ['fish', 'crop'] } });
        applyUser(data.user);
        const n = Object.values(data.sold.sold).reduce((a, b) => a + b, 0);
        toast(n ? `${n}개 판매 · <b>+${fmt(data.sold.earned)}</b> 코인` : '팔 물고기·작물이 없습니다.', n ? 'good' : '');
      } catch (e) { toast(esc(e.message), 'bad'); } finally { state.busy = false; }
    };

    $('#marketSeg').onclick = (e) => {
      const btn = e.target.closest('button[data-mtab]');
      if (btn) setMarketTab(btn.dataset.mtab);
    };
    $('#marketSub').onclick = (e) => {
      const btn = e.target.closest('button[data-sub]');
      if (btn) setMarketSub(btn.dataset.sub);
    };
    $('#marketFilters').onclick = (e) => {
      const btn = e.target.closest('button[data-filter]');
      if (!btn) return;
      state.marketFilter = btn.dataset.filter;
      $$('#marketFilters button').forEach((b) => b.classList.toggle('active', b === btn));
      renderListings();
    };
    $('#questFilters').onclick = (e) => {
      const btn = e.target.closest('button[data-qfilter]');
      if (!btn) return;
      state.questFilter = btn.dataset.qfilter;
      $$('#questFilters button').forEach((b) => b.classList.toggle('active', b === btn));
      renderQuests();
    };
    $('#newQuestBtn').onclick = openQuestForm;

    $('#sellKind').onclick = (e) => {
      const btn = e.target.closest('button[data-kind]');
      if (!btn) return;
      state.sellKind = btn.dataset.kind;
      $$('#sellKind button').forEach((b) => b.classList.toggle('active', b === btn));
      $('#sellQty').value = 1;
      renderSellForm();
    };
    $('#sellItem').onchange = updateSellHint;
    $('#sellQty').oninput = updateSellHint;
    $('#listBtn').onclick = listItem;

    $('#rankSeg').onclick = (e) => {
      const btn = e.target.closest('button[data-rtab]');
      if (!btn) return;
      state.rankTab = btn.dataset.rtab;
      renderRankings();
    };

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && state.user) {
        api('/me').then((d) => { state.user = d.user; renderHeader(); }).catch(() => {});
      }
    });

    // 낚시 줄다리기 — 키보드 좌우키도 받는다.
    document.addEventListener('keydown', (e) => {
      if (!state.fishing) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); answerTug('left'); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); answerTug('right'); }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindGame();
    boot();
  });
})();
