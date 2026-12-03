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
    stone: 'gem', iron: 'ingot', mithril: 'gem', charm: 'potion', dragon_scale: 'scale',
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
    busy: false,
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

  function showAuth() {
    $('#screen-game').classList.add('hidden');
    $('#screen-auth').classList.remove('hidden');
  }

  function logoutLocal() {
    store.token = '';
    localStorage.removeItem(TOKEN_KEY);
    state.user = null;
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
  function enterGame(user) {
    state.user = user;
    state.feed = [];
    $('#screen-auth').classList.add('hidden');
    $('#screen-game').classList.remove('hidden');
    switchTab('act');
    renderAll();
    startCooldownTicker();
    startPolling();
  }

  function applyUser(user) {
    state.user = user;
    renderHeader();
    renderAct();
    renderForge();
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
  }

  /* ══════════════════════════════════════════════ 탭 */
  function switchTab(tab) {
    state.tab = tab;
    $$('.tabpanel').forEach((p) => p.classList.add('hidden'));
    $('#tab-' + tab).classList.remove('hidden');
    $$('#tabbar button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    if (tab === 'market') {
      if (state.marketTab === 'quests') loadQuests();
      if (state.marketTab === 'buy') loadMarket();
      if (state.marketTab === 'shop') loadShop();
    }
    if (tab === 'rank') loadRankings();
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

  function renderAct() {
    const u = state.user;
    if (!u) return;
    const job = state.config.jobs[u.job];
    const tool = myTool();
    const level = tool ? tool.level : 0;
    const toolKey = TOOL_ICON[job.tool];
    $('#actToolIcon').innerHTML = pixelSvg(toolKey, 46);
    $('#actPips').innerHTML = pips(level);
    $('#actEyebrow').textContent = `${job.name} · ${job.tool_name}`;
    $('#actToolName').innerHTML = `${esc(job.tool_name)} <span class="plus">+${level}</span>`;
    $('#actDesc').textContent = job.desc;
    $('#actionLabel').textContent = job.action;
    $('#actionIcon').innerHTML = pixelSvg(job.tool === 'hammer' ? 'pickaxe' : job.tool, 30);
    renderOdds();
    renderInventory();
    renderFeed();
    updateCooldownUI();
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
      wrap.innerHTML = '<p class="empty">광맥 앞에 서 있습니다. 한 번 돌려 보세요!</p>';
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

  async function doAction() {
    if (state.busy || Date.now() < state.cooldownUntil) return;
    state.busy = true;
    const btn = $('#actionBtn');
    btn.classList.add('busy');
    try {
      const data = await api('/action', { method: 'POST', body: {} });
      applyUser(data.user);
      const entries = data.returns
        .slice()
        .sort((a, b) => b.sell - a.sell)
        .map((r) => ({
          ico: iconFor(r.key),
          name: r.name,
          qty: r.qty,
          rare: ['golden_carp', 'deep_tuna', 'treasure_box', 'golden_apple', 'mandrake', 'mithril'].includes(r.key),
          value: r.sell ? `${fmt(r.sell * r.qty)}🪙` : '',
        }));
      if (data.coins) entries.push({ name: data.monster ? `${data.monster} 처치!` : '코인', value: `+${fmt(data.coins)}`, coins: true });
      if (!entries.length) entries.push({ name: '빈손… 광맥이 메말랐다', value: '' });
      state.feed = entries.concat(state.feed).slice(0, 12);
      renderFeed();
      startCooldown(data.cooldown);
    } catch (e) {
      if (e.payload && e.payload.code === 'cooldown') startCooldown(e.payload.remaining || 1);
      else toast(esc(e.message), 'bad');
    } finally {
      state.busy = false;
      btn.classList.remove('busy');
    }
  }

  /* ══════════════════════════════════════════════ 쿨다운 */
  let cdTimer = null;
  function startCooldown(seconds) {
    state.cooldownUntil = Date.now() + Math.max(0, seconds) * 1000;
    updateCooldownUI();
  }

  function updateCooldownUI() {
    const btn = $('#actionBtn');
    if (!btn) return;
    const total = (state.user && state.user.cooldown) || 2;
    const left = Math.max(0, state.cooldownUntil - Date.now()) / 1000;
    const fill = $('#cdFill');
    if (left <= 0.02) {
      btn.disabled = false;
      $('#actionCd').textContent = '';
      fill.classList.add('ready');
      fill.style.width = '100%';
    } else {
      btn.disabled = true;
      $('#actionCd').textContent = left.toFixed(1) + 's';
      fill.classList.remove('ready');
      fill.style.width = Math.min(100, (1 - left / total) * 100) + '%';
    }
  }

  function startCooldownTicker() {
    if (cdTimer) clearInterval(cdTimer);
    cdTimer = setInterval(updateCooldownUI, 100);
  }

  /* ══════════════════════════════════════════════ 강화 */
  function renderForge() {
    const u = state.user;
    if (!u) return;
    $('#bonusNote').textContent = u.bonus ? `성공률 +${u.bonus}%p 적용 중` : '대장장이는 +10%p';
    const wrap = $('#toolList');
    if (!u.tools.length) {
      wrap.innerHTML = '<p class="empty">도구가 없습니다. 상점이나 장터에서 구해 보세요.</p>';
    } else {
      wrap.innerHTML = u.tools.map((t) => toolCard(t, u)).join('');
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

    const craftCard = $('#craftCard');
    if (u.job === 'blacksmith') {
      craftCard.classList.remove('hidden');
      const craft = state.config.craft;
      $('#craftCost').textContent = `철 ${craft.materials.iron} · 강화석 ${craft.materials.stone} · ${craft.coins} 코인`;
      $('#craftGrid').innerHTML = Object.entries(state.config.tools).map(([key, t]) => `
        <button class="craft-btn" data-craft="${key}" type="button">${pixelSvg(TOOL_ICON[key], 26)}${esc(t.name)}</button>`).join('');
      $$('[data-craft]').forEach((btn) => { btn.onclick = () => craftTool(btn.dataset.craft); });
    } else {
      craftCard.classList.add('hidden');
    }
    renderOddsTable();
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

  function matList(reqs) {
    const rows = reqs.map((m) => {
      const short = m.have < m.need;
      const ico = m.key === 'stone' ? pixelSvg('gem', 16) : itemIcon({ key: m.key, icon: m.icon });
      return `<div class="mat${short ? ' short' : ''}">
        <span class="m-ico">${ico}</span>
        <span class="m-name">${esc(m.name)}${m.job_name ? `<small>${esc(m.job_name)}</small>` : ''}</span>
        <span class="m-qty"><b>${fmt(m.have)}</b> / ${m.need}</span>
      </div>`;
    }).join('');
    return `<div class="enh-mats"><div class="m-cap">보유 / 필요</div>${rows}</div>`;
  }

  function toolCard(t, u) {
    let enh = '';
    if (t.next) {
      const d = t.next.dist;
      const charms = (u.inventory.find((i) => i.key === 'charm') || { qty: 0 }).qty;
      const reqs = enhanceReqs(t, u);
      const missing = reqs.filter((m) => m.have < m.need);
      const short = u.coins < t.next.coins ? '코인 부족' : missing.length ? `${missing[0].name} 부족` : '';
      const jobs = [...new Set(missing.map((m) => m.job_name).filter(Boolean))];
      const need = missing.length
        ? `<div class="enh-short">
             <span>${missing.map((m) => `${esc(m.name)} ${m.need - m.have}개`).join(' · ')} 더 필요${jobs.length ? ` · ${jobs.map(esc).join('·')}에게` : ''}</span>
             <div class="short-actions">
               <button class="mini-btn" type="button" data-ask="${missing[0].key}" data-ask-qty="${missing[0].need - missing[0].have}">의뢰 올리기</button>
               <button class="mini-btn" type="button" data-gomarket="${missing[0].group || 'all'}">장터</button>
             </div>
           </div>`
        : '';
      enh = `
        <div class="enh">
          <div class="enh-top">
            <span>다음 <b style="color:var(--gold)">+${t.next.target}</b></span>
            <span class="enh-cost${u.coins < t.next.coins ? ' short' : ''}"><span>${fmt(t.next.coins)}🪙</span></span>
          </div>
          ${matList(reqs)}
          <div class="probs">
            ${probRow('success', '성공', d.success)}
            ${probRow('maintain', '유지', d.maintain)}
            ${probRow('down', '하락', d.down)}
            ${probRow('destroy', '파괴', d.destroy)}
          </div>
          ${need}
          <div class="enh-actions">
            <label class="charm-toggle ${charms ? '' : 'off'}">
              <input type="checkbox" data-charm="${t.id}" ${charms ? '' : 'disabled'} />부적 ${charms}
            </label>
            <button class="forge-btn" data-enhance="${t.id}" type="button" ${short ? 'disabled' : ''}>
              ${short || '강화하기'}
            </button>
          </div>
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
    const rows = Object.keys(steps).map((lvl) => {
      const s = steps[lvl];
      const d = state.user.bonus ? s.blacksmith : s.base;
      const extra = (s.extra || []).length
        ? s.extra.map((m) => `<span title="${esc(m.name)}">${m.icon}${m.qty}</span>`).join(' ')
        : '<span class="muted">—</span>';
      return `<tr>
        <td>+${lvl}</td><td>${fmt(s.coins)}</td><td>${s.stones}</td>
        <td class="c-s">${d.success}%</td><td class="c-m">${d.maintain}%</td>
        <td class="c-h">${d.down}%</td><td class="c-d">${d.destroy}%</td>
        <td class="c-x">${extra}</td>
      </tr>`;
    }).join('');
    $('#oddsTable').innerHTML = `<thead><tr><th>단계</th><th>코인</th><th>돌</th><th>성공</th><th>유지</th><th>하락</th><th>파괴</th><th>망치 재료</th></tr></thead><tbody>${rows}</tbody>`;
  }

  async function craftTool(toolType) {
    if (state.busy) return;
    const c = state.config.craft;
    const name = state.config.tools[toolType].name;
    if (!confirm(`${name}을(를) 제작할까요?\n철 ${c.materials.iron} · 강화석 ${c.materials.stone} · ${c.coins} 코인`)) return;
    state.busy = true;
    try {
      const data = await api('/craft', { method: 'POST', body: { tool_type: toolType } });
      applyUser(data.user);
      toast(`${esc(name)} 제작 완료! <b>+0</b>`, 'gold');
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
    state.questKind = 'item';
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
        job = { fish: 'fisher', crop: 'farmer', material: 'blacksmith', monster: 'warrior' }[group] || '';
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
        <span class="r-name">${esc(r.nickname)} <small>${r.job_icon} ${esc(r.job_name)}${state.rankTab === 'enhance' ? ` · 도구 ${r.tools}개` : ''}</small></span>
        <span class="r-val">${fmt(r.value)}${state.rankTab === 'coins' ? '🪙' : '강'}</span>
      </li>`).join('') : '<p class="empty">아직 기록이 없습니다.</p>';
    $('#onlineNote').textContent = `${data.online}명 · 2분 기준`;
    $('#onlineList').innerHTML = data.online_users.length
      ? data.online_users.map((o) => `<span class="online-chip"><i></i>${o.job_icon} ${esc(o.nickname)}</span>`).join('')
      : '<p class="empty">지금은 아무도 없습니다.</p>';
  }

  /* ══════════════════════════════════════════════ 메뉴 */
  function openMenu() {
    const u = state.user;
    const job = state.config.jobs[u.job];
    const others = Object.entries(state.config.jobs).filter(([k]) => k !== u.job);
    $('#modalBody').innerHTML = `
        <h3>${esc(u.nickname)}</h3>
        <p>${job.icon} ${esc(job.name)} · 보유 ${fmt(u.coins)} 코인 · 도구 ${u.tools.length}개</p>
        <div class="divider"></div>
        <h3 style="font-size:14px">전직 <span class="muted small">${fmt(state.config.job_change_cost)} 코인</span></h3>
        <p class="small">직업을 바꿔도 도구와 아이템은 그대로 남습니다.</p>
        <div class="job-change">
          ${others.map(([key, j]) => `
            <button class="job-card" data-jobchange="${key}" type="button">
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
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindGame();
    boot();
  });
})();
