// Cersei, a small pixel dog who walks along the bottom of the page.
// Poses: walk, sit, lie, sleep. Faces: normal, happy, blink, lick, yawn, look.
// Outfit follows the weather in Los Angeles (Open-Meteo, no key): raincoat when it rains,
// otherwise by temperature, and a suit during weekday work hours.
(() => {
  const S = innerWidth < 600 ? 2 : 2.5;   // screen pixels per sprite pixel
  const W = 32, H = 23;              // sprite grid

  // ---- sprite pieces --------------------------------------------------------
  // k fur · g grey muzzle · w white · p pink · e eye · n nose · x closed eye · m mouth · W teeth
  // t torso / c chest / l upper leg: fur, unless an outfit covers them
  const HEAD = [
    '..k...k......',
    '.kk..kk......',
    '.kpk.kpk.....',
    '.kpk.kpk.....',
    '.kpkkkpk.....',
    '.kkkkkkkk....',
    'kkkkkkkkk....',
    'kkkkkekkkk...',
    'kkkkkkkkwkkk.',
    'kkkkkkkggggkn',
    'ckkkkkggggg..',
    'cckkkkgg.....',
  ];
  const FACES = {
    normal: [],
    blink: [[5, 7, 'x']],
    look: [[5, 7, 'k'], [6, 6, 'e']],
    happy: [[9, 10, 'm'], [10, 10, 'p'], [11, 10, 'p'], [10, 11, 'p'], [11, 11, 'p'], [10, 12, 'p']],
    lick: [[10, 10, 'p'], [11, 10, 'p'], [12, 10, 'p'], [12, 9, 'p'], [11, 11, 'p']],
    yawn: [[4, 7, 'x'], [5, 7, 'x'], [8, 10, 'm'], [9, 10, 'W'], [10, 10, 'm'], [11, 10, 'W'], [12, 10, 'g'],
      [8, 11, 'm'], [9, 11, 'p'], [10, 11, 'p'], [11, 11, 'm'], [9, 12, 'W'], [10, 12, 'p'], [11, 12, 'W']],
    sleep: [[4, 7, 'x'], [5, 7, 'x']],
  };
  const BODIES = {
    walk1: { hx: 19, hy: 3, rows: [
      '', '', '', '', '', '', '', '', '',
      '.kk.............................',
      '..k.............................',
      '..k.............................',
      '..kk.ttttttttttttttcccc.........',
      '...ktttttttttttttttcccc.........',
      '....ttttttttttttttttccc.........',
      '....ttttttttttttttttccc.........',
      '....tttttttttttttttttc..........',
      '.....tttttt.....ttttt...........',
      '.....ll.ll......ll.ll...........',
      '.....kk.kk......kk.kk...........',
      '.....kk.kk......kk.kk...........',
      '.....kk.kk......kk.kk...........',
      '.....ww.ww......ww.ww...........',
      '',
    ] },
    walk2: { hx: 19, hy: 3, rows: [
      '', '', '', '', '', '', '', '', '',
      '..kk............................',
      '..k.............................',
      '..k.............................',
      '..kk.ttttttttttttttcccc.........',
      '...ktttttttttttttttcccc.........',
      '....ttttttttttttttttccc.........',
      '....ttttttttttttttttccc.........',
      '....tttttttttttttttttc..........',
      '....tttttttt....tttttt..........',
      '....ll....ll...ll....ll.........',
      '....kk....kk...kk....kk.........',
      '...kk......kk.kk......kk........',
      '...kk......kk.kk......kk........',
      '...ww......ww.ww......ww........',
      '',
    ] },
    sit: { hx: 16, hy: 0, rows: [
      '', '', '', '', '', '', '', '', '', '', '', '',
      '..............ttcccc............',
      '............ttttcccc............',
      '...........tttttcccc............',
      '..........ttttttcccc............',
      '.........tttttttcllll...........',
      '.........ttttttttllll...........',
      '........tttttttt.kkkk...........',
      '........tttttttt.kkkk...........',
      '...kk...ttttttt..kkkk...........',
      '.kkk....wwwwww...kkkk...........',
      'kk......wwwwww...wwww...........',
    ] },
    lie: { hx: 19, hy: 9, rows: [
      '', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
      '......ttttttttttt...............',
      '....ttttttttttttttt.............',
      '...tttttttttttttttttc...........',
      '..ttttttttttttttttttcc..........',
      'kkttttttttttttttttttcc..........',
      'k...ttttttttttttttlllllllllww...',
      '....wwkk.........kkkkkkkkkkww...',
      '', '',
    ] },
  };
  BODIES.sleep = { ...BODIES.lie, hy: 11 };

  const FUR = { k: '#161616', g: '#9a9a9a', w: '#f4f4f4', p: '#ef8fa4', e: '#4a2a14', n: '#000', x: '#5a5a5a', m: '#8b1e2d', W: '#ffffff' };

  // ---- outfits --------------------------------------------------------------
  const OUTFITS = {
    raincoat: { name: 'raincoat', t: '#facc15', c: '#facc15', l: '#facc15', trim: '#a16207', hat: '#eab308' },
    suit:     { name: 'suit', t: '#1e293b', c: '#ffffff', l: '#1e293b', tie: '#dc2626' },
    tee:      { name: 'T-shirt', t: '#60a5fa', c: '#60a5fa', shades: true },
    shirt:    { name: 'shirt', t: '#bfdbfe', c: '#ffffff', l: '#bfdbfe', buttons: '#93c5fd' },
    stripes:  { name: 'long sleeves', stripe: ['#cbd5e1', '#1e3a8a'] },
    sweater:  { name: 'sweater', t: '#b45309', c: '#b45309', l: '#b45309', knit: '#d97706', scarf: '#dc2626' },
  };
  function clothe(ch, x, y, o, row) {
    if (!'tcl'.includes(ch)) return FUR[ch];
    if (o.stripe) return o.stripe[y % 2];
    if (ch === 'l' && !o.l) return FUR.k;
    if (ch === 'c' && o.tie && x === row.firstC + 1) return o.tie;
    if (ch === 'c' && o.buttons && x === row.firstC + 1 && y % 2) return o.buttons;
    if (o.knit && (x + y) % 3 === 0) return o.knit;
    if (o.trim && row.last) return o.trim;
    return o[ch];
  }

  // ---- compose a frame ------------------------------------------------------
  function frame(pose, face, outfit) {
    const b = BODIES[pose], grid = Array.from({ length: H }, (_, y) => (b.rows[y] || '').padEnd(W, '.').split(''));
    const head = HEAD.map(r => r.split(''));
    while (head.length < 13) head.push('.............'.split(''));
    for (const [x, y, ch] of FACES[face] || []) head[y][x] = ch;
    head.forEach((r, y) => r.forEach((ch, x) => { if (ch !== '.' && grid[b.hy + y] && b.hx + x < W) grid[b.hy + y][b.hx + x] = ch; }));
    // per-row info for trims and ties
    const info = grid.map((r, y) => ({ firstC: r.indexOf('c'), last: !grid[y + 1] || !grid[y + 1].some(ch => 't' === ch) }));
    const px = [];
    grid.forEach((r, y) => r.forEach((ch, x) => { if (ch !== '.') px.push([x, y, clothe(ch, x, y, outfit, info[y])]); }));
    // accessories
    if (outfit.hat) {
      for (let x = -1; x <= 9; x++) px.push([b.hx + x, b.hy + 4, outfit.hat]);
      for (let x = 1; x <= 7; x++) for (let y = 1; y <= 3; y++) px.push([b.hx + x, b.hy + y, outfit.hat]);
    }
    if (outfit.shades && face !== 'sleep' && face !== 'yawn') [[4, 7], [5, 7], [6, 7], [3, 6], [7, 6]].forEach(([x, y]) => px.push([b.hx + x, b.hy + y, '#111']));
    if (outfit.scarf) for (let x = 0; x <= 6; x++) px.push([b.hx + x, b.hy + 11, outfit.scarf]);
    // soft outline around light pixels so white paws and shirts read on a white page
    const seen = new Set(px.map(([x, y]) => x + ',' + y)), line = [];
    const light = c => { const n = parseInt(c.slice(1), 16); return ((n >> 16) + ((n >> 8) & 255) + (n & 255)) / 3 > 200; };
    px.forEach(([x, y, c]) => { if (light(c)) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
      const k = (x + dx) + ',' + (y + dy); if (!seen.has(k) && y + dy < H) { seen.add(k); line.push([x + dx, y + dy, '#c4c4c4']); } }); });
    return line.concat(px);
  }

  // ---- DOM ------------------------------------------------------------------
  const css = `
  .cersei { position: fixed; bottom: 2px; left: 0; z-index: 900; width: ${W * S}px; height: ${H * S}px; cursor: pointer; user-select: none; -webkit-tap-highlight-color: transparent; }
  .cersei canvas { width: 100%; height: 100%; image-rendering: pixelated; display: block; filter: drop-shadow(0 2px 0 rgba(0,0,0,.08)); }
  .cersei .zz { position: absolute; top: -6px; right: 4px; font: 700 11px/1 ui-monospace, Menlo, monospace; color: #94a3b8; opacity: 0; transition: opacity .4s; pointer-events: none; }
  .cersei.sleeping .zz { opacity: 1; animation: zz 2.4s ease-in-out infinite; }
  @keyframes zz { 50% { transform: translate(4px, -6px); } }
  .cersei-say { position: fixed; z-index: 901; max-width: 230px; padding: 10px 12px; border-radius: 12px; background: #fff; border: 1px solid #e5e5e5;
    box-shadow: 0 10px 28px -12px rgba(0,0,0,.3); font: 13px/1.45 -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif; color: #222;
    opacity: 0; transform: translateY(6px); transition: opacity .2s, transform .2s; pointer-events: none; }
  .cersei-say.on { opacity: 1; transform: none; pointer-events: auto; }
  .cersei-say b { font-weight: 600; }
  .cersei-say a { display: inline-block; margin-top: 6px; font-weight: 600; color: #111; text-decoration: none; border-bottom: 1px solid #111; }
  @media print { .cersei, .cersei-say { display: none; } }`;
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css }));
  const el = Object.assign(document.createElement('div'), { className: 'cersei', title: 'Cersei' });
  el.setAttribute('role', 'button'); el.setAttribute('aria-label', 'Cersei the dog. Click her.'); el.tabIndex = 0;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const zz = Object.assign(document.createElement('span'), { className: 'zz', textContent: 'z Z' });
  el.append(cv, zz);
  const say = Object.assign(document.createElement('div'), { className: 'cersei-say' });
  document.body.append(el, say);
  const ctx = cv.getContext('2d');

  // ---- state ----------------------------------------------------------------
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let x = Math.max(8, innerWidth * 0.08), dir = 1, target = x, pose = 'sit', face = 'normal';
  let state = 'sit', until = performance.now() + 2500, step = 0, lastStep = 0, held = 0, outfit = OUTFITS.tee, baseOutfit = OUTFITS.tee;
  let weather = null;

  function draw() {
    const p = state === 'walk' ? (step % 2 ? 'walk2' : 'walk1') : pose;
    ctx.clearRect(0, 0, W, H);
    for (const [px, py, c] of frame(p, face, outfit)) { ctx.fillStyle = c; ctx.fillRect(px, py, 1, 1); }
    el.style.transform = `translateX(${x}px)`;
    cv.style.transform = dir < 0 ? 'scaleX(-1)' : '';
    el.classList.toggle('sleeping', state === 'sleep');
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  function next(now) {
    const r = Math.random();
    if (state === 'sleep') { set('sit', 'yawn', 1400, now); return; }
    if (r < 0.5 && !reduce) {
      target = Math.min(innerWidth - W * S - 8, Math.max(8, x + pick([-1, 1]) * rnd(120, innerWidth * 0.6)));
      dir = target > x ? 1 : -1; state = 'walk'; face = Math.random() < 0.3 ? 'happy' : 'normal'; return;
    }
    if (r < 0.75) set('sit', pick(['normal', 'happy', 'look', 'lick']), rnd(2500, 5000), now);
    else if (r < 0.9) set('lie', pick(['normal', 'happy', 'look']), rnd(4000, 7000), now);
    else { set('sit', 'yawn', 1300, now); setTimeout(() => state === 'sit' && face === 'yawn' && set('sleep', 'sleep', rnd(8000, 14000), performance.now()), 1300); }
    // now and then she changes clothes
    if (Math.random() < 0.12 && baseOutfit !== OUTFITS.raincoat) outfit = pick([baseOutfit, baseOutfit, OUTFITS.tee, OUTFITS.shirt, OUTFITS.stripes, OUTFITS.suit, OUTFITS.sweater]);
  }
  function set(s, f, ms, now) { state = s; pose = s === 'sleep' ? 'sleep' : s; face = f; until = now + ms; }

  let last = performance.now();
  function tick(now) {
    const dt = Math.min(64, now - last); last = now;
    if (state === 'walk') {
      x += dir * 42 * dt / 1000;
      if (now - lastStep > 170) { step++; lastStep = now; }
      if ((dir > 0 && x >= target) || (dir < 0 && x <= target)) { x = target; set('sit', 'normal', rnd(1500, 3500), now); }
    } else if (now > until && now > held) next(now);
    // blink
    if ((face === 'normal' || face === 'look') && Math.random() < 0.006) { const f = face; face = 'blink'; setTimeout(() => { if (face === 'blink') face = f; }, 140); }
    x = Math.min(Math.max(4, x), innerWidth - W * S - 4);
    draw(); placeSay();
    requestAnimationFrame(tick);
  }

  // ---- talking --------------------------------------------------------------
  const clicks = () => +(sessionStorage.getItem('cersei-clicks') || 0);
  function flipTo(side, sel) {
    const btn = document.querySelector(`[data-go="${side}"]`), wait = document.body.dataset.side === side ? 0 : 800;
    if (wait) btn && btn.click();
    setTimeout(() => document.querySelector(sel)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), wait);
  }
  function lines() {
    const w = weather ? `It's ${Math.round(weather.temp)}°F${weather.rain ? ' and raining' : ''} in LA, so today it's the <b>${outfit.name}</b>.` : `Today it's the <b>${outfit.name}</b>. I picked it myself.`;
    return [
      { text: 'Woof! I\'m <b>Cersei</b>. I live with Zoe.', face: 'happy' },
      { text: w, face: 'look' },
      { text: 'Zoe builds finance tools in her spare time. Want to see?', link: ['See her projects', () => flipTo('a', '#projects')], face: 'happy' },
      { text: 'We\'ve driven a lot of miles together. I always get the back seat.', link: ['Our road trips', () => flipTo('b', '#trips-h')], face: 'lick' },
      { text: 'She\'s friendlier on LinkedIn than I am with the mailman.', link: ['Say hi', 'https://www.linkedin.com/in/ziyuli23'], face: 'happy' },
      { text: 'Okay. Nap time.', face: 'yawn', nap: true },
    ];
  }
  let hideT;
  function talk() {
    const n = clicks(); sessionStorage.setItem('cersei-clicks', n + 1);
    const L = lines()[n % 6];
    state = 'sit'; pose = 'sit'; face = L.face; held = performance.now() + 5000; until = held;
    say.innerHTML = `<div>${L.text}</div>`;
    if (L.link) {
      const a = document.createElement('a'); a.textContent = L.link[0] + ' →';
      if (typeof L.link[1] === 'string') { a.href = L.link[1]; a.target = '_blank'; a.rel = 'noopener'; }
      else { a.href = '#'; a.addEventListener('click', e => { e.preventDefault(); L.link[1](); hide(); }); }
      say.appendChild(a);
    }
    say.classList.add('on'); placeSay();
    clearTimeout(hideT); hideT = setTimeout(hide, L.link ? 6500 : 3800);
    if (L.nap) setTimeout(() => { hide(); set('sleep', 'sleep', 12000, performance.now()); held = 0; }, 1500);
  }
  function hide() { say.classList.remove('on'); }
  function placeSay() {
    if (!say.classList.contains('on')) return;
    const w = say.offsetWidth, h = say.offsetHeight;
    say.style.left = Math.min(innerWidth - w - 8, Math.max(8, x + W * S / 2 - w / 2)) + 'px';
    say.style.top = (innerHeight - H * S - h - 12) + 'px';
  }
  el.addEventListener('click', talk);
  el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); talk(); } });

  // ---- weather and wardrobe -------------------------------------------------
  function wardrobe() {
    const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Los_Angeles' }));
    const workHours = now.getDay() > 0 && now.getDay() < 6 && now.getHours() >= 9 && now.getHours() < 17;
    if (weather && weather.rain) return OUTFITS.raincoat;
    if (workHours) return OUTFITS.suit;
    const t = weather ? weather.temp : 70;
    return t >= 80 ? OUTFITS.tee : t >= 68 ? OUTFITS.shirt : t >= 56 ? OUTFITS.stripes : OUTFITS.sweater;
  }
  fetch('https://api.open-meteo.com/v1/forecast?latitude=34.05&longitude=-118.24&current=temperature_2m,weather_code,precipitation&temperature_unit=fahrenheit&timezone=America%2FLos_Angeles')
    .then(r => r.json()).then(d => {
      const c = d.current, code = c.weather_code;
      weather = { temp: c.temperature_2m, rain: c.precipitation > 0 || (code >= 51 && code <= 67) || (code >= 80 && code <= 99) };
    }).catch(() => {}).finally(() => { baseOutfit = outfit = wardrobe(); });
  baseOutfit = outfit = wardrobe();

  // debug / preview hook: ?cersei=raincoat
  const force = new URLSearchParams(location.search).get('cersei');
  if (force && OUTFITS[force]) setTimeout(() => { baseOutfit = outfit = OUTFITS[force]; }, 1500);

  window.__cersei = { frame, OUTFITS, FACES, BODIES, W, H };
  requestAnimationFrame(tick);
})();
