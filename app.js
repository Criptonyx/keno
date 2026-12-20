'use strict';
(() => {
  const $ = (s) => document.querySelector(s);

  // ---------- Game data ----------
  // Payout multipliers per $1 bet: PAYTABLE[spotsPicked][numbersCaught]
  // Tuned so the long-run return is about 96% once the bonus ball (×2) and
  // multiplier rounds (15% of games, average ×3.15) are included.
  const PAYTABLE = {
    1: { 1: 2.75 },
    2: { 2: 11 },
    3: { 2: 1, 3: 36 },
    4: { 2: 1, 3: 3.5, 4: 87 },
    5: { 3: 1.5, 4: 17, 5: 410 },
    6: { 3: 1, 4: 4.5, 5: 58, 6: 1200 },
    7: { 3: 1, 4: 1.5, 5: 13, 6: 180, 7: 3500 },
    8: { 4: 1, 5: 7.5, 6: 60, 7: 1000, 8: 9000 },
    9: { 4: 1, 5: 3, 6: 24, 7: 200, 8: 2500, 9: 15000 },
    10: { 0: 1.5, 5: 1.5, 6: 13, 7: 95, 8: 650, 9: 3500, 10: 60000 },
  };

  const BACKGROUNDS = [
    { id: 'ocean', name: 'Ocean', color: '#0b2a6b', css: 'linear-gradient(160deg,#0b2a6b 0%,#1565c0 55%,#00838f 100%)' },
    { id: 'sunset', name: 'Sunset', color: '#5b1a4a', css: 'linear-gradient(160deg,#5b1a4a 0%,#b23a48 55%,#e9784a 100%)' },
    { id: 'forest', name: 'Forest', color: '#0b3d2e', css: 'linear-gradient(160deg,#0b3d2e 0%,#1b6b4a 55%,#4c8c3a 100%)' },
    { id: 'felt', name: 'Casino', color: '#0d4d2b', css: 'radial-gradient(circle at 50% 30%,#2e8b57 0%,#0d4d2b 65%,#06301a 100%)' },
    { id: 'berry', name: 'Berry', color: '#3a0f5c', css: 'linear-gradient(160deg,#3a0f5c 0%,#7b2a8a 55%,#c2417a 100%)' },
    { id: 'midnight', name: 'Midnight', color: '#0f0c29', css: 'radial-gradient(1.5px 1.5px at 20% 30%,#fff8,transparent),radial-gradient(1.5px 1.5px at 70% 20%,#fff8,transparent),radial-gradient(1px 1px at 40% 70%,#fff8,transparent),radial-gradient(1.5px 1.5px at 85% 60%,#fff8,transparent),radial-gradient(1px 1px at 10% 85%,#fff8,transparent),linear-gradient(160deg,#0f0c29 0%,#302b63 55%,#24243e 100%)' },
    { id: 'vegas', name: 'Gold', color: '#2a1f00', css: 'linear-gradient(160deg,#1a1a1a 0%,#4a3600 55%,#8a6a10 100%)' },
    { id: 'rose', name: 'Rose', color: '#6d2846', css: 'linear-gradient(160deg,#6d2846 0%,#b0506e 55%,#d98c8c 100%)' },
    { id: 'aurora', name: 'Northern Lights', color: '#0b1d3a', anim: true, css: 'linear-gradient(120deg,#0b1d3a 0%,#0f4c5c 25%,#1b998b 45%,#5b2a86 70%,#0b1d3a 100%)' },
  ];

  const SYMBOLS = [
    { id: 'stars', name: 'Stars', pick: '⭐', hit: '🌟' },
    { id: 'hearts', name: 'Hearts', pick: '❤️', hit: '💖' },
    { id: 'flowers', name: 'Flowers', pick: '🌷', hit: '🌻' },
    { id: 'cats', name: 'Cats', pick: '🐱', hit: '😻' },
    { id: 'dogs', name: 'Dogs', pick: '🦴', hit: '🐶' },
    { id: 'lucky', name: 'Lucky', pick: '🍀', hit: '💰' },
    { id: 'gems', name: 'Gems', pick: '💎', hit: '👑' },
    { id: 'butterfly', name: 'Butterflies', pick: '🦋', hit: '🌈' },
    { id: 'fireworks', name: 'Fireworks', pick: '🎆', hit: '🎇' },
  ];

  const MAX_PICKS = 10;
  const DRAW_COUNT = 20;
  const BET_MIN = 5, BET_MAX = 1000, BET_STEP = 5; // cents
  const BONUS = 10000; // $100 in cents
  const SPEEDS = { slow: 450, normal: 250, fast: 90 };
  const STORE = 'keno-save-v1';

  // ---------- Saved state ----------
  const defaults = () => ({
    balance: 0, lastBonus: '', bg: 'ocean', sym: 'stars',
    numCards: 1, bet: 25, active: 0, lastQP: 5,
    cards: Array.from({ length: 20 }, () => []),
    speed: 'normal', autoSpeed: 1, sound: true, seenHelp: false,
    textSize: 1.15, textV: 2, showHC: true,
    xp: 0, spins: 0, boardStyle: 'classic', ballStyle: 'classic', winSound: 'classic',
    streak: 0,      // consecutive days the daily bonus was collected
    sets: [],       // saved number sets: { name, nums }
    history: [],    // recent games, newest first
    recent: [],     // last draws (arrays of 20) for hot & cold
    ach: {},        // unlocked trophies: { id: date }
    stats: { games: 0, wagered: 0, won: 0, best: 0, wins: 0 },
  });
  function load() {
    const d = defaults();
    try {
      const s = JSON.parse(localStorage.getItem(STORE));
      if (s && typeof s === 'object') {
        const m = Object.assign(d, s);
        m.stats = Object.assign(defaults().stats, s.stats || {});
        if (!Array.isArray(m.cards)) m.cards = [];
        m.cards = Array.from({ length: 20 }, (_, i) => {
          const c = Array.isArray(m.cards[i]) ? m.cards[i] : [];
          return [...new Set(c.filter((n) => Number.isInteger(n) && n >= 1 && n <= 80))].slice(0, MAX_PICKS);
        });
        if (!s.textV) { if (m.textSize === 1) m.textSize = 1.15; m.textV = 2; } // Large became the default
        if (!m.streak && m.lastBonus) m.streak = 1; // saves from before streaks existed
        return m;
      }
    } catch (e) { /* ignore corrupt save */ }
    return d;
  }
  const S = load();
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) {} };

  // ---------- Round state ----------
  let drawn = [];
  let drawnSet = new Set();
  let drawing = false;
  let results = null; // { [cardIndex]: { hits, win } }
  let auto = false;      // auto play on?
  let autoTimer = null;  // pending next auto game
  let autoAt = 0;        // when the next auto game starts (ms)
  let autoTicker = null; // updates the countdown on the button
  const AUTO_WAIT = 3000, AUTO_WAIT_BIG = 8000;
  const BIG_MULT = 10, MEGA_MULT = 100;
  let roundMult = 1;     // multiplier round value (1 = normal round)
  let bonusNum = null;   // this round's bonus ball number
  let undoStack = [];    // card snapshots for Undo

  // Multiplier rounds: about 1 in 7 games
  const MULT_CHANCE = 0.15;
  const MULT_TABLE = [[2, 0.5], [3, 0.3], [5, 0.15], [10, 0.05]];
  const HISTORY_MAX = 30, RECENT_MAX = 50, HC_MIN = 10;
  // Daily bonus grows with the streak: $100, $125, ... up to $250 on day 7+
  let maxBet = () => BET_MAX, bonusCap = () => 25000, multChance = () => MULT_CHANCE; // replaced by level perks below
  const streakBonus = (day) => Math.min(10000 + 2500 * (day - 1), bonusCap());

  // ---------- Helpers ----------
  const money = (c) => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const sym = () => SYMBOLS.find((s) => s.id === S.sym) || SYMBOLS[0];
  const bgTheme = () => BACKGROUNDS.find((b) => b.id === S.bg) || BACKGROUNDS[0];
  const activeCard = () => S.cards[S.active];
  const bonusAvailable = () => S.lastBonus !== today();
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const nextStreak = () => (S.lastBonus === yesterday() ? S.streak + 1 : 1);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const playingCards = () => { const a = []; for (let i = 0; i < S.numCards; i++) if (S.cards[i].length) a.push(i); return a; };
  const hitsOn = (card) => card.reduce((k, n) => k + (drawnSet.has(n) ? 1 : 0), 0);
  function randomPicks(count) {
    const pool = Array.from({ length: 80 }, (_, i) => i + 1);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    return pool.slice(0, count).sort((a, b) => a - b);
  }

  const anyOpen = () => !!document.querySelector('.overlay:not(.hidden)'); // any popup or sheet on screen
  // Short money for tight spots: no cents from $100 up
  const moneyShort = (c) => (c >= 10000 ? '$' + Math.round(c / 100).toLocaleString('en-US') : money(c));
  const niceDate = (iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    const opts = { month: 'short', day: 'numeric' };
    if (y !== new Date().getFullYear()) opts.year = 'numeric';
    return new Date(y, m - 1, d).toLocaleDateString('en-US', opts);
  };

  let toastTimer;
  function hideToast() { clearTimeout(toastTimer); $('#toast').classList.remove('show'); }
  function toast(msg, ms = 2200) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }

  // ---------- Sound ----------
  let ac = null;
  function ensureAudio() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } }
    if (ac.state !== 'running') ac.resume().catch(() => {}); // also recovers iOS 'interrupted'
  }
  function tone(freq, dur = 0.08, type = 'sine', vol = 0.12, when = 0) {
    if (!S.sound || !ac) return;
    const t = ac.currentTime + when;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  const sfx = {
    pick: () => tone(700, 0.05, 'sine', 0.07),
    ball: () => tone(380 + Math.random() * 90, 0.07, 'triangle', 0.1),
    hit: () => { tone(880, 0.12, 'sine', 0.16); tone(1320, 0.16, 'sine', 0.1, 0.06); },
    win: () => (S.winSound === 'slots' ? sfx.slots() : [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.14, i * 0.1))),
    slots: () => {
      for (let i = 0; i < 10; i++) tone(600 + i * 120, 0.06, 'square', 0.05, i * 0.05);
      [1047, 1319, 1568].forEach((f, i) => tone(f, 0.4, 'triangle', 0.12, 0.55 + i * 0.12));
      for (let i = 0; i < 8; i++) tone(2000 + Math.random() * 800, 0.04, 'square', 0.03, 0.95 + i * 0.06);
    },
    levelup: () => {
      [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.18, 'triangle', 0.14, i * 0.07));
      [784, 1047, 1319].forEach((f) => tone(f, 0.9, 'sine', 0.08, 0.45));
    },
    tick: (when) => tone(1300, 0.02, 'square', 0.04, when),
    big: (at = 0) => {
      [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.25, 'triangle', 0.16, at + i * 0.12));
      [523, 659, 784, 1047].forEach((f) => tone(f, 1.0, 'triangle', 0.08, at + 0.9));
      for (let i = 0; i < 18; i++) tone(1700 + Math.random() * 700, 0.05, 'square', 0.03, at + 1.1 + i * 0.07);
    },
    mega: () => {
      sfx.big(0);
      [659, 784, 988, 1319, 988, 1319, 1568].forEach((f, i) => tone(f, 0.25, 'triangle', 0.16, 2.4 + i * 0.12));
      for (let i = 0; i < 12; i++) tone(i % 2 ? 1568 : 1760, 0.08, 'sine', 0.1, 3.3 + i * 0.08);
      [523, 659, 784, 1047, 1319].forEach((f) => tone(f, 1.6, 'triangle', 0.07, 4.3));
    },
    bonus: () => { [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.12, 'sine', 0.13, i * 0.05)); },
    mult: () => { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'sawtooth', 0.06, i * 0.08)); tone(1047, 0.6, 'triangle', 0.1, 0.45); },
    trophy: () => { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.2, 'triangle', 0.12, i * 0.09)); },
  };

  // ---------- Build board & strip ----------
  const board = $('#board');
  const tiles = [];
  for (let n = 1; n <= 80; n++) {
    const t = document.createElement('div');
    t.className = 'tile'; t.dataset.n = n;
    t.innerHTML = `<span class="num">${n}</span><span class="sym"></span>`;
    board.appendChild(t); tiles[n] = t;
  }
  const strip = $('#drawStrip');
  const balls = [];
  for (let i = 0; i < DRAW_COUNT; i++) { const b = document.createElement('div'); b.className = 'ball'; b.style.setProperty('--h', i * 18); strip.appendChild(b); balls.push(b); }

  // ---------- Rendering ----------
  function renderTile(n, pop) {
    const t = tiles[n], p = activeCard().includes(n), d = drawnSet.has(n), h = p && d;
    t.classList.toggle('picked', p && !d);
    t.classList.toggle('drawn', d && !p);
    t.classList.toggle('hit', h);
    t.classList.toggle('bonusball', d && n === bonusNum);
    t.lastChild.textContent = h ? sym().hit : p ? sym().pick : '';
    if (pop) { t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop'); }
  }
  const renderBoard = () => { for (let n = 1; n <= 80; n++) renderTile(n); };

  function renderStrip() {
    const c = activeCard();
    balls.forEach((b, i) => {
      const n = drawn[i];
      b.textContent = n || '';
      b.classList.toggle('on', !!n);
      b.classList.toggle('hit', !!n && c.includes(n));
      b.classList.toggle('bonus', !!n && n === bonusNum);
    });
  }

  function renderRoundInfo() {
    const parts = [];
    if (roundMult > 1) parts.push(`<span class="ri-mult">⚡ ${roundMult}×<em> round</em></span>`);
    if (bonusNum && drawnSet.has(bonusNum)) parts.push(`<span class="ri-bonus">✨<em> Bonus ball</em> ${bonusNum}</span>`);
    $('#roundInfo').innerHTML = parts.join('');
  }

  // Hot & cold: most and least drawn numbers over the last 50 games
  function renderHotCold() {
    const el = $('#hotCold');
    el.classList.toggle('hidden', !S.showHC);
    if (!S.showHC) return;
    if (S.recent.length < HC_MIN) {
      const left = HC_MIN - S.recent.length;
      el.innerHTML = `<div class="hc-title">🔥 Hot</div><div class="hc-title">❄️ Cold</div><div class="hc-empty">Ready in ${left} game${left === 1 ? '' : 's'}</div>`;
      return;
    }
    const counts = new Array(81).fill(0);
    S.recent.forEach((d) => d.forEach((n) => counts[n]++));
    const nums = Array.from({ length: 80 }, (_, i) => i + 1);
    const hot = nums.slice().sort((a, b) => counts[b] - counts[a] || a - b).slice(0, 5);
    const cold = nums.slice().sort((a, b) => counts[a] - counts[b] || a - b).slice(0, 5);
    const ball = (n, cls) => `<div class="hc-ball ${cls}" title="Drawn ${counts[n]}×">${n}</div>`;
    el.innerHTML = `<div class="hc-title">🔥 Hot</div>${hot.map((n) => ball(n, 'hot')).join('')}` +
      `<div class="hc-title">❄️ Cold</div>${cold.map((n) => ball(n, 'cold')).join('')}` +
      `<div class="hc-foot">last ${S.recent.length}</div>`;
  }

  function renderCardBar() {
    document.body.classList.toggle('single', S.numCards === 1);
    const c = activeCard();
    const title = S.numCards > 1 ? `Card ${S.active + 1} of ${S.numCards}` : 'Your Card';
    let sub = `${c.length} / ${MAX_PICKS} picked`;
    const r = results && results[S.active];
    if (r) sub = r.win > 0 ? `<span class="won">Caught ${r.hits} · won ${money(r.win)}${r.bonus ? ' ✨' : ''}</span>` : `Caught ${r.hits}`;
    else if (drawn.length && c.length) sub = `Caught ${hitsOn(c)} of ${c.length}`;
    $('#cardLabel').innerHTML = `${title}<small>${sub}</small>`;
  }

  function renderMinis() {
    const panel = $('#miniPanel');
    panel.classList.toggle('hidden', S.numCards === 1);
    if (S.numCards === 1) return;
    const portrait = matchMedia('(orientation: portrait)').matches;
    const wrap = $('#miniCards');
    wrap.style.setProperty('--cols', S.numCards === 4 ? 4 : portrait ? 10 : 5);
    let html = '';
    for (let i = 0; i < S.numCards; i++) {
      const card = S.cards[i];
      const r = results && results[i];
      const won = r && r.win > 0;
      let cap;
      if (won) cap = moneyShort(r.win);
      else if (drawn.length && card.length) cap = `${hitsOn(card)} hit`;
      else cap = card.length ? `Pick ${card.length}` : 'empty';
      const cls = `mini${i === S.active ? ' active' : ''}${won ? ' won' : ''}${card.length ? '' : ' empty'}`;
      html += `<div class="${cls}" data-i="${i}"><b>${i + 1}</b><span>${cap}</span></div>`;
    }
    wrap.innerHTML = html;
  }

  function renderPaytable() {
    const c = activeCard(), spots = c.length;
    $('#payTitle').textContent = spots ? `· ${spots} spot${spots > 1 ? 's' : ''} · ${money(S.bet)} bet${roundMult > 1 ? ` · ${roundMult}× round` : ''}` : '';
    const pt = $('#paytable');
    if (!spots) { pt.innerHTML = '<div class="pt-empty">Pick numbers to see what you can win.</div>'; return; }
    const table = PAYTABLE[spots];
    const hits = drawn.length ? hitsOn(c) : -1;
    pt.innerHTML = Object.keys(table).map(Number).sort((a, b) => b - a)
      .map((k) => `<div class="pt-row${k === hits ? ' hl' : ''}"><span>Catch ${k}</span><b>${money(Math.round(table[k] * S.bet) * roundMult).replace('.00', '')}</b></div>`)
      .join('');
  }

  function renderBet() {
    const n = playingCards().length;
    $('#betValue').textContent = money(S.bet);
    $('#totalBet').textContent = `${money(S.bet * n)}` + (S.numCards > 1 ? ` (${n} card${n === 1 ? '' : 's'})` : '');
    $('#betMinus').disabled = drawing || S.bet <= BET_MIN;
    $('#betPlus').disabled = drawing || S.bet >= maxBet();
    if (auto) {
      const secs = autoAt ? Math.max(1, Math.ceil((autoAt - Date.now()) / 1000)) : 0;
      $('#playSub').textContent = secs ? `Next in ${secs}s · tap to stop` : 'Tap to stop';
      return;
    }
    $('#playSub').textContent = drawing ? '' : n ? `Bet ${money(S.bet * n)}` + (S.numCards > 1 ? ` · ${n} card${n === 1 ? '' : 's'}` : '') : 'Pick numbers first';
  }

  function renderBalance(value = S.balance) { $('#balance').textContent = money(value); }

  function renderBonus() {
    const b = $('#bonusBtn');
    b.disabled = !bonusAvailable();
    const amt = money(streakBonus(nextStreak())).replace('.00', '');
    b.textContent = bonusAvailable() ? `🎁 Daily ${amt}` : `🔥 ${S.streak} day${S.streak === 1 ? '' : 's'}`;
  }

  function renderUndo() { $('#undoBtn').disabled = drawing || !undoStack.length; }

  function renderControls() {
    const pb = $('#playBtn');
    pb.classList.toggle('auto', auto);
    pb.classList.toggle('busy', drawing && !auto);
    $('#playHint').classList.toggle('off', auto || drawing);
    pb.firstChild.textContent = auto ? 'AUTO PLAY' : drawing ? 'DRAWING…' : 'PLAY';
    const sp = $('#autoSpeed');
    sp.classList.toggle('hidden', !auto);
    sp.firstChild.textContent = `${S.autoSpeed}×`;
    document.querySelectorAll('#cardCount button').forEach((b) => {
      b.classList.toggle('on', +b.dataset.n === S.numCards); b.disabled = drawing;
    });
    ['#quickPick', '#qpAll', '#copyAll', '#clearCard', '#setsBtn'].forEach((s) => { $(s).disabled = drawing; });
    renderUndo();
  }

  function renderAll() {
    renderBoard(); renderStrip(); renderCardBar(); renderMinis();
    renderPaytable(); renderBet(); renderBalance(); renderBonus(); renderControls();
    renderRoundInfo(); renderHotCold();
  }

  // ---------- Theme ----------
  function applyTheme() {
    const b = bgTheme();
    document.documentElement.style.setProperty('--bg', b.css);
    document.documentElement.style.background = b.color;
    document.body.classList.toggle('anim-bg', !!b.anim);
    document.querySelector('meta[name="theme-color"]').content = b.color;
  }

  function applyTextSize() {
    document.documentElement.style.setProperty('--ts', S.textSize || 1);
    requestAnimationFrame(layout);
  }

  // ---------- Sizing ----------
  function layout() {
    const wrap = $('#boardWrap');
    let w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    // Leave room for the hot & cold panel: beside the board in landscape, below it in portrait.
    const hc = $('#hotCold');
    if (S.showHC) {
      if (matchMedia('(orientation: portrait)').matches) h -= hc.offsetHeight + 8;
      else w -= hc.offsetWidth + 10;
    }
    const rough = Math.min(w / 10, h / 8);
    const gap = Math.max(3, Math.round(rough * 0.08));
    const tile = Math.max(26, Math.floor(Math.min((w - gap * 11) / 10, (h - gap * 9) / 8)));
    const root = document.documentElement.style;
    root.setProperty('--tile', tile + 'px');
    root.setProperty('--gap', gap + 'px');
    const sw = $('#playArea').clientWidth;
    root.setProperty('--ball', Math.max(16, Math.min(38, Math.floor((sw - 19 * 5) / 20))) + 'px');
  }
  new ResizeObserver(layout).observe($('#boardWrap'));
  matchMedia('(orientation: portrait)').addEventListener('change', () => { renderMinis(); layout(); });

  // ---------- Picking (tap & drag) ----------
  function clearShownDraw() {
    if (drawing || !drawn.length) return;
    drawn = []; drawnSet = new Set(); results = null;
    roundMult = 1; bonusNum = null;
    renderAll();
  }
  function pushUndo() {
    undoStack.push({ cards: S.cards.map((c) => c.slice()), active: S.active });
    if (undoStack.length > 30) undoStack.shift();
    renderUndo();
  }
  function afterPicksChanged() {
    renderCardBar(); renderMinis(); renderPaytable(); renderBet(); renderStrip();
  }

  let drag = null;
  function applyPick(n) {
    if (drawing) return;
    const card = activeCard();
    const i = card.indexOf(n);
    if (drag.mode === 'add' && i === -1) {
      if (card.length >= MAX_PICKS) {
        if (!drag.warned) { toast(`You can pick up to ${MAX_PICKS} numbers`); drag.warned = true; }
        return;
      }
      card.push(n); card.sort((a, b) => a - b);
    } else if (drag.mode === 'remove' && i !== -1) {
      card.splice(i, 1);
    } else return;
    sfx.pick();
    renderTile(n, true);
    afterPicksChanged();
  }
  function tileAt(x, y) {
    const el = document.elementFromPoint(x, y);
    return el && el.closest ? el.closest('.tile') : null;
  }
  board.addEventListener('pointerdown', (e) => {
    const t = e.target.closest('.tile');
    if (!t || drawing) return;
    e.preventDefault();
    clearShownDraw();
    const n = +t.dataset.n;
    drag = { mode: activeCard().includes(n) ? 'remove' : 'add', last: n, x: e.clientX, y: e.clientY, warned: false,
      before: { cards: S.cards.map((c) => c.slice()), active: S.active } };
    applyPick(n);
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    // Sample points between the last and current positions so fast swipes don't skip tiles.
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    const tile = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tile')) || 60;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (tile * 0.35)));
    for (let s = 1; s <= steps; s++) {
      const t = tileAt(drag.x + (dx * s) / steps, drag.y + (dy * s) / steps);
      if (t) { const n = +t.dataset.n; if (n !== drag.last) { drag.last = n; applyPick(n); } }
    }
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const endDrag = () => {
    if (!drag) return;
    const b = drag.before;
    drag = null;
    if (JSON.stringify(b.cards[b.active]) !== JSON.stringify(S.cards[b.active])) {
      undoStack.push(b);
      if (undoStack.length > 30) undoStack.shift();
      renderUndo();
    }
    save();
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  // ---------- Card controls ----------
  function setActive(i) {
    S.active = (i + S.numCards) % S.numCards;
    save(); renderAll();
  }
  $('#prevCard').addEventListener('click', () => setActive(S.active - 1));
  $('#nextCard').addEventListener('click', () => setActive(S.active + 1));
  $('#miniCards').addEventListener('click', (e) => {
    const m = e.target.closest('.mini'); if (m) setActive(+m.dataset.i);
  });

  $('#cardCount').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || drawing) return;
    S.numCards = +b.dataset.n;
    if (S.active >= S.numCards) S.active = 0;
    drawn = []; drawnSet = new Set(); results = null;
    roundMult = 1; bonusNum = null;
    save(); renderAll();
  });

  $('#quickPick').addEventListener('click', () => {
    clearShownDraw(); pushUndo();
    const count = activeCard().length || S.lastQP || 5;
    S.lastQP = count;
    S.cards[S.active] = randomPicks(count);
    sfx.pick(); save(); renderAll();
  });
  $('#qpAll').addEventListener('click', () => {
    clearShownDraw(); pushUndo();
    const fallback = activeCard().length || S.lastQP || 5;
    for (let i = 0; i < S.numCards; i++) S.cards[i] = randomPicks(S.cards[i].length || fallback);
    sfx.pick(); save(); renderAll();
    toast(`New quick picks on all ${S.numCards} cards`);
  });
  $('#copyAll').addEventListener('click', () => {
    const src = activeCard();
    if (!src.length) return toast('Pick some numbers on this card first');
    clearShownDraw(); pushUndo();
    for (let i = 0; i < S.numCards; i++) S.cards[i] = src.slice();
    save(); renderAll();
    toast(`Copied card ${S.active + 1} to all cards`);
  });
  $('#clearCard').addEventListener('click', () => {
    if (!activeCard().length) return;
    clearShownDraw(); pushUndo();
    S.cards[S.active] = [];
    save(); renderAll();
  });
  $('#undoBtn').addEventListener('click', () => {
    const snap = undoStack.pop();
    if (!snap || drawing) return;
    clearShownDraw();
    S.cards = snap.cards;
    S.active = Math.min(snap.active, S.numCards - 1);
    sfx.pick(); save(); renderAll();
    toast('Undone');
  });

  // ---------- Saved sets ----------
  function openSheet(id) { $(id).classList.remove('hidden'); }
  function closeSheets() { document.querySelectorAll('#setsSheet, #trophySheet, #historySheet, #levelsSheet, #spinSheet').forEach((s) => s.classList.add('hidden')); }
  document.querySelectorAll('.close-sheet').forEach((b) => b.addEventListener('click', closeSheets));
  ['#setsSheet', '#trophySheet', '#historySheet', '#levelsSheet', '#spinSheet'].forEach((id) =>
    $(id).addEventListener('click', (e) => { if (e.target.id === id.slice(1)) closeSheets(); }));

  function renderSets() {
    const list = $('#setList');
    if (!S.sets.length) { list.innerHTML = '<div class="empty-note">No saved sets yet. Pick numbers, give them a name, and tap Save card.</div>'; return; }
    list.innerHTML = S.sets.map((s, i) => `
      <div class="set-row">
        <div class="set-info"><b>${esc(s.name)}</b><div class="set-nums">${s.nums.map((n) => `<i>${n}</i>`).join('')}</div></div>
        <button class="pill load" data-load="${i}">Use</button>
        <button class="round-btn del" data-del="${i}" aria-label="Delete">🗑</button>
      </div>`).join('');
  }
  $('#setsBtn').addEventListener('click', () => {
    renderSets();
    $('#setName').value = '';
    openSheet('#setsSheet');
  });
  $('#saveSet').addEventListener('click', () => {
    const nums = activeCard().slice();
    if (!nums.length) return toast('Pick some numbers on your card first');
    const name = $('#setName').value.trim() || `Set ${S.sets.length + 1}`;
    S.sets.unshift({ name, nums });
    if (S.sets.length > 30) S.sets.pop();
    $('#setName').value = '';
    $('#setName').blur();
    save(); renderSets(); sfx.pick();
    toast(`Saved “${name}”`);
    unlock('planner');
  });
  $('#setList').addEventListener('click', (e) => {
    const ld = e.target.closest('[data-load]'), del = e.target.closest('[data-del]');
    if (ld) {
      if (drawing) return toast('Wait for this game to finish');
      const s = S.sets[+ld.dataset.load];
      clearShownDraw(); pushUndo();
      S.cards[S.active] = s.nums.slice();
      save(); renderAll(); closeSheets(); sfx.pick();
      toast(`Loaded “${s.name}”`);
    } else if (del) {
      const i = +del.dataset.del;
      if (!confirm(`Delete the set “${S.sets[i].name}”?`)) return;
      S.sets.splice(i, 1);
      save(); renderSets();
    }
  });

  // ---------- Bet stepper (hold to repeat) ----------
  function changeBet(d) {
    const nb = Math.min(maxBet(), Math.max(BET_MIN, S.bet + d));
    if (nb === S.bet) return false;
    S.bet = nb; sfx.pick();
    if (roundMult > 1) { roundMult = 1; renderRoundInfo(); } // the last round's multiplier doesn't apply to a new bet
    renderBet(); renderPaytable(); save();
    return true;
  }
  function holdRepeat(btn, fn) {
    let t1, t2;
    const stop = () => { clearTimeout(t1); clearInterval(t2); };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault(); if (btn.disabled) return;
      fn(); stop();
      let speed = 120, ticks = 0;
      t1 = setTimeout(function rep() {
        if (!fn()) return stop(); ticks++;
        if (ticks === 10) speed = 60;
        if (ticks === 30) speed = 30;
        t1 = setTimeout(rep, speed);
      }, 450);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => btn.addEventListener(ev, stop));
    // Disabled buttons may never receive their own pointerup on iOS, so also listen on the window.
    ['pointerup', 'pointercancel', 'blur'].forEach((ev) => window.addEventListener(ev, stop));
  }
  holdRepeat($('#betMinus'), () => changeBet(-BET_STEP));
  holdRepeat($('#betPlus'), () => changeBet(BET_STEP));

  // ---------- Balance animation ----------
  function animateBalance(from, to) {
    const el = $('#balance');
    el.classList.add('bump'); setTimeout(() => el.classList.remove('bump'), 250);
    const start = performance.now(), dur = 900;
    (function step(now) {
      const p = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - p, 3);
      renderBalance(p < 1 ? Math.round(from + (to - from) * e) : S.balance); // end on the real balance
      if (p < 1) requestAnimationFrame(step);
    })(start);
  }

  function confetti(count = 80, emojis = null) {
    const layer = $('#confetti');
    const colors = ['#ffd54a', '#ff4f8b', '#4ade80', '#60a5fa', '#c084fc', '#fb923c'];
    for (let i = 0; i < count; i++) {
      const c = document.createElement('i');
      c.style.left = Math.random() * 100 + 'vw';
      if (emojis) { c.className = 'emo'; c.textContent = emojis[i % emojis.length]; }
      else c.style.background = colors[i % colors.length];
      c.style.setProperty('--x', (Math.random() * 200 - 100) + 'px');
      c.style.setProperty('--r', (Math.random() * 900 + 180) + 'deg');
      c.style.setProperty('--d', (2 + Math.random() * 1.5) + 's');
      c.style.setProperty('--delay', Math.random() * 0.6 + 's');
      layer.appendChild(c);
      setTimeout(() => c.remove(), 4500);
    }
  }

  let bannerTimer;
  function hideWin() { clearTimeout(bannerTimer); $('#winBanner').classList.remove('show'); }
  function showWin(win, winners) {
    const b = $('#winBanner');
    b.innerHTML = `<div class="t">🎉 You won!</div><div class="a">${money(win)}</div>` +
      (S.numCards > 1 ? `<div class="s">${winners} winning card${winners === 1 ? '' : 's'}</div>` : '');
    b.classList.add('show');
    clearTimeout(bannerTimer); bannerTimer = setTimeout(hideWin, auto ? Math.min(2800, AUTO_WAIT / S.autoSpeed - 150) : 2800);
  }

  // ---------- Play ----------
  async function play() {
    if (drawing) return;
    ensureAudio();
    const playing = playingCards();
    if (!playing.length) { stopAuto(); return toast('Pick some numbers first'); }
    const bet = S.bet, cost = bet * playing.length;
    if (cost > S.balance) {
      stopAuto();
      if (bonusAvailable()) { showBonus(); return; }
      return toast(S.balance >= BET_MIN ? 'Not enough credits — try a smaller bet' : 'Out of credits — come back tomorrow for $100!', 3000);
    }

    const before = S.balance;
    S.balance -= cost;
    S.stats.games++; S.stats.wagered += cost;
    save();
    animateBalance(before, S.balance);

    hideWin();
    drag = null; // end any drag in progress so it can't change cards mid-draw
    drawing = true; drawn = []; drawnSet = new Set(); results = null;
    roundMult = 1; bonusNum = null;
    // Pay against a copy of the cards taken now, so nothing done during the draw can change them.
    const snap = {};
    for (const i of playing) snap[i] = S.cards[i].slice();
    renderAll();

    try {
    const speedUp = auto ? S.autoSpeed : 1;

    // Multiplier round?
    if (Math.random() < multChance()) {
      let r = Math.random(), acc = 0;
      roundMult = MULT_TABLE[MULT_TABLE.length - 1][0];
      for (const [m, p] of MULT_TABLE) { acc += p; if (r < acc) { roundMult = m; break; } }
      renderRoundInfo(); renderPaytable();
      await showMultIntro(roundMult, speedUp);
    }

    const numbers = randomPicks(DRAW_COUNT); // 20 unique numbers (sorted), then shuffle the reveal order
    for (let i = numbers.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [numbers[i], numbers[j]] = [numbers[j], numbers[i]]; }
    const bonusPick = numbers[Math.floor(Math.random() * DRAW_COUNT)]; // one drawn ball is the bonus ball
    const delay = (SPEEDS[S.speed] || SPEEDS.normal) / speedUp;
    const pickedAnywhere = new Set(playing.flatMap((i) => snap[i]));

    for (const n of numbers) {
      drawn.push(n); drawnSet.add(n);
      if (n === bonusPick) bonusNum = n;
      renderTile(n, true);
      renderStrip(); renderCardBar(); renderMinis(); renderPaytable();
      if (n === bonusPick) { sfx.bonus(); renderRoundInfo(); }
      else if (pickedAnywhere.has(n)) sfx.hit(); else sfx.ball();
      await sleep(delay);
    }

    // Pay out: base payout × 2 if the card caught the bonus ball (and won) × round multiplier
    results = {};
    let total = 0, winners = 0;
    for (const i of playing) {
      const card = snap[i];
      const hits = hitsOn(card);
      const base = Math.round((PAYTABLE[card.length][hits] || 0) * bet); // whole cents
      const bonus = base > 0 && card.includes(bonusNum);
      const win = base * (bonus ? 2 : 1) * roundMult;
      results[i] = { hits, win, bonus };
      total += win; if (win > 0) winners++;
    }
    drawing = false;
    const pre = S.balance;
    S.balance += total;
    S.stats.won += total;
    S.stats.best = Math.max(S.stats.best, total);
    if (total > 0) S.stats.wins++;

    S.recent.unshift(numbers.slice());
    if (S.recent.length > RECENT_MAX) S.recent.length = RECENT_MAX;
    S.history.unshift({
      t: Date.now(), cost, win: total, mult: roundMult, bonus: bonusNum, draw: numbers.slice(),
      cards: playing.map((i) => ({ n: i + 1, nums: snap[i].slice(), hits: results[i].hits, win: results[i].win, bonus: results[i].bonus })),
    });
    if (S.history.length > HISTORY_MAX) S.history.length = HISTORY_MAX;
    save();
    renderAll();
    renderBalance(pre);
    checkTrophies({ total, cost, playing, snap });

    const mult = total / cost;
    if (total > 0) animateBalance(pre, S.balance);
    if (mult >= MEGA_MULT) {
      stopAuto();
      showCelebration(total, mult, true);
    } else if (mult >= BIG_MULT) {
      showCelebration(total, mult, false);
    } else if (total > cost) {
      showWin(total, winners);
      sfx.win();
      if (mult >= 5) confetti(80);
    } else if (total > 0) {
      // Got back no more than the bet: say so quietly instead of calling it a win.
      toast(total === cost ? 'You got your bet back' : `+${money(total)} back`);
    } else if (!auto) {
      // Checked a moment later, so it never talks over a level-up from this game.
      setTimeout(() => { if (!levelQueue.length && !levelShowing && !drawing) toast('No luck this time — try again!'); }, 60);
    }
    let xp = 10;
    if (total > 0) xp += 5;
    if (Object.values(results).some((r) => r.bonus)) xp += 10;
    if (roundMult > 1) xp += 5;
    if (mult >= BIG_MULT) xp += 25;
    if (mult >= MEGA_MULT) xp += 100;
    addXp(xp);
    if (auto) scheduleAuto(mult >= BIG_MULT ? AUTO_WAIT_BIG : AUTO_WAIT / S.autoSpeed);
    } catch (err) {
      // Safety net: never leave the game stuck mid-draw. Refund the bet.
      console.error(err);
      drawing = false; results = null;
      S.balance += cost; S.stats.games--; S.stats.wagered -= cost;
      save(); stopAuto(); renderAll();
      toast('Something went wrong — your bet was refunded', 3500);
    }
  }

  // Big "3× MULTIPLIER!" flash before the draw
  function showMultIntro(m, speedUp) {
    const el = $('#multIntro');
    el.innerHTML = `<div class="mi-x">${m}×</div><div class="mi-t">MULTIPLIER ROUND!</div><div class="mi-s">All wins this game are ×${m}</div>`;
    el.classList.remove('hidden');
    void el.offsetWidth;
    el.classList.add('show');
    sfx.mult();
    return sleep(1800 / speedUp).then(() => {
      el.classList.remove('show');
      return sleep(250).then(() => el.classList.add('hidden'));
    });
  }

  // Auto play speed: 1x -> 2x -> 3x (faster draws and shorter gaps between games)
  $('#autoSpeed').addEventListener('click', () => {
    S.autoSpeed = S.autoSpeed >= 3 ? 1 : S.autoSpeed + 1;
    save(); sfx.pick();
    renderControls();
    // If we're waiting for the next game (not after a big win), shorten/lengthen the wait to match.
    if (autoTimer && autoAt - Date.now() <= AUTO_WAIT) scheduleAuto(AUTO_WAIT / S.autoSpeed);
  });

  // ---------- Auto play ----------
  function scheduleAuto(wait) {
    clearTimeout(autoTimer); clearInterval(autoTicker);
    autoAt = Date.now() + wait;
    autoTicker = setInterval(renderBet, 250);
    autoTimer = setTimeout(() => {
      clearInterval(autoTicker); autoTimer = null; autoAt = 0;
      if (!auto) return;
      if (anyOpen()) scheduleAuto(1000); // a popup is open: wait for it to close
      else play();
    }, wait);
    renderBet();
  }
  function stopAuto() {
    if (!auto) return;
    auto = false;
    clearTimeout(autoTimer); clearInterval(autoTicker);
    autoTimer = null; autoAt = 0;
    renderControls(); renderBet();
  }
  function startAuto() {
    if (!playingCards().length) return toast('Pick some numbers first');
    auto = true;
    renderControls(); renderBet();
    toast('Auto play on — tap PLAY to stop');
    if (!drawing) play(); // if a game is already drawing, the next one is scheduled when it ends
  }

  // Tap = play (or stop auto). Press and hold = start auto play.
  const playBtn = $('#playBtn');
  let holdTimer = null;
  playBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    ensureAudio();
    if (auto) { stopAuto(); toast('Auto play off'); return; }
    playBtn.classList.add('holding');
    holdTimer = setTimeout(() => { holdTimer = null; playBtn.classList.remove('holding'); startAuto(); }, 1500);
  });
  playBtn.addEventListener('pointerup', () => {
    playBtn.classList.remove('holding');
    if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; play(); }
  });
  ['pointerleave', 'pointercancel'].forEach((ev) => playBtn.addEventListener(ev, () => {
    playBtn.classList.remove('holding');
    clearTimeout(holdTimer); holdTimer = null;
  }));
  playBtn.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- Big / mega win celebration ----------
  let celebTimer = null, celebCoins = null;
  function showCelebration(total, mult, mega) {
    const el = $('#celebrate');
    el.classList.toggle('mega', mega);
    el.querySelector('.cb-title').textContent = mega ? 'MEGA WIN!' : 'BIG WIN!';
    el.querySelector('.cb-mult').textContent = `${Math.floor(mult)}× your bet!`;
    el.querySelector('.cb-tap').textContent = mega ? 'Tap to close' : 'Tap to continue';
    const amt = el.querySelector('.cb-amt');
    el.classList.remove('hidden');
    void el.offsetWidth;
    el.classList.add('show');
    // Count the amount up
    const start = performance.now(), dur = mega ? 3000 : 2000;
    (function step(now) {
      const p = Math.min(1, (now - start) / dur), k = 1 - Math.pow(1 - p, 3);
      amt.textContent = money(Math.round(total * k));
      if (p < 1 && !el.classList.contains('hidden')) requestAnimationFrame(step);
    })(start);
    if (mega) sfx.mega(); else sfx.big();
    const coins = ['🪙', '💰', '💵', '⭐', '💎'];
    confetti(mega ? 120 : 70, coins);
    confetti(mega ? 80 : 40);
    clearTimeout(celebTimer); clearInterval(celebCoins);
    if (mega) celebCoins = setInterval(() => { confetti(40, coins); confetti(30); }, 1800);
    else celebTimer = setTimeout(hideCelebration, 5500);
  }
  function hideCelebration() {
    const el = $('#celebrate');
    clearTimeout(celebTimer); clearInterval(celebCoins);
    el.classList.remove('show');
    setTimeout(() => el.classList.add('hidden'), 300);
  }
  $('#celebrate').addEventListener('click', hideCelebration);

  // ---------- Trophies ----------
  const TROPHIES = [
    { id: 'first_game', icon: '🎲', name: 'First Game', desc: 'Play your first game' },
    { id: 'first_win', icon: '🎉', name: 'Winner!', desc: 'Win any amount' },
    { id: 'games_10', icon: '🌱', name: 'Getting Started', desc: 'Play 10 games' },
    { id: 'games_25', icon: '☕', name: 'Warming Up', desc: 'Play 25 games' },
    { id: 'games_100', icon: '💯', name: 'Regular', desc: 'Play 100 games' },
    { id: 'games_1000', icon: '🎖️', name: 'Keno Pro', desc: 'Play 1,000 games' },
    { id: 'wins_100', icon: '🍀', name: 'Lucky Streak', desc: 'Win 100 games' },
    { id: 'catch_6', icon: '🎯', name: 'Sharp Eye', desc: 'Catch 6 numbers on one card' },
    { id: 'catch_8', icon: '🦅', name: 'Eagle Eye', desc: 'Catch 8 numbers on one card' },
    { id: 'catch_10', icon: '🏅', name: 'Perfect 10', desc: 'Catch all 10 on a 10-spot card' },
    { id: 'sweep', icon: '🧹', name: 'Clean Sweep', desc: 'Catch every number on a card with 5+ picks' },
    { id: 'level_10', icon: '🔟', name: 'Rising Star', desc: 'Reach level 10' },
    { id: 'level_30', icon: '💫', name: 'Keno Royalty', desc: 'Reach level 30' },
    { id: 'zero_win', icon: '🙃', name: 'Lucky Zero', desc: 'Win by catching 0 on a 10-spot card' },
    { id: 'big_win', icon: '💰', name: 'Big Winner', desc: 'Win 10× your bet' },
    { id: 'mega_win', icon: '👑', name: 'Mega Winner', desc: 'Win 100× your bet' },
    { id: 'mult_win', icon: '⚡', name: 'Multiplied', desc: 'Win during a multiplier round' },
    { id: 'mult_10', icon: '🌩️', name: 'Lightning', desc: 'Get a 10× multiplier round' },
    { id: 'bonus_win', icon: '✨', name: 'Bonus Ball', desc: 'Double a win with the bonus ball' },
    { id: 'card_shark', icon: '🃏', name: 'Card Shark', desc: 'Play 20 cards at once' },
    { id: 'high_roller', icon: '💎', name: 'High Roller', desc: 'Reach $1,000 in credits' },
    { id: 'streak_7', icon: '🔥', name: 'Week Streak', desc: 'Collect the daily bonus 7 days in a row' },
    { id: 'streak_30', icon: '🌟', name: 'Month Streak', desc: 'Collect the daily bonus 30 days in a row' },
    { id: 'planner', icon: '⭐', name: 'Planner', desc: 'Save a set of numbers' },
  ];
  const achQueue = [];
  let achShowing = false;
  function unlock(id) {
    if (S.ach[id]) return;
    const t = TROPHIES.find((x) => x.id === id);
    if (!t) return;
    S.ach[id] = today();
    save();
    setTimeout(() => addXp(25), 0);
    achQueue.push(t);
    pumpCelebrations();
  }
  function showTrophy(t) {
    const el = $('#achToast');
    achShowing = true;
    document.body.classList.add('ach-on');
    el.innerHTML = `<span class="ai">${t.icon}</span><div><small>Trophy unlocked!</small><b>${t.name}</b></div>`;
    el.classList.add('show');
    sfx.trophy();
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => { achShowing = false; document.body.classList.remove('ach-on'); pumpCelebrations(); }, 400);
    }, 3000);
  }
  // Show celebrations one at a time: the win first, then level-ups, then trophies.
  let pumpTimer = null;
  function pumpCelebrations() {
    clearTimeout(pumpTimer);
    if (!levelQueue.length && !achQueue.length) return;
    const busy = achShowing || levelShowing || anyOpen()
      || !$('#celebrate').classList.contains('hidden') || $('#winBanner').classList.contains('show');
    const wantLevel = levelQueue.length > 0;
    const wait = busy
      || (wantLevel && drawing && !auto)                              // don't cover a draw she started
      || (!wantLevel && $('#toast').classList.contains('show'));      // same spot on screen
    if (wait) { pumpTimer = setTimeout(pumpCelebrations, 250); return; }
    if (wantLevel) showLevelUp(levelQueue.shift()); else showTrophy(achQueue.shift());
  }
  function checkTrophies({ total, cost, playing, snap }) {
    const st = S.stats;
    unlock('first_game');
    if (total > 0) unlock('first_win');
    if (st.games >= 10) unlock('games_10');
    if (st.games >= 25) unlock('games_25');
    if (st.games >= 100) unlock('games_100');
    if (st.games >= 1000) unlock('games_1000');
    if (st.wins >= 100) unlock('wins_100');
    for (const i of playing) {
      const card = snap[i], r = results[i];
      if (r.hits >= 6) unlock('catch_6');
      if (r.hits >= 8) unlock('catch_8');
      if (card.length === 10 && r.hits === 10) unlock('catch_10');
      if (card.length >= 5 && r.hits === card.length) unlock('sweep');
      if (card.length === 10 && r.hits === 0 && r.win > 0) unlock('zero_win');
      if (r.bonus) unlock('bonus_win');
    }
    if (total >= cost * BIG_MULT) unlock('big_win');
    if (total >= cost * MEGA_MULT) unlock('mega_win');
    if (roundMult > 1 && total > 0) unlock('mult_win');
    if (roundMult >= 10) unlock('mult_10');
    if (playing.length >= 20) unlock('card_shark');
    if (S.balance >= 100000) unlock('high_roller');
  }
  function renderTrophies() {
    const got = TROPHIES.filter((t) => S.ach[t.id]).length;
    $('#trophyCount').textContent = `${got} / ${TROPHIES.length}`;
    $('#trophyList').innerHTML = TROPHIES.map((t) => {
      const d = S.ach[t.id];
      return `<div class="trophy${d ? ' got' : ''}"><div class="ti">${d ? t.icon : '🔒'}</div><b>${t.name}</b><span>${t.desc}</span>${d ? `<small>${niceDate(d)}</small>` : ''}</div>`;
    }).join('');
  }
  $('#trophyBtn').addEventListener('click', () => { renderTrophies(); openSheet('#trophySheet'); });

  // ---------- History ----------
  function renderHistory() {
    const list = $('#historyList');
    if (!S.history.length) { list.innerHTML = '<div class="empty-note">No games yet. Your last 30 games will show up here.</div>'; return; }
    list.innerHTML = S.history.map((g, gi) => {
      const when = new Date(g.t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
      const net = g.win - g.cost;
      const tags = (g.mult > 1 ? `<span class="tag mult">⚡ ${g.mult}×</span>` : '') + (g.cards.some((c) => c.bonus) ? '<span class="tag bonus">✨ Bonus</span>' : '');
      const drawSet = new Set(g.draw);
      const cards = g.cards.map((c) => `
        <div class="h-card${c.win > 0 ? ' won' : ''}">
          <span class="h-cn">Card ${c.n}</span>
          <span class="h-nums">${c.nums.map((n) => `<i class="${drawSet.has(n) ? 'hit' : ''}">${n}</i>`).join('')}</span>
          <span class="h-res">Caught ${c.hits}${c.win > 0 ? ` · <b>${money(c.win)}</b>` : ''}</span>
        </div>`).join('');
      return `<details class="h-game${g.win > 0 ? ' won' : ''}">
        <summary><span class="h-when">${when}</span>${tags}
          <span class="h-sum">Bet ${money(g.cost)} · ${g.win > 0 ? `Won <b>${money(g.win)}</b>` : 'No win'}</span>
          <span class="h-net ${net >= 0 ? 'up' : 'down'}">${net >= 0 ? '+' : '−'}${money(Math.abs(net))}</span></summary>
        <div class="h-draw">${g.draw.slice().sort((a, b) => a - b).map((n) => `<i class="${n === g.bonus ? 'bonus' : ''}">${n}</i>`).join('')}</div>
        ${cards}
      </details>`;
    }).join('');
  }
  $('#historyBtn').addEventListener('click', () => { renderHistory(); openSheet('#historySheet'); });

  // ---------- Daily bonus (grows with the streak) ----------
  function showBonus() {
    if (!bonusAvailable()) return;
    const day = nextStreak(), amt = streakBonus(day);
    let dots = '';
    for (let d = 1; d <= 7; d++) {
      const on = d <= Math.min(day, 7);
      dots += `<div class="sd${on ? ' on' : ''}${d === Math.min(day, 7) ? ' today' : ''}"><b>${d === 7 ? '7+' : d}</b><span>${money(streakBonus(d)).replace('.00', '')}</span></div>`;
    }
    $('#streakDots').innerHTML = dots;
    $('#bonusText').textContent = day > 1
      ? `🔥 ${day}-day streak! Come back tomorrow for ${money(streakBonus(day + 1)).replace('.00', '')}.`
      : (S.streak > 0 ? 'Your streak restarted — come back every day to grow your bonus!' : 'Come back every day to grow your bonus!');
    $('#collectLabel').textContent = `Collect ${money(amt).replace('.00', '')}`;
    $('#bonusModal').classList.remove('hidden');
  }
  $('#bonusBtn').addEventListener('click', showBonus);
  $('#collectBonus').addEventListener('click', () => {
    if (!bonusAvailable()) return $('#bonusModal').classList.add('hidden');
    ensureAudio();
    const day = nextStreak(), amt = streakBonus(day);
    const before = S.balance;
    S.balance += amt; S.lastBonus = today(); S.streak = day;
    save();
    $('#bonusModal').classList.add('hidden');
    animateBalance(before, S.balance);
    renderBonus(); sfx.win(); confetti(60);
    addXp(20);
    if (day >= 7) unlock('streak_7');
    if (day >= 30) unlock('streak_30');
    if (S.balance >= 100000) unlock('high_roller');
    if (!S.seenHelp) {
      S.seenHelp = true; save();
      setTimeout(() => toast('Tap or drag across numbers to pick up to 10', 3500), 900);
    }
  });
  const checkBonus = () => { renderBonus(); if (bonusAvailable() && !drawing) showBonus(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkBonus(); });
  setInterval(renderBonus, 60000);

  // ---------- Secret bonus: tap the KENO logo 7 times quickly ----------
  let secretTaps = 0, secretTimer;
  $('.brand').addEventListener('pointerdown', () => {
    secretTaps++;
    clearTimeout(secretTimer);
    secretTimer = setTimeout(() => { secretTaps = 0; }, 1200); // taps must be under 1.2s apart
    if (secretTaps < 7) return;
    secretTaps = 0;
    ensureAudio();
    const before = S.balance;
    S.balance += BONUS;
    save();
    animateBalance(before, S.balance);
    sfx.win(); confetti(60);
    toast('🤫 Secret bonus! +$100');
  });

  // ---------- Levels & XP ----------
  // What unlocks at each level. t = type, id = which item, v = value for perks.
  const LEVEL_UNLOCKS = {
    2: [{ t: 'sym', id: 'hearts' }],
    3: [{ t: 'bg', id: 'sunset' }],
    4: [{ t: 'sym', id: 'flowers' }],
    5: [{ t: 'spin' }, { t: 'title', name: 'Regular' }],
    6: [{ t: 'bg', id: 'forest' }],
    7: [{ t: 'sym', id: 'cats' }],
    8: [{ t: 'maxbet', v: 2500 }],
    9: [{ t: 'bg', id: 'berry' }],
    10: [{ t: 'spin' }, { t: 'sym', id: 'dogs' }, { t: 'title', name: 'Lucky Star' }, { t: 'badge', id: 'silver' }],
    12: [{ t: 'bg', id: 'midnight' }],
    14: [{ t: 'sym', id: 'lucky' }],
    15: [{ t: 'spin' }, { t: 'bonuscap', v: 30000 }, { t: 'sound', id: 'slots' }],
    17: [{ t: 'bg', id: 'rose' }],
    20: [{ t: 'spin' }, { t: 'sym', id: 'gems' }, { t: 'title', name: 'High Roller' }, { t: 'badge', id: 'gold' }, { t: 'maxbet', v: 5000 }],
    23: [{ t: 'bg', id: 'vegas' }],
    25: [{ t: 'spin' }, { t: 'sym', id: 'butterfly' }, { t: 'multchance', v: 0.18 }],
    30: [{ t: 'spin' }, { t: 'bg', id: 'aurora' }, { t: 'sym', id: 'fireworks' }, { t: 'title', name: 'Keno Queen' }, { t: 'badge', id: 'diamond' }],
    40: [{ t: 'spin' }, { t: 'board', id: 'royal' }, { t: 'bonuscap', v: 40000 }, { t: 'multchance', v: 0.20 }],
    50: [{ t: 'spin' }, { t: 'title', name: 'Legend' }, { t: 'balls', id: 'rainbow' }],
  };
  // XP needed to go from level L to L+1: quick at first, slower later.
  const levelCost = (L) => Math.round(30 + 15 * Math.pow(L - 1, 1.4));
  function levelInfo(xp = S.xp) {
    let L = 1, into = xp, need = levelCost(1);
    while (into >= need) { into -= need; L++; need = levelCost(L); }
    return { level: L, into, need };
  }
  let curLevel = 1;
  const unlocksUpTo = (L) => Object.entries(LEVEL_UNLOCKS).filter(([l]) => +l <= L).flatMap(([, u]) => u);
  function unlockLevel(type, id) {
    for (const [l, us] of Object.entries(LEVEL_UNLOCKS)) if (us.some((u) => u.t === type && u.id === id)) return +l;
    return 1; // not in the path = available from the start
  }
  const isUnlocked = (type, id) => unlockLevel(type, id) <= curLevel;
  const perk = (type, base) => unlocksUpTo(curLevel).filter((u) => u.t === type).reduce((m, u) => Math.max(m, u.v), base);
  maxBet = () => perk('maxbet', BET_MAX);
  bonusCap = () => perk('bonuscap', 25000);
  multChance = () => perk('multchance', MULT_CHANCE);
  const titleFor = (L) => { const t = unlocksUpTo(L).filter((u) => u.t === 'title').pop(); return t ? t.name : 'Beginner'; };
  const tierFor = (L) => { const t = unlocksUpTo(L).filter((u) => u.t === 'badge').pop(); return t ? t.id : 'bronze'; };
  const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function describe(u) {
    switch (u.t) {
      case 'bg': return `🎨 ${BACKGROUNDS.find((b) => b.id === u.id).name} background`;
      case 'sym': { const s = SYMBOLS.find((x) => x.id === u.id); return `${s.pick} ${s.name} markers`; }
      case 'spin': return '🎡 A free Lucky Spin';
      case 'title': return `🏷️ New title: ${u.name}`;
      case 'badge': return `🏅 ${cap1(u.id)} level badge`;
      case 'maxbet': return `💵 Max bet raised to ${money(u.v)}`;
      case 'bonuscap': return `🎁 Daily bonus can grow to ${money(u.v)}`;
      case 'multchance': return `⚡ More multiplier rounds (${Math.round(u.v * 100)}%)`;
      case 'sound': return '🎰 Slot machine win sound';
      case 'board': return '👑 Royal gold board';
      case 'balls': return '🌈 Rainbow balls';
      default: return '';
    }
  }
  const levelGift = (L) => Math.min(200 * L, 5000); // $2 × level, up to $50

  function renderLevel() {
    const i = levelInfo();
    const b = $('#levelBadge');
    b.className = `level-badge tier-${tierFor(i.level)}`;
    b.innerHTML = `<span class="lv">Lv ${i.level}</span><span class="lt">${titleFor(i.level)}</span>` +
      `<span class="lbar"><i style="width:${Math.round((i.into / i.need) * 100)}%"></i></span>`;
  }
  function xpPop(n) {
    const p = document.createElement('span');
    p.className = 'xp-pop'; p.textContent = `+${n} XP`;
    $('.brand-wrap').appendChild(p);
    setTimeout(() => p.remove(), 1600);
  }

  const levelQueue = [];
  let levelShowing = false, luTimer = null;
  function addXp(n) {
    if (!(n > 0)) return;
    const before = curLevel;
    S.xp += n;
    curLevel = levelInfo().level;
    for (let L = before + 1; L <= curLevel; L++) {
      const gift = levelGift(L);
      S.balance += gift;
      const us = LEVEL_UNLOCKS[L] || [];
      S.spins += us.filter((u) => u.t === 'spin').length;
      levelQueue.push({ L, gift, us });
    }
    save();
    renderLevel(); xpPop(n);
    if (curLevel > before) {
      renderBalance(); renderBet(); renderBonus(); renderSpinBtn();
      if (curLevel >= 10) unlock('level_10');
      if (curLevel >= 30) unlock('level_30');
      pumpCelebrations();
    }
  }
  function showLevelUp({ L, gift, us }) {
    levelShowing = true;
    hideToast();
    const el = $('#levelUp');
    el.querySelector('.lu-num').textContent = L;
    el.querySelector('.lu-title').textContent = titleFor(L);
    el.querySelector('.lu-list').innerHTML = us.map((u) => `<li>${describe(u)}</li>`).join('') +
      `<li>💵 Level gift: <b>${money(gift)}</b></li>`;
    $('#luSpin').classList.toggle('hidden', !us.some((u) => u.t === 'spin'));
    el.classList.remove('hidden');
    void el.offsetWidth; el.classList.add('show');
    sfx.levelup(); confetti(90); confetti(30, ['⭐', '🌟', '✨']);
    clearTimeout(luTimer);
    if (auto) luTimer = setTimeout(closeLevelUp, 5000); // don't hold up auto play
  }
  function closeLevelUp() {
    clearTimeout(luTimer);
    const el = $('#levelUp');
    el.classList.remove('show');
    setTimeout(() => { el.classList.add('hidden'); levelShowing = false; pumpCelebrations(); }, 250);
  }
  $('#luClose').addEventListener('click', closeLevelUp);
  $('#luSpin').addEventListener('click', () => { closeLevelUp(); openSpin(); });

  function renderLevelsSheet() {
    const i = levelInfo();
    $('#levelHead').innerHTML = `
      <div class="lh-badge tier-${tierFor(i.level)}"><b>${i.level}</b><span>${titleFor(i.level)}</span></div>
      <div class="lh-info">
        <div class="lh-bar"><i style="width:${Math.round((i.into / i.need) * 100)}%"></i></div>
        <div class="lh-xp">${i.into.toLocaleString()} / ${i.need.toLocaleString()} XP to level ${i.level + 1}</div>
        <div class="lh-how">Earn XP: each game +10 · win +5 · bonus ball +10 · multiplier round +5 · big win +25 · daily bonus +20 · trophy +25</div>
      </div>`;
    $('#levelPath').innerHTML = Object.entries(LEVEL_UNLOCKS).map(([l, us]) => {
      const L = +l, cls = L <= i.level ? 'done' : (L === Object.keys(LEVEL_UNLOCKS).map(Number).find((x) => x > i.level) ? 'next' : '');
      return `<div class="lp-row ${cls}"><div class="lp-lv">${L <= i.level ? '✓' : `Lv ${L}`}</div><div class="lp-items">${us.map((u) => `<span>${describe(u)}</span>`).join('')}</div></div>`;
    }).join('');
  }
  $('#levelBadge').addEventListener('click', () => { renderLevelsSheet(); openSheet('#levelsSheet'); });

  // ---------- Lucky Spin ----------
  const WHEEL = [
    { v: 500, w: 20, c: '#f59e0b' }, { v: 1000, w: 15, c: '#ec4899' }, { v: 750, w: 18, c: '#3b82f6' }, { v: 2000, w: 8, c: '#10b981' },
    { v: 500, w: 20, c: '#8b5cf6' }, { v: 1500, w: 10, c: '#ef4444' }, { v: 5000, w: 2, c: '#facc15' }, { v: 1000, w: 15, c: '#06b6d4' },
  ];
  const SEG = 360 / WHEEL.length;
  let wheelRot = 0, spinning = false;
  (function buildWheel() {
    const w = $('#wheel');
    w.style.background = `conic-gradient(${WHEEL.map((s, i) => `${s.c} ${i * SEG}deg ${(i + 1) * SEG}deg`).join(',')})`;
    w.innerHTML = WHEEL.map((s, i) => `<span>${money(s.v).replace('.00', '')}</span>`).join('');
  })();
  function turnWheel() {
    $('#wheel').style.transform = `rotate(${wheelRot}deg)`;
    // Each label turns back by the same amount, so it always reads the right way up.
    [...$('#wheel').children].forEach((el, i) => {
      const a = i * SEG + SEG / 2;
      el.style.transform = `translate(-50%, -50%) rotate(${a}deg) translateY(-100px) rotate(${-a - wheelRot}deg)`;
    });
  }
  turnWheel();
  function renderSpinBtn() {
    $('#spinTop').classList.toggle('hidden', !S.spins);
    $('#spinNum').textContent = S.spins > 1 ? `×${S.spins}` : '';
  }
  function renderSpinSheet() {
    $('#spinCount').textContent = S.spins ? `You have ${S.spins} free spin${S.spins === 1 ? '' : 's'}!` : 'No spins left — reach the next spin level for more.';
    $('#spinBtn').disabled = spinning || !S.spins;
  }
  function openSpin() { $('#spinResult').textContent = ''; renderSpinSheet(); openSheet('#spinSheet'); }
  $('#spinTop').addEventListener('click', openSpin);
  $('#spinBtn').addEventListener('click', () => {
    if (spinning || !S.spins) return;
    ensureAudio();
    spinning = true; S.spins--; save(); renderSpinBtn(); renderSpinSheet();
    $('#spinResult').textContent = '';
    // Pick the prize by weight, then turn the wheel so it lands under the pointer.
    let r = Math.random() * WHEEL.reduce((a, s) => a + s.w, 0), idx = 0;
    for (; idx < WHEEL.length - 1; idx++) { r -= WHEEL[idx].w; if (r < 0) break; }
    const target = 360 - (idx * SEG + SEG / 2) + (Math.random() - 0.5) * SEG * 0.6;
    wheelRot += 360 * 6 + ((target - (wheelRot % 360)) % 360 + 360) % 360;
    turnWheel();
    for (let k = 0; k < 34; k++) sfx.tick(Math.pow(k / 34, 2.2) * 4);
    setTimeout(() => {
      const prize = WHEEL[idx].v, before = S.balance;
      S.balance += prize; save();
      animateBalance(before, S.balance);
      $('#spinResult').innerHTML = `You won <b>${money(prize)}</b>!`;
      sfx.win(); confetti(prize >= 2000 ? 120 : 60);
      if (prize >= 5000) confetti(60, ['💰', '🪙', '💎']);
      spinning = false; renderSpinSheet();
    }, 4300);
  });

  function enforceLocks() {
    if (!isUnlocked('bg', S.bg)) S.bg = 'ocean';
    if (!isUnlocked('sym', S.sym)) S.sym = 'stars';
    if (!isUnlocked('board', S.boardStyle)) S.boardStyle = 'classic';
    if (!isUnlocked('balls', S.ballStyle)) S.ballStyle = 'classic';
    if (!isUnlocked('sound', S.winSound)) S.winSound = 'classic';
    if (S.bet > maxBet()) S.bet = maxBet();
  }
  function applyLooks() {
    document.body.classList.toggle('board-royal', S.boardStyle === 'royal');
    document.body.classList.toggle('balls-rainbow', S.ballStyle === 'rainbow');
  }

  // ---------- Settings ----------
  function buildSettings() {
    const lockTag = (l) => (l > curLevel ? `<div class="lock">🔒 Level ${l}</div>` : '');
    $('#bgOptions').innerHTML = BACKGROUNDS.map((b) => { const l = unlockLevel('bg', b.id);
      return `<button class="opt${b.id === S.bg ? ' on' : ''}${l > curLevel ? ' locked' : ''}" data-bg="${b.id}" data-lv="${l}"><div class="sw" style="background:${b.css}"></div>${b.name}${lockTag(l)}</button>`; }).join('');
    $('#symOptions').innerHTML = SYMBOLS.map((s) => { const l = unlockLevel('sym', s.id);
      return `<button class="opt${s.id === S.sym ? ' on' : ''}${l > curLevel ? ' locked' : ''}" data-sym="${s.id}" data-lv="${l}"><div class="pair">${s.pick} → ${s.hit}</div>${s.name}${lockTag(l)}</button>`; }).join('');
    const seg = (sel, type, cur, items) => { $(sel).innerHTML = items.map(([v, label]) => { const l = unlockLevel(type, v), lk = l > curLevel;
      return `<button data-v="${v}" data-lv="${l}" class="${cur === v ? 'on' : ''}${lk ? ' locked' : ''}">${lk ? '🔒 ' : ''}${label}${lk ? ` <small>Lv ${l}</small>` : ''}</button>`; }).join(''); };
    seg('#boardOpt', 'board', S.boardStyle, [['classic', 'Classic'], ['royal', 'Royal gold']]);
    seg('#ballOpt', 'balls', S.ballStyle, [['classic', 'Classic'], ['rainbow', 'Rainbow']]);
    seg('#winOpt', 'sound', S.winSound, [['classic', 'Chime'], ['slots', 'Slot machine']]);
    document.querySelectorAll('#speedOpt button').forEach((b) => b.classList.toggle('on', b.dataset.v === S.speed));
    document.querySelectorAll('#soundOpt button').forEach((b) => b.classList.toggle('on', (b.dataset.v === 'on') === S.sound));
    document.querySelectorAll('#textOpt button').forEach((b) => b.classList.toggle('on', +b.dataset.v === S.textSize));
    document.querySelectorAll('#hcOpt button').forEach((b) => b.classList.toggle('on', (b.dataset.v === 'on') === S.showHC));
    const st = S.stats;
    $('#stats').innerHTML =
      `<div>Games played<b>${st.games.toLocaleString()}</b></div>` +
      `<div>Biggest win<b>${money(st.best)}</b></div>` +
      `<div>Total bet<b>${money(st.wagered)}</b></div>` +
      `<div>Total won<b>${money(st.won)}</b></div>` +
      `<div>Games won<b>${st.wins.toLocaleString()}</b></div>` +
      `<div>Daily streak<b>🔥 ${S.streak} day${S.streak === 1 ? '' : 's'}</b></div>` +
      `<div>Level<b>⭐ ${curLevel} · ${titleFor(curLevel)}</b></div>` +
      `<div>Total XP<b>${S.xp.toLocaleString()}</b></div>`;
  }
  $('#settingsBtn').addEventListener('click', () => { buildSettings(); $('#settings').classList.remove('hidden'); });
  $('#closeSettings').addEventListener('click', () => $('#settings').classList.add('hidden'));
  $('#settings').addEventListener('click', (e) => {
    if (e.target.id === 'settings') return $('#settings').classList.add('hidden');
    const bg = e.target.closest('[data-bg]');
    const sy = e.target.closest('[data-sym]');
    const sp = e.target.closest('#speedOpt button');
    const so = e.target.closest('#soundOpt button');
    const tx = e.target.closest('#textOpt button');
    const hc = e.target.closest('#hcOpt button');
    const lockedEl = e.target.closest('.locked');
    if (lockedEl) { toast(`🔒 Unlocks at level ${lockedEl.dataset.lv}`); return; }
    const bo = e.target.closest('#boardOpt button'), ba = e.target.closest('#ballOpt button'), wi = e.target.closest('#winOpt button');
    if (bo) { S.boardStyle = bo.dataset.v; applyLooks(); }
    else if (ba) { S.ballStyle = ba.dataset.v; applyLooks(); }
    else if (wi) { S.winSound = wi.dataset.v; ensureAudio(); sfx.win(); }
    else if (tx) { S.textSize = +tx.dataset.v; applyTextSize(); }
    else if (hc) { S.showHC = hc.dataset.v === 'on'; renderHotCold(); requestAnimationFrame(layout); }
    else if (bg) { S.bg = bg.dataset.bg; applyTheme(); }
    else if (sy) { S.sym = sy.dataset.sym; renderBoard(); }
    else if (sp) S.speed = sp.dataset.v;
    else if (so) { S.sound = so.dataset.v === 'on'; ensureAudio(); sfx.pick(); }
    else return;
    save(); buildSettings();
  });

  // ---------- Misc iOS niceties ----------
  document.addEventListener('pointerdown', ensureAudio, { passive: true });
  document.addEventListener('pointerup', ensureAudio, { passive: true });
  document.addEventListener('touchend', ensureAudio, { passive: true });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());

  const isDev = ['localhost', '127.0.0.1'].includes(location.hostname);
  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !isDev) {
    // Update notice: when a new version finishes downloading, offer a one-tap refresh.
    let hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // The very first install also fires this; only later ones are real updates.
      if (!hadController) { hadController = true; return; }
      $('#updateBar').classList.remove('hidden');
    });
    navigator.serviceWorker.register('sw.js').then((reg) => {
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
  }
  $('#updateBar').addEventListener('click', () => {
    if (drawing) return toast('Finish this game first, then tap to update');
    location.reload();
  });

  // ---------- Start ----------
  if (S.active >= S.numCards) S.active = 0;
  curLevel = levelInfo().level;
  enforceLocks();
  save();
  applyTheme();
  applyLooks();
  applyTextSize();
  renderLevel();
  renderSpinBtn();
  renderAll();
  layout();
  checkBonus();
})();
