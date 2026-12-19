'use strict';
(() => {
  const $ = (s) => document.querySelector(s);

  // ---------- Game data ----------
  // Payout multipliers per $1 bet: PAYTABLE[spotsPicked][numbersCaught]
  const PAYTABLE = {
    1: { 1: 3 },
    2: { 2: 12 },
    3: { 2: 1, 3: 42 },
    4: { 2: 1, 3: 4, 4: 100 },
    5: { 3: 2, 4: 20, 5: 450 },
    6: { 3: 1, 4: 6, 5: 75, 6: 1500 },
    7: { 3: 1, 4: 2, 5: 20, 6: 300, 7: 5000 },
    8: { 4: 2, 5: 12, 6: 100, 7: 1500, 8: 15000 },
    9: { 4: 1, 5: 5, 6: 40, 7: 300, 8: 4000, 9: 25000 },
    10: { 0: 2, 5: 2, 6: 20, 7: 150, 8: 1000, 9: 5000, 10: 100000 },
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
  ];

  const SYMBOLS = [
    { id: 'stars', name: 'Stars', pick: '⭐', hit: '🌟' },
    { id: 'hearts', name: 'Hearts', pick: '❤️', hit: '💖' },
    { id: 'flowers', name: 'Flowers', pick: '🌷', hit: '🌻' },
    { id: 'cats', name: 'Cats', pick: '🐱', hit: '😻' },
    { id: 'dogs', name: 'Dogs', pick: '🐾', hit: '🐶' },
    { id: 'lucky', name: 'Lucky', pick: '🍀', hit: '💰' },
    { id: 'gems', name: 'Gems', pick: '💎', hit: '👑' },
    { id: 'butterfly', name: 'Butterflies', pick: '🦋', hit: '🌈' },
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
    stats: { games: 0, wagered: 0, won: 0, best: 0 },
  });
  function load() {
    const d = defaults();
    try {
      const s = JSON.parse(localStorage.getItem(STORE));
      if (s && typeof s === 'object') {
        const m = Object.assign(d, s);
        m.stats = Object.assign(defaults().stats, s.stats || {});
        if (!Array.isArray(m.cards) || m.cards.length !== 20) m.cards = defaults().cards;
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

  // ---------- Helpers ----------
  const money = (c) => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const sym = () => SYMBOLS.find((s) => s.id === S.sym) || SYMBOLS[0];
  const bgTheme = () => BACKGROUNDS.find((b) => b.id === S.bg) || BACKGROUNDS[0];
  const activeCard = () => S.cards[S.active];
  const bonusAvailable = () => S.lastBonus !== today();
  const playingCards = () => { const a = []; for (let i = 0; i < S.numCards; i++) if (S.cards[i].length) a.push(i); return a; };
  const hitsOn = (card) => card.reduce((k, n) => k + (drawnSet.has(n) ? 1 : 0), 0);
  function randomPicks(count) {
    const pool = Array.from({ length: 80 }, (_, i) => i + 1);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    return pool.slice(0, count).sort((a, b) => a - b);
  }

  let toastTimer;
  function toast(msg, ms = 2200) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }

  // ---------- Sound ----------
  let ac = null;
  function ensureAudio() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } }
    if (ac.state === 'suspended') ac.resume();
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
    win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.14, i * 0.1)),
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
  for (let i = 0; i < DRAW_COUNT; i++) { const b = document.createElement('div'); b.className = 'ball'; strip.appendChild(b); balls.push(b); }

  // ---------- Rendering ----------
  function renderTile(n, pop) {
    const t = tiles[n], p = activeCard().includes(n), d = drawnSet.has(n), h = p && d;
    t.classList.toggle('picked', p && !d);
    t.classList.toggle('drawn', d && !p);
    t.classList.toggle('hit', h);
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
    });
  }

  function renderCardBar() {
    document.body.classList.toggle('single', S.numCards === 1);
    const c = activeCard();
    const title = S.numCards > 1 ? `Card ${S.active + 1} of ${S.numCards}` : 'Your Card';
    let sub = `${c.length} / ${MAX_PICKS} picked`;
    const r = results && results[S.active];
    if (r) sub = r.win > 0 ? `<span class="won">Caught ${r.hits} · won ${money(r.win)}</span>` : `Caught ${r.hits}`;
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
      if (won) cap = money(r.win);
      else if (drawn.length && card.length) cap = `${hitsOn(card)} hit`;
      else cap = card.length ? `${card.length} picks` : 'empty';
      const cls = `mini${i === S.active ? ' active' : ''}${won ? ' won' : ''}${card.length ? '' : ' empty'}`;
      html += `<div class="${cls}" data-i="${i}"><b>${i + 1}</b><span>${cap}</span></div>`;
    }
    wrap.innerHTML = html;
  }

  function renderPaytable() {
    const c = activeCard(), spots = c.length;
    $('#payTitle').textContent = spots ? `· ${spots} spot${spots > 1 ? 's' : ''} · ${money(S.bet)} bet` : '';
    const pt = $('#paytable');
    if (!spots) { pt.innerHTML = '<div class="pt-empty">Pick numbers to see what you can win.</div>'; return; }
    const table = PAYTABLE[spots];
    const hits = drawn.length ? hitsOn(c) : -1;
    pt.innerHTML = Object.keys(table).map(Number).sort((a, b) => b - a)
      .map((k) => `<div class="pt-row${k === hits ? ' hl' : ''}"><span>Catch ${k}</span><b>${money(table[k] * S.bet)}</b></div>`)
      .join('');
  }

  function renderBet() {
    const n = playingCards().length;
    $('#betValue').textContent = money(S.bet);
    $('#totalBet').textContent = `${money(S.bet * n)}` + (S.numCards > 1 ? ` (${n} card${n === 1 ? '' : 's'})` : '');
    $('#betMinus').disabled = drawing || S.bet <= BET_MIN;
    $('#betPlus').disabled = drawing || S.bet >= BET_MAX;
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
    b.textContent = bonusAvailable() ? '🎁 Daily $100' : '✓ Bonus tomorrow';
  }

  function renderControls() {
    const pb = $('#playBtn');
    pb.classList.toggle('auto', auto);
    pb.classList.toggle('busy', drawing && !auto);
    pb.firstChild.textContent = auto ? 'AUTO PLAY' : drawing ? 'DRAWING…' : 'PLAY';
    const sp = $('#autoSpeed');
    sp.classList.toggle('hidden', !auto);
    sp.firstChild.textContent = `${S.autoSpeed}×`;
    document.querySelectorAll('#cardCount button').forEach((b) => {
      b.classList.toggle('on', +b.dataset.n === S.numCards); b.disabled = drawing;
    });
    ['#quickPick', '#qpAll', '#copyAll', '#clearCard'].forEach((s) => { $(s).disabled = drawing; });
  }

  function renderAll() {
    renderBoard(); renderStrip(); renderCardBar(); renderMinis();
    renderPaytable(); renderBet(); renderBalance(); renderBonus(); renderControls();
  }

  // ---------- Theme ----------
  function applyTheme() {
    const b = bgTheme();
    document.documentElement.style.setProperty('--bg', b.css);
    document.documentElement.style.background = b.color;
    document.querySelector('meta[name="theme-color"]').content = b.color;
  }

  // ---------- Sizing ----------
  function layout() {
    const wrap = $('#boardWrap');
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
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
    renderAll();
  }
  function afterPicksChanged() {
    renderCardBar(); renderMinis(); renderPaytable(); renderBet(); renderStrip();
  }

  let drag = null;
  function applyPick(n) {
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
    drag = { mode: activeCard().includes(n) ? 'remove' : 'add', last: n, x: e.clientX, y: e.clientY, warned: false };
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
  const endDrag = () => { if (drag) { drag = null; save(); } };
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
    save(); renderAll();
  });

  $('#quickPick').addEventListener('click', () => {
    clearShownDraw();
    const count = activeCard().length || S.lastQP || 5;
    S.lastQP = count;
    S.cards[S.active] = randomPicks(count);
    sfx.pick(); save(); renderAll();
  });
  $('#qpAll').addEventListener('click', () => {
    clearShownDraw();
    const fallback = activeCard().length || S.lastQP || 5;
    for (let i = 0; i < S.numCards; i++) S.cards[i] = randomPicks(S.cards[i].length || fallback);
    sfx.pick(); save(); renderAll();
    toast(`New quick picks on all ${S.numCards} cards`);
  });
  $('#copyAll').addEventListener('click', () => {
    const src = activeCard();
    if (!src.length) return toast('Pick some numbers on this card first');
    clearShownDraw();
    for (let i = 0; i < S.numCards; i++) S.cards[i] = src.slice();
    save(); renderAll();
    toast(`Copied card ${S.active + 1} to all cards`);
  });
  $('#clearCard').addEventListener('click', () => {
    clearShownDraw();
    S.cards[S.active] = [];
    save(); renderAll();
  });

  // ---------- Bet stepper (hold to repeat) ----------
  function changeBet(d) {
    const nb = Math.min(BET_MAX, Math.max(BET_MIN, S.bet + d));
    if (nb === S.bet) return;
    S.bet = nb; sfx.pick();
    renderBet(); renderPaytable(); save();
  }
  function holdRepeat(btn, fn) {
    let t1, t2;
    const stop = () => { clearTimeout(t1); clearInterval(t2); };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault(); if (btn.disabled) return;
      fn(); stop();
      let speed = 120, ticks = 0;
      t1 = setTimeout(function rep() {
        fn(); ticks++;
        if (ticks === 10) speed = 60;
        if (ticks === 30) speed = 30;
        t1 = setTimeout(rep, speed);
      }, 450);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => btn.addEventListener(ev, stop));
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
      renderBalance(Math.round(from + (to - from) * e));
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
  function showWin(win, winners) {
    const b = $('#winBanner');
    b.innerHTML = `<div class="t">🎉 You won!</div><div class="a">${money(win)}</div>` +
      (S.numCards > 1 ? `<div class="s">${winners} winning card${winners === 1 ? '' : 's'}</div>` : '');
    b.classList.add('show');
    clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.remove('show'), 2800);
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

    drawing = true; drawn = []; drawnSet = new Set(); results = null;
    renderAll();

    const numbers = randomPicks(DRAW_COUNT); // 20 unique numbers (sorted), then shuffle the reveal order
    for (let i = numbers.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [numbers[i], numbers[j]] = [numbers[j], numbers[i]]; }
    const delay = (SPEEDS[S.speed] || SPEEDS.normal) / (auto ? S.autoSpeed : 1);
    const pickedAnywhere = new Set(playing.flatMap((i) => S.cards[i]));

    for (const n of numbers) {
      drawn.push(n); drawnSet.add(n);
      renderTile(n, true);
      renderStrip(); renderCardBar(); renderMinis(); renderPaytable();
      if (pickedAnywhere.has(n)) sfx.hit(); else sfx.ball();
      await sleep(delay);
    }

    results = {};
    let total = 0, winners = 0;
    for (const i of playing) {
      const card = S.cards[i];
      const hits = hitsOn(card);
      const win = (PAYTABLE[card.length][hits] || 0) * bet;
      results[i] = { hits, win };
      total += win; if (win > 0) winners++;
    }
    drawing = false;
    const pre = S.balance;
    S.balance += total;
    S.stats.won += total;
    S.stats.best = Math.max(S.stats.best, total);
    save();
    renderAll();
    renderBalance(pre);

    const mult = total / cost;
    if (total > 0) animateBalance(pre, S.balance);
    if (mult >= MEGA_MULT) {
      stopAuto();
      showCelebration(total, mult, true);
    } else if (mult >= BIG_MULT) {
      showCelebration(total, mult, false);
    } else if (total > 0) {
      showWin(total, winners);
      sfx.win();
      if (mult >= 5) confetti(80);
    } else if (!auto) {
      toast('No luck this time — try again!');
    }
    if (auto) scheduleAuto(mult >= BIG_MULT ? AUTO_WAIT_BIG : AUTO_WAIT / S.autoSpeed);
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
      if (auto) play();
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
    holdTimer = setTimeout(() => { holdTimer = null; playBtn.classList.remove('holding'); startAuto(); }, 700);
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

  // ---------- Daily bonus ----------
  function showBonus() { if (bonusAvailable()) $('#bonusModal').classList.remove('hidden'); }
  $('#bonusBtn').addEventListener('click', showBonus);
  $('#collectBonus').addEventListener('click', () => {
    if (!bonusAvailable()) return $('#bonusModal').classList.add('hidden');
    ensureAudio();
    const before = S.balance;
    S.balance += BONUS; S.lastBonus = today();
    save();
    $('#bonusModal').classList.add('hidden');
    animateBalance(before, S.balance);
    renderBonus(); sfx.win(); confetti(60);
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

  // ---------- Settings ----------
  function buildSettings() {
    $('#bgOptions').innerHTML = BACKGROUNDS.map((b) =>
      `<button class="opt${b.id === S.bg ? ' on' : ''}" data-bg="${b.id}"><div class="sw" style="background:${b.css}"></div>${b.name}</button>`).join('');
    $('#symOptions').innerHTML = SYMBOLS.map((s) =>
      `<button class="opt${s.id === S.sym ? ' on' : ''}" data-sym="${s.id}"><div class="pair">${s.pick} → ${s.hit}</div>${s.name}</button>`).join('');
    document.querySelectorAll('#speedOpt button').forEach((b) => b.classList.toggle('on', b.dataset.v === S.speed));
    document.querySelectorAll('#soundOpt button').forEach((b) => b.classList.toggle('on', (b.dataset.v === 'on') === S.sound));
    const st = S.stats;
    $('#stats').innerHTML =
      `<div>Games played<b>${st.games.toLocaleString()}</b></div>` +
      `<div>Biggest win<b>${money(st.best)}</b></div>` +
      `<div>Total bet<b>${money(st.wagered)}</b></div>` +
      `<div>Total won<b>${money(st.won)}</b></div>`;
  }
  $('#settingsBtn').addEventListener('click', () => { buildSettings(); $('#settings').classList.remove('hidden'); });
  $('#closeSettings').addEventListener('click', () => $('#settings').classList.add('hidden'));
  $('#settings').addEventListener('click', (e) => {
    if (e.target.id === 'settings') return $('#settings').classList.add('hidden');
    const bg = e.target.closest('[data-bg]');
    const sy = e.target.closest('[data-sym]');
    const sp = e.target.closest('#speedOpt button');
    const so = e.target.closest('#soundOpt button');
    if (bg) { S.bg = bg.dataset.bg; applyTheme(); }
    else if (sy) { S.sym = sy.dataset.sym; renderBoard(); }
    else if (sp) S.speed = sp.dataset.v;
    else if (so) { S.sound = so.dataset.v === 'on'; ensureAudio(); sfx.pick(); }
    else return;
    save(); buildSettings();
  });

  // ---------- Misc iOS niceties ----------
  document.addEventListener('pointerdown', ensureAudio, { passive: true });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());

  const isDev = ['localhost', '127.0.0.1'].includes(location.hostname);
  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !isDev) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  // ---------- Start ----------
  if (S.active >= S.numCards) S.active = 0;
  applyTheme();
  renderAll();
  layout();
  checkBonus();
})();
