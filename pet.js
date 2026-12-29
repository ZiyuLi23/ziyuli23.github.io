// Cersei, a small pixel dog who lives along the bottom of the page. A desktop pet in the old QQ-pet spirit.
//
//   click          talk (a cycle of lines, some with links)       double-click   a trick, once she likes you
//   drag           pick her up; she falls back down               rub with mouse  pet her (touch: press and hold)
//   bone jar       click to toss a treat, or drag one out         ball           throw it; she fetches it back
//   ··· / M        menu: Dress, Timer, Play, Surprise, Guide, Bed
//
// She follows the mouse with her eyes and chases it if it zooms past, chases the odd butterfly, greets by time of
// day, remembers return visitors and how much they've played (localStorage, this browser only), comments on the
// section you're reading, and dresses by Los Angeles weather (Open-Meteo, no key), the holidays, and the season.
// Preview hooks: ?cersei=<outfit>  ?holiday=xmas|newyear|cny|halloween  ?season=winter|spring|summer|fall
//                ?idle=8  ?timer=5  ?game=8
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
    chew: [[4, 7, 'x'], [5, 7, 'x'], [9, 10, 'm'], [10, 10, 'm'], [11, 10, 'm']],
    yum: [[4, 7, 'x'], [5, 7, 'x'], [10, 10, 'p'], [11, 10, 'p'], [12, 10, 'p'], [12, 9, 'p']],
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

  // a raised paw (shake) and both paws up (beg), drawn from the sit pose
  BODIES.paw = { hx: 16, hy: 0, rows: [
    '', '', '', '', '', '', '', '', '', '', '', '',
    '..............ttcccc............',
    '............ttttcccc............',
    '...........tttttcccc............',
    '..........ttttttcccc............',
    '.........tttttttcllll...........',
    '.........ttttttttlllllkkkww.....',
    '........tttttttt.kk.............',
    '........tttttttt.kk.............',
    '...kk...ttttttt..kk.............',
    '.kkk....wwwwww...kk.............',
    'kk......wwwwww...ww.............',
  ] };
  BODIES.beg = { hx: 16, hy: 0, rows: [
    '', '', '', '', '', '', '', '', '', '', '', '',
    '..............ttcccc............',
    '............ttttccccll..........',
    '...........tttttcccc.kw.........',
    '..........ttttttcccc.kw.........',
    '.........tttttttcccc............',
    '.........ttttttttttt............',
    '........tttttttttttt............',
    '........ttttttttttt.............',
    '...kk...tttttttttt..............',
    '.kkk....wwwwww..................',
    'kk......wwwwww..................',
  ] };

  const FUR = { k: '#161616', g: '#9a9a9a', w: '#f4f4f4', p: '#ef8fa4', e: '#4a2a14', n: '#000', x: '#5a5a5a', m: '#8b1e2d', W: '#ffffff' };

  // ---- outfits and hats -----------------------------------------------------
  const OUTFITS = {
    raincoat: { name: 'raincoat', t: '#facc15', c: '#facc15', l: '#facc15', trim: '#a16207', hat: '#eab308' },
    suit:     { name: 'suit', t: '#1e293b', c: '#ffffff', l: '#1e293b', tie: '#dc2626' },
    tee:      { name: 'T-shirt', t: '#60a5fa', c: '#60a5fa', shades: true },
    shirt:    { name: 'shirt', t: '#bfdbfe', c: '#ffffff', l: '#bfdbfe', buttons: '#93c5fd' },
    stripes:  { name: 'long sleeves', stripe: ['#cbd5e1', '#1e3a8a'] },
    sweater:  { name: 'sweater', t: '#b45309', c: '#b45309', l: '#b45309', knit: '#d97706', scarf: '#dc2626' },
    hoodie:   { name: 'hoodie', t: '#9ca3af', c: '#d1d5db', l: '#9ca3af' },
    cny:      { name: 'New Year jacket', t: '#b91c1c', c: '#b91c1c', l: '#b91c1c', trim: '#facc15', buttons: '#facc15' },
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
  const run = (x0, x1, y, c) => Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y, c]);
  const HATS = {
    santa: [...run(0, 8, 4, '#ffffff'), ...run(1, 7, 3, '#dc2626'), ...run(1, 6, 2, '#dc2626'), ...run(0, 4, 1, '#dc2626'), ...run(-1, 1, 0, '#dc2626'), [-2, 0, '#ffffff'], [-2, 1, '#ffffff']],
    party: [...run(2, 6, 4, '#f59e0b'), ...run(3, 5, 3, '#3b82f6'), ...run(3, 5, 2, '#f59e0b'), [4, 1, '#3b82f6'], [4, 0, '#ef4444']],
    witch: [...run(-1, 9, 4, '#4c1d95'), ...run(2, 6, 3, '#f59e0b'), ...run(3, 5, 2, '#4c1d95'), ...run(3, 4, 1, '#4c1d95'), ...run(1, 3, 0, '#4c1d95')],
    crown: [...run(2, 6, 4, '#eab308'), ...run(2, 6, 3, '#eab308'), [2, 2, '#eab308'], [4, 2, '#eab308'], [6, 2, '#eab308'], [4, 3, '#dc2626']],
  };
  const BANDANA = [...run(0, 6, 11, '#dc2626'), ...run(2, 4, 12, '#dc2626'), [3, 13, '#dc2626']];
  const SEASON_WEAR = {
    winter: [[0, 2, '#e2e8f0'], [1, 1, '#cbd5e1'], [1, 2, '#94a3b8'], [2, 2, '#e2e8f0'], [-1, 3, '#cbd5e1'], [0, 3, '#94a3b8']],
    spring: [[1, 3, '#f9a8d4'], [2, 2, '#fbcfe8'], [2, 3, '#fb7185'], [3, 3, '#f9a8d4'], [2, 4, '#f9a8d4']],
    summer: [[8, 2, '#fde68a'], [9, 1, '#fbbf24'], [10, 2, '#fde68a'], [9, 3, '#fbbf24']],
    fall: [[1, 4, '#d97706'], [2, 3, '#b45309'], [2, 4, '#f59e0b'], [3, 4, '#d97706'], [2, 5, '#92400e']],
  };
  const BOW = [...run(0, 4, 2, '#111'), [2, 1, '#111'], [2, 3, '#111'], [1, 2, '#444'], [3, 2, '#444']];

  // ---- compose a frame ------------------------------------------------------
  // ex: { hat, bandana, ball } extras drawn on top of the outfit
  function frame(pose, face, outfit, ex = {}) {
    const b = BODIES[pose], grid = Array.from({ length: H }, (_, y) => (b.rows[y] || '').padEnd(W, '.').split(''));
    const head = HEAD.map(r => r.split(''));
    while (head.length < 13) head.push('.............'.split(''));
    for (const [x, y, ch] of FACES[face] || []) head[y][x] = ch;
    head.forEach((r, y) => r.forEach((ch, x) => { if (ch !== '.' && grid[b.hy + y] && b.hx + x < W) grid[b.hy + y][b.hx + x] = ch; }));
    const info = grid.map((r, y) => ({ firstC: r.indexOf('c'), last: !grid[y + 1] || !grid[y + 1].some(ch => 't' === ch) }));
    const px = [];
    grid.forEach((r, y) => r.forEach((ch, x) => { if (ch !== '.') px.push([x, y, clothe(ch, x, y, outfit, info[y])]); }));
    const at = list => list.forEach(([x, y, c]) => { if (b.hy + y >= 0 && b.hy + y < H && b.hx + x >= 0 && b.hx + x < W) px.push([b.hx + x, b.hy + y, c]); });
    if (ex.hat) at(HATS[ex.hat]);
    else if (outfit.hat) { at(run(-1, 9, 4, outfit.hat)); for (let y = 1; y <= 3; y++) at(run(1, 7, y, outfit.hat)); }
    if (outfit.shades && face !== 'sleep' && face !== 'yawn' && face !== 'chew' && face !== 'yum') at([[4, 7, '#111'], [5, 7, '#111'], [6, 7, '#111'], [3, 6, '#111'], [7, 6, '#111']]);
    if (outfit.scarf) at(run(0, 6, 11, outfit.scarf));
    else if (ex.bandana) at(BANDANA);
    if (ex.bow) at(BOW);
    if (ex.seasonWear) at(ex.seasonWear);
    if (ex.ball) at([[9, 10, '#bef264'], [10, 10, '#ecfccb'], [11, 10, '#bef264'], [9, 11, '#a3e635'], [10, 11, '#a3e635'], [11, 11, '#a3e635'], [10, 12, '#84cc16']]);
    // soft outline around light pixels so white paws and shirts read on a white page
    const seen = new Set(px.map(([x, y]) => x + ',' + y)), line = [];
    const light = c => { const n = parseInt(c.slice(1), 16); return ((n >> 16) + ((n >> 8) & 255) + (n & 255)) / 3 > 200; };
    px.forEach(([x, y, c]) => { if (light(c)) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
      const k = (x + dx) + ',' + (y + dy); if (!seen.has(k) && y + dy < H) { seen.add(k); line.push([x + dx, y + dy, '#c4c4c4']); } }); });
    return line.concat(px);
  }

  // small pixel sprites (bone, ball, butterfly) with an automatic dark outline
  function pixCanvas(rows, colors, scale, outline) {
    const w = rows[0].length + 2, h = rows.length + 2, c = document.createElement('canvas');
    c.width = w; c.height = h; c.style.width = w * scale + 'px'; c.style.height = h * scale + 'px';
    paint(c, rows, colors, outline); return c;
  }
  function paint(c, rows, colors, outline) {
    const g = c.getContext('2d'), at = (x, y) => (rows[y] || '')[x] || '.';
    g.clearRect(0, 0, c.width, c.height);
    for (let y = -1; y <= rows.length; y++) for (let x = -1; x <= rows[0].length; x++) {
      const ch = at(x, y);
      if (ch !== '.') g.fillStyle = colors[ch];
      else if (outline && [at(x + 1, y), at(x - 1, y), at(x, y + 1), at(x, y - 1)].some(n => n !== '.')) g.fillStyle = outline;
      else continue;
      g.fillRect(x + 1, y + 1, 1, 1);
    }
  }
  const BONE = [['xx.....xx', '.xhhhhhx.', '.xxxxxxx.', 'xx.....xx'], { x: '#e6bf92', h: '#f6dcbc' }, '#8a5a2b'];
  const BALL = [['.ggg.', 'gllgg', 'glggg', 'ggggg', '.ggg.'], { g: '#a3e635', l: '#ecfccb' }, '#4d7c0f'];
  const FLY = [[['oo...oo', 'oookooo', '.ookoo.', 'oo.k.oo'], ['.......', '..oko..', '..oko..', '...k...']], { o: '#f97316', k: '#1f2937' }];

  // ---- storage --------------------------------------------------------------
  const store = s => ({
    get(k, d) { try { const v = s.getItem('cersei-' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { s.setItem('cersei-' + k, JSON.stringify(v)); } catch { } },
  });
  const LS = store(localStorage), SS = store(sessionStorage);
  const params = new URLSearchParams(location.search);

  // ---- time, holidays, visits, friendship -----------------------------------
  function partOfDay() { const h = new Date().getHours(); return h < 5 || h >= 23 ? 'night' : h < 11 ? 'morning' : h < 17 ? 'day' : 'evening'; }
  function holiday(d = new Date()) {
    const m = d.getMonth() + 1, day = d.getDate();
    if (m === 12 && day <= 26) return 'xmas';
    if ((m === 12 && day === 31) || (m === 1 && day <= 2)) return 'newyear';
    const cny = { 2027: '2027-02-06', 2028: '2028-01-26', 2029: '2029-02-13', 2030: '2030-02-03', 2031: '2031-01-23' }[d.getFullYear()];
    if (cny) { const diff = (d - new Date(cny + 'T00:00')) / 864e5; if (diff >= -2 && diff < 8) return 'cny'; }
    if (m === 10 && day >= 24) return 'halloween';
    return null;
  }
  function seasonOf(d = new Date()) {
    const m = d.getMonth() + 1;
    if (m === 12 || m <= 2) return 'winter';
    if (m <= 5) return 'spring';
    if (m <= 8) return 'summer';
    return 'fall';
  }
  const HOL = params.get('holiday') || holiday();
  const SEASON = params.get('season') || seasonOf();

  const LEVELS = [0, 8, 25, 60], NAMES = ['new friend', 'friend', 'buddy', 'best friend'];
  const LEVEL_UP = [, 'We\'re <b>friends</b> now. Double-click me. I know a trick.',
    '<b>Buddies!</b> I learned new tricks. And I got a bandana.', '<b>Best friends.</b> I\'d share my treats with you. Probably.'];
  let love = LS.get('love', 0);
  const level = () => LEVELS.filter(t => love >= t).length - 1;
  function addLove(n) {
    const before = level(); love = Math.round((love + n) * 10) / 10; LS.set('love', love);
    if (level() > before) setTimeout(() => { quip(LEVEL_UP[level()], 4500); hearts(5); }, 2400);
  }
  let visits = LS.get('visits', 0);
  if (!SS.get('counted', false)) { visits++; LS.set('visits', visits); SS.set('counted', true); if (visits > 1) addLove(3); }
  setInterval(() => { if (!document.hidden) addLove(1); }, 120000);   // keeping her company counts too

  // ---- DOM ------------------------------------------------------------------
  const css = `
  .cersei { position: fixed; bottom: 2px; left: 0; z-index: 900; width: ${W * S}px; height: ${H * S}px; cursor: grab; user-select: none; touch-action: none; -webkit-tap-highlight-color: transparent; transform-origin: 60% 10%; }
  .cersei.held { cursor: grabbing; }
  .cersei:focus-visible { outline: 2px solid #111; outline-offset: 2px; }
  .cersei canvas { width: 100%; height: 100%; image-rendering: pixelated; display: block; filter: drop-shadow(0 2px 0 rgba(0,0,0,.08)); }
  .cersei .zz { position: absolute; top: -6px; right: 4px; font: 700 11px/1 ui-monospace, Menlo, monospace; color: #94a3b8; opacity: 0; transition: opacity .4s; pointer-events: none; }
  .cersei.sleeping .zz { opacity: 1; animation: zz 2.4s ease-in-out infinite; }
  @keyframes zz { 50% { transform: translate(4px, -6px); } }
  .cersei-toy { position: fixed; bottom: 8px; z-index: 899; width: 34px; height: 34px; padding: 0; border-radius: 50%; border: 1px solid #e5e5e5; background: #fff;
    display: grid; place-items: center; cursor: grab; opacity: .65; transition: opacity .2s, transform .2s; touch-action: none; -webkit-tap-highlight-color: transparent; }
  .cersei-toy:hover, .cersei-toy:focus-visible { opacity: 1; transform: translateY(-2px); }
  .cersei-toy:focus-visible, .cersei-menu button:focus-visible, .cersei-bed:focus-visible, .cersei-more:focus-visible { outline: 2px solid #111; outline-offset: 2px; }
  .cersei-toy.out canvas { opacity: .2; }
  .cersei-toy canvas, .cersei-item canvas, .cersei-bed canvas { image-rendering: pixelated; display: block; }
  .cersei-item { position: fixed; left: 0; bottom: 2px; z-index: 898; pointer-events: none; transition: opacity .3s; }
  .cersei-item.play { pointer-events: auto; cursor: pointer; z-index: 903; }
  .cersei-heart { position: fixed; z-index: 901; color: #ef8fa4; font: 700 14px/1 sans-serif; pointer-events: none; animation: heart 1.1s ease-out forwards; }
  @keyframes heart { to { transform: translate(var(--dx), -34px) scale(1.3); opacity: 0; } }
  .cersei-say { position: fixed; z-index: 901; max-width: 230px; padding: 10px 12px; border-radius: 12px; background: #fff; border: 1px solid #e5e5e5;
    box-shadow: 0 10px 28px -12px rgba(0,0,0,.3); font: 13px/1.45 -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif; color: #222;
    opacity: 0; transform: translateY(6px); transition: opacity .2s, transform .2s; pointer-events: none; }
  .cersei-say.on { opacity: 1; transform: none; pointer-events: auto; }
  .cersei-say b { font-weight: 600; }
  .cersei-say a { display: inline-block; margin-top: 6px; font-weight: 600; color: #111; text-decoration: none; border-bottom: 1px solid #111; }
  .cersei-more { position: fixed; z-index: 902; width: 28px; height: 28px; padding: 0; border-radius: 50%; border: 1px solid #e5e5e5; background: #fff;
    color: #444; font: 700 13px/1 ui-monospace, Menlo, monospace; cursor: pointer; opacity: .75; }
  .cersei-more:hover, .cersei-more[aria-expanded="true"] { opacity: 1; }
  .cersei-menu { position: fixed; z-index: 902; display: none; flex-wrap: wrap; align-items: center; gap: 4px; max-width: min(640px, calc(100vw - 108px));
    padding: 6px; border-radius: 12px; background: #fff; border: 1px solid #e5e5e5; box-shadow: 0 10px 28px -12px rgba(0,0,0,.3); }
  .cersei-menu button[disabled] { opacity: .45; cursor: default; }
  .cersei-menu.on { display: flex; }
  .cersei-menu button { font: 600 11px/1 -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif; color: #222;
    background: #f6f6f6; border: 1px solid #eee; border-radius: 999px; padding: 6px 8px; cursor: pointer; min-height: 28px; }
  .cersei-menu button:hover { border-color: #bbb; background: #fff; }
  .cersei-menu button.on, .cersei-menu button[aria-pressed="true"] { background: #111; color: #fff; border-color: #111; }
  .cersei-menu .pick { font: 600 11px/1 -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif; color: #111;
    min-width: 52px; text-align: center; padding: 0 2px; }
  .cersei-hud { position: fixed; z-index: 902; display: none; padding: 4px 8px; border-radius: 999px; background: #fff; border: 1px solid #e5e5e5;
    color: #444; font: 600 11px/1 ui-monospace, Menlo, monospace; pointer-events: none; white-space: nowrap; }
  .cersei-hud.on { display: block; }
  .cersei-bed { position: fixed; left: 10px; bottom: 10px; z-index: 900; display: none; align-items: center; gap: 8px;
    padding: 4px 10px 4px 6px; border-radius: 999px; border: 1px solid #e5e5e5; background: #fff; color: #333;
    font: 600 12px/1 -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif; cursor: pointer; }
  .cersei-bed.on { display: inline-flex; }
  body.cersei-away .cersei, body.cersei-away .cersei-toy, body.cersei-away .cersei-say, body.cersei-away .cersei-menu,
  body.cersei-away .cersei-more, body.cersei-away .cersei-item, body.cersei-away .cersei-heart, body.cersei-away .cersei-hud { display: none !important; }
  @media (max-width: 599px) {
    .cersei-say { max-width: min(210px, calc(100vw - 108px)); max-height: 72px; overflow: hidden; font-size: 12px; line-height: 1.35; padding: 6px 8px; }
    .cersei-menu { max-width: calc(100vw - 52px); }
    .cersei-menu button { min-height: 32px; padding: 6px 8px; }
    .cersei-menu .pick { min-width: 46px; }
    .cersei-more { width: 32px; height: 32px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .cersei.sleeping .zz, .cersei-heart { animation: none; }
    .cersei-heart { opacity: 0; }
    .cersei-say, .cersei-toy, .cersei .zz { transition: none; }
  }
  @media print { .cersei, .cersei-say, .cersei-toy, .cersei-item, .cersei-heart, .cersei-menu, .cersei-more, .cersei-bed, .cersei-hud { display: none; } }`;
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css }));
  const el = Object.assign(document.createElement('div'), { className: 'cersei', title: 'Cersei' });
  el.setAttribute('role', 'button'); el.setAttribute('aria-label', 'Cersei the dog. Click to talk, double-click for a trick. Press M for her menu.'); el.tabIndex = 0;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const zz = Object.assign(document.createElement('span'), { className: 'zz', textContent: 'z Z' });
  el.append(cv, zz);
  const say = Object.assign(document.createElement('div'), { className: 'cersei-say' });
  const more = Object.assign(document.createElement('button'), { className: 'cersei-more', type: 'button', textContent: '···', title: 'Cersei menu' });
  more.setAttribute('aria-label', 'Cersei menu'); more.setAttribute('aria-haspopup', 'menu'); more.setAttribute('aria-expanded', 'false');
  const menu = Object.assign(document.createElement('div'), { className: 'cersei-menu' });
  menu.setAttribute('role', 'menu'); menu.setAttribute('aria-label', 'Cersei');
  const hud = Object.assign(document.createElement('div'), { className: 'cersei-hud' });
  hud.setAttribute('aria-live', 'polite');
  const bed = Object.assign(document.createElement('button'), { className: 'cersei-bed', type: 'button', title: 'Wake Cersei' });
  bed.setAttribute('aria-label', 'Wake Cersei');
  document.body.append(el, say, more, menu, hud, bed);
  const ctx = cv.getContext('2d');
  function toy(label, sprite, right) {
    const b = Object.assign(document.createElement('button'), { className: 'cersei-toy', type: 'button', title: label });
    b.setAttribute('aria-label', label); b.style.right = right + 'px';
    b.appendChild(pixCanvas(...sprite.slice(0, 2), 2, sprite[2])); document.body.appendChild(b); return b;
  }
  const jar = toy('Give Cersei a treat', BONE, 10);
  const ballBtn = toy('Throw Cersei a ball', BALL, 50);
  const BED = [['............', '.kkkkkkkkkk.', 'k..........k', 'k.wwwwwwww.k', 'kkkkkkkkkkkk', '.k........k.'], { k: '#161616', w: '#f4f4f4' }, '#9a9a9a'];
  bed.append(pixCanvas(...BED.slice(0, 2), 2, BED[2]), document.createTextNode('Cersei is in bed'));

  // ---- state ----------------------------------------------------------------
  // walk / run (to a treat) / fetch (to the ball) / carry (ball back) / chase (mouse, butterfly)
  // sit / lie / sleep / held / fall / eat / pet / trick
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MOVING = { walk: 42, run: 190, fetch: 200, carry: 70, chase: 160 };
  let x = Math.max(8, innerWidth * 0.08), dir = 1, target = x, pose = 'sit', face = 'normal';
  let state = 'sit', until = performance.now() + 2500, step = 0, lastStep = 0, holdUntil = 0;
  let outfit = OUTFITS.tee, baseOutfit = OUTFITS.tee, weather = null;
  let y = 0, vy = 0, rot = 0, hop = 0, flipY = false, arrive = null, chase = null, trick = null, carrying = false;
  let menuOpen = false, menuMode = 'main', tucked = !!LS.get('away', false), idleNap = false;
  let lastActive = Date.now();
  const IDLE_MS = Math.max(4, +(params.get('idle') || 50)) * 1000;
  const TIMER_SEC = Math.max(3, +(params.get('timer') || 60));
  const GAME_MS = Math.max(4000, +(params.get('game') || 16) * 1000);
  let dressed = LS.get('dress', null), timer = null, game = null, extraPeek = null;
  const wear = () => dressed && OUTFITS[dressed.outfit] ? OUTFITS[dressed.outfit] : null;
  const G = 2600;                                   // gravity, px/s²
  const maxX = () => innerWidth - W * S - 92;       // leave room for the toys
  const clampX = v => Math.min(innerWidth - W * S - 4, Math.max(44, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const free = () => ['walk', 'sit', 'lie', 'sleep'].includes(state);   // doing nothing she'd mind being interrupted from
  const awake = () => free() && state !== 'sleep';
  const mid = () => x + W * S / 2;

  function extras() {
    const acc = dressed && dressed.acc;
    const hat = HOL === 'xmas' ? 'santa' : HOL === 'newyear' ? 'party' : HOL === 'halloween' ? 'witch' : level() >= 3 ? 'crown' : null;
    const seasonOn = acc === 'season' || (!dressed && !HOL);
    const seasonWear = seasonOn && SEASON_WEAR[SEASON];
    const bandana = acc === 'bandana' || (!dressed && level() >= 2 && !outfit.tie);
    return { hat, bandana, bow: acc === 'bow', ball: carrying, seasonWear };
  }
  function draw() {
    const p = state in MOVING ? (step % 2 ? 'walk2' : 'walk1') : pose;
    ctx.clearRect(0, 0, W, H);
    for (const [px, py, c] of frame(p, face, outfit, extras())) { ctx.fillStyle = c; ctx.fillRect(px, py, 1, 1); }
    el.style.transform = `translate(${x}px, ${-(y + hop)}px) rotate(${rot}deg)`;
    cv.style.transform = (flipY ? `translateY(${9 * S}px) scaleY(-1) ` : '') + (dir < 0 ? 'scaleX(-1)' : '');
    el.classList.toggle('sleeping', state === 'sleep');
    placeChrome();
  }
  function set(s, f, ms, now) { state = s; pose = s; face = f; until = now + ms; flipY = false; hop = 0; }
  function walkTo(t, then) { target = clampX(t); dir = target > x ? 1 : -1; state = 'walk'; arrive = then || null; }
  function yawnToSleep(now) {
    set('sit', 'yawn', 1300, now);
    setTimeout(() => state === 'sit' && face === 'yawn' && set('sleep', 'sleep', rnd(9000, 15000), performance.now()), 1300);
  }

  // what she does when nobody is playing with her
  let lastEat = 0, askedAt = 0;
  const loadedAt = Date.now();
  function next(now) {
    if (tucked || menuOpen || timer) { set('sit', timer ? 'happy' : 'normal', 2000, now); return; }
    if (game) { chaseFly(now); return; }
    const r = Math.random(), night = partOfDay() === 'night';
    if (idleNap || Date.now() - lastActive > IDLE_MS) {
      idleNap = true;
      if (state === 'sleep') { set('sleep', 'sleep', rnd(10000, 16000), now); return; }
      yawnToSleep(now); return;
    }
    if (state === 'sleep') { if (night && r < 0.7) set('sleep', 'sleep', rnd(10000, 16000), now); else set('sit', 'yawn', 1400, now); return; }
    if (night && r < 0.55) { yawnToSleep(now); return; }
    if (Date.now() - lastEat < 60000 && r < 0.3) { startTrick('roll', now); return; }   // happy after a snack: a roll on the floor
    if (Date.now() - Math.max(lastEat, loadedAt) > 240000 && Date.now() - askedAt > 180000 && r < 0.35 && !reduce) {
      askedAt = Date.now();   // hungry: go sit by the jar and stare at it
      walkTo(maxX(), n => { dir = 1; set('sit', 'look', 6000, n); quip(pick(['Is that jar… full?', 'I smell bones over there.', 'Not hungry. Just looking at the jar.'])); });
      return;
    }
    if (r < 0.5 && !reduce) { walkTo(Math.min(maxX(), Math.max(8, x + pick([-1, 1]) * rnd(120, innerWidth * 0.6)))); face = Math.random() < 0.3 ? 'happy' : 'normal'; return; }
    if (r < 0.75) set('sit', pick(['normal', 'happy', 'look', 'lick']), rnd(2500, 5000), now);
    else if (r < 0.9) set('lie', pick(['normal', 'happy', 'look']), rnd(4000, 7000), now);
    else yawnToSleep(now);
    // now and then she changes clothes
    if (Math.random() < 0.12 && baseOutfit !== OUTFITS.raincoat && baseOutfit !== OUTFITS.cny)
      outfit = pick([baseOutfit, baseOutfit, OUTFITS.tee, OUTFITS.shirt, OUTFITS.stripes, OUTFITS.suit, OUTFITS.sweater, OUTFITS.hoodie]);
  }

  let last = performance.now();
  function tick(now) {
    const dt = Math.min(64, now - last); last = now;
    if (state in MOVING) {
      if (state === 'chase') {
        target = clampX(chase.get());
        if (now > chase.until || (chase.gone && chase.gone())) endChase(now);
        else hop = chase.hop && Math.abs(target - x) < 30 ? Math.max(0, Math.sin(now / 110)) * 12 : 0;
      }
      if (state === 'fetch') target = ballTarget();
      if (state in MOVING) {
        const d = target - x, stepPx = MOVING[state] * dt / 1000;
        if (state === 'chase' || state === 'walk' || state === 'carry') { if (Math.abs(d) > 4) dir = Math.sign(d); }
        if (now - lastStep > (MOVING[state] > 100 ? 95 : 170)) { if (Math.abs(d) > 0.5) step++; lastStep = now; }
        if (Math.abs(d) <= stepPx || reduce) { x = target; arrived(now); }
        else x += Math.sign(d) * stepPx;
      }
    } else if (state === 'held') {
      rot *= 0.9;
    } else if (state === 'fall') {
      vy += G * dt / 1000; y -= vy * dt / 1000; rot *= 0.85;
      if (y <= 0) { y = 0; vy = 0; rot = 0; land(now); }
    } else if (state === 'eat') {
      face = Math.floor(now / 170) % 2 ? 'chew' : 'normal';
      if (now > until) finishEat(now);
    } else if (state === 'pet') {
      face = 'yum';
      if (now - petHeart > 650) { petHeart = now; hearts(1); }
      if (now > until) endPet(now);
    } else if (state === 'trick') {
      runTrick(now);
    } else {
      followMouse(now);
      if (now > until && now > holdUntil) next(now);
    }
    // things worth dropping everything for
    if (free() || state === 'chase') {
      if (!full() && treats.some(t => t.landed)) { chase = null; goTreat(); }
      else if (ball.out && !carrying) { chase = null; hide(); state = 'fetch'; face = 'happy'; holdUntil = 0; }
    }
    if ((face === 'normal' || face === 'look') && Math.random() < 0.006) { const f = face; face = 'blink'; setTimeout(() => { if (face === 'blink') face = f; }, 140); }
    if (state !== 'held') x = clampX(x);
    tickItems(now, dt);
    tickTimer(); tickGame(now, dt);
    if (!tucked && !menuOpen && !idleNap && !timer && !game && Date.now() - lastActive > IDLE_MS && awake()) {
      idleNap = true; hide(); yawnToSleep(now);
    }
    draw(); placeSay();
    requestAnimationFrame(tick);
  }
  function arrived(now) {
    if (state === 'walk') { const f = arrive; arrive = null; f ? f(now) : set('sit', 'normal', rnd(1500, 3500), now); }
    else if (state === 'run') startEat(now);
    else if (state === 'fetch') { if (ball.rest) pickUp(now); }
    else if (state === 'carry') dropBall(now);
    // chase: stay on target until it moves or the time runs out
  }

  // ---- eyes on the mouse; chase it when it zooms past -----------------------
  const mouse = { x: -1e4, y: 0, t: 0, fastT: 0 };
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const now = performance.now(), dtm = now - mouse.t, d = Math.hypot(e.clientX - mouse.x, e.clientY - mouse.y);
    if (dtm < 60 && d / Math.max(dtm, 1) > 2.4) mouse.fastT = now;
    Object.assign(mouse, { x: e.clientX, y: e.clientY, t: now });
  }, { passive: true });
  let chaseCool = 0;
  function followMouse(now) {
    if ((state !== 'sit' && state !== 'lie') || now - mouse.t > 2500) return;
    const dx = mouse.x - mid(), near = innerHeight - mouse.y < 260, onHer = Math.abs(dx) < W * S / 2 && innerHeight - mouse.y < H * S + 8;
    if (Math.abs(dx) < 380 && Math.abs(dx) > 16) dir = dx > 0 ? 1 : -1;
    if (now - mouse.fastT < 120 && near && !onHer && Math.abs(dx) < 420 && now > chaseCool && !reduce)
      startChase({ get: () => mouse.x - W * S / 2, until: now + 1500 }, now);
  }
  function startChase(c, now) { chase = c; state = 'chase'; face = 'happy'; holdUntil = 0; chaseCool = now + 7000; flipY = false; }
  function endChase(now) { const c = chase; chase = null; hop = 0; set('sit', 'look', rnd(1200, 2200), now); c && c.done && c.done(); }

  // ---- butterflies -----------------------------------------------------------
  let fly = null;
  function spawnFly() {
    setTimeout(spawnFly, rnd(50000, 100000));
    if (fly || game || timer || document.hidden || reduce || tucked || menuOpen || idleNap || !awake()) return;
    const left = Math.random() < 0.5, c = pixCanvas(FLY[0][0], FLY[1], S);
    const e = Object.assign(document.createElement('div'), { className: 'cersei-item' }); e.appendChild(c); document.body.appendChild(e);
    fly = { x: left ? -24 : innerWidth + 24, v: (left ? 1 : -1) * rnd(70, 95), h: rnd(40, 70), t0: performance.now(), e, c };
    startChase({ get: () => fly ? fly.x - W * S / 2 : x, until: performance.now() + 25000, gone: () => !fly, hop: true,
      done: () => Math.random() < 0.4 && quip(pick(['So close.', 'Next time, butterfly.'])) }, performance.now());
  }
  setTimeout(spawnFly, rnd(20000, 40000));
  function tickFly(now, dt) {
    if (!fly) return;
    fly.x += fly.v * dt / 1000;
    if (Math.abs(fly.x - mid()) < 60) fly.h += 30 * dt / 1000;   // stays just out of reach
    const h = fly.h + Math.sin((now - fly.t0) / 280) * 12;
    paint(fly.c, FLY[0][Math.floor(now / 140) % 2], FLY[1]);
    fly.e.style.transform = `translate(${fly.x}px, ${-h}px)`;
    if (fly.x < -40 || fly.x > innerWidth + 40) { fly.e.remove(); fly = null; }
  }

  // ---- talking --------------------------------------------------------------
  function flipTo(side, sel) {
    const btn = document.querySelector(`[data-go="${side}"]`), wait = document.body.dataset.side === side ? 0 : 800;
    if (wait) btn && btn.click();
    setTimeout(() => document.querySelector(sel)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), wait);
  }
  function lines() {
    const night = partOfDay() === 'night';
    const hello = (night ? 'Mm… it\'s late. I\'m <b>Cersei</b>. Shh, Zoe\'s asleep.' : 'Woof! I\'m <b>Cersei</b>. I live with Zoe.')
      + (visits > 1 ? ` Visit #${visits}. You're my <b>${NAMES[level()]}</b>.` : '');
    const w = weather ? `It's ${Math.round(weather.temp)}°F${weather.rain ? ' and raining' : ''} in LA, so today it's the <b>${outfit.name}</b>.` : `Today it's the <b>${outfit.name}</b>. I picked it myself.`;
    return [
      { text: hello, face: night ? 'blink' : 'happy' },
      { text: w, face: 'look' },
      { text: 'Zoe builds finance tools in her spare time. Want to see?', link: ['See her projects', () => flipTo('a', '#projects')], face: 'happy' },
      { text: 'We\'ve driven a lot of miles together. I always get the back seat.', link: ['Our road trips', () => flipTo('b', '#trips-h')], face: 'lick' },
      { text: 'She\'s friendlier on LinkedIn than I am with the mailman.', link: ['Say hi', 'https://www.linkedin.com/in/ziyuli23'], face: 'happy' },
      { text: 'Psst. Rub my head, toss me a bone, or tap ··· if you want to dress me up or play.', face: 'lick' },
      { text: 'Okay. Nap time.', face: 'yawn', nap: true },
    ];
  }
  let hideT;
  function talk() {
    if (tucked) return;
    closeMenu();
    if (state === 'sleep' || idleNap) { idleNap = false; set('sit', 'happy', 1200, performance.now()); }
    if (!free() && state !== 'sit') return;
    const n = SS.get('clicks', 0); SS.set('clicks', n + 1);
    const all = lines(), L = all[n % all.length];
    state = 'sit'; pose = 'sit'; face = L.face; holdUntil = performance.now() + 5000; until = holdUntil;
    say.innerHTML = `<div>${L.text}</div>`;
    if (L.link) {
      const a = document.createElement('a'); a.textContent = L.link[0] + ' →';
      if (typeof L.link[1] === 'string') { a.href = L.link[1]; a.target = '_blank'; a.rel = 'noopener'; }
      else { a.href = '#'; a.addEventListener('click', e => { e.preventDefault(); L.link[1](); hide(); }); }
      say.appendChild(a);
    }
    say.classList.add('on'); placeSay();
    clearTimeout(hideT); hideT = setTimeout(hide, L.link ? 6500 : 3800);
    if (L.nap) setTimeout(() => { if (!free()) return; hide(); set('sleep', 'sleep', 12000, performance.now()); holdUntil = 0; }, 1500);
    addLove(0.3);
  }
  function hide() { say.classList.remove('on'); }
  function quip(text, ms = 2600) {
    if (menuOpen) return;
    say.innerHTML = `<div>${text}</div>`; say.classList.add('on'); placeSay();
    clearTimeout(hideT); hideT = setTimeout(hide, ms);
  }
  function placeSay() {
    if (!say.classList.contains('on')) return;
    const w = say.offsetWidth, h = say.offsetHeight;
    if (innerWidth < 600) {
      const laneTop = innerHeight - 128;
      const dogTop = innerHeight - H * S - 2;
      let left = Math.max(48, mid() + W * S / 2 + 8);
      if (left + w > innerWidth - 8) left = Math.max(48, innerWidth - w - 8);
      if (hud.classList.contains('on')) {
        const hr = hud.getBoundingClientRect();
        if (left + w > hr.left - 4) left = Math.max(48, hr.left - w - 6);
      }
      say.style.left = left + 'px';
      const top = Math.max(laneTop + 4, Math.min(dogTop - h - 4, laneTop + 6));
      say.style.top = top + 'px';
      return;
    }
    say.style.left = Math.min(innerWidth - w - 8, Math.max(44, mid() - w / 2)) + 'px';
    say.style.top = Math.max(8, Math.min(innerHeight - 76 - h - 6, innerHeight - H * S - h - 12 - y - hop)) + 'px';
  }
  function hearts(n = 3) {
    for (let i = 0; i < n; i++) setTimeout(() => {
      const h = Object.assign(document.createElement('span'), { className: 'cersei-heart', textContent: '♥' });
      h.style.left = x + W * S * (dir > 0 ? 0.8 : 0.2) + rnd(-8, 8) + 'px'; h.style.top = innerHeight - H * S - 4 - y + 'px';
      h.style.setProperty('--dx', rnd(-14, 14) + 'px');
      document.body.appendChild(h); setTimeout(() => h.remove(), 1200);
    }, i * 160);
  }

  // one click talks, two quick clicks ask for a trick; ··· or M opens her menu
  let dragged = false, lastClick = 0, clickT;
  el.addEventListener('click', () => {
    if (dragged) { dragged = false; return; }
    noteActive();
    const now = performance.now();
    if (now - lastClick < 320) { clearTimeout(clickT); lastClick = 0; askTrick(now); return; }
    lastClick = now; clickT = setTimeout(talk, 300);
  });
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); talk(); }
    if (e.key === 't') askTrick(performance.now());
    if (e.key === 'm' || e.key === 'M') { e.preventDefault(); toggleMenu(true); }
    if (e.key === 'Escape') closeMenu();
  });

  // ---- pick her up, or pet her ----------------------------------------------
  // Mouse: drag to lift, rub back and forth to pet. Touch: drag to lift, press and hold to pet.
  let drag = null, petDist = 0, petLast = 0, petHeart = 0, petLoveAt = -1e9;
  el.addEventListener('pointerdown', e => {
    if (e.button !== 0 || state === 'fall') return;
    drag = { sx: e.clientX, sy: e.clientY, ox: e.clientX - x, oy: innerHeight - e.clientY - y, moved: false, pet: false };
    el.setPointerCapture(e.pointerId);
    if (e.pointerType !== 'mouse') drag.petT = setTimeout(() => { if (drag && !drag.moved && (free() || state === 'pet')) { drag.pet = true; startPet(performance.now()); } }, 500);
  });
  el.addEventListener('pointermove', e => {
    const now = performance.now();
    if (!drag) {   // hovering: rubbing her counts as petting
      if (e.pointerType !== 'mouse') return;
      petDist = petDist * Math.exp(-(now - petLast) / 500) + Math.hypot(e.movementX, e.movementY); petLast = now;
      if (state === 'pet') until = now + 700;
      else if (petDist > 160 && free()) startPet(now);
      return;
    }
    if (drag.pet) { until = now + 900; return; }
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return;
      clearTimeout(drag.petT); drag.moved = true; hide();
      if (carrying) { carrying = false; Object.assign(ball, { x: mid() - BW / 2, y, vx: 0, vy: 0, rest: false }); ball.e.style.display = ''; }
      state = 'held'; pose = 'walk2'; face = 'look'; holdUntil = 0; flipY = false; hop = 0; chase = null; trick = null; runTreat = null;
      el.classList.add('held');
    }
    const nx = e.clientX - drag.ox;
    rot = Math.max(-28, Math.min(28, rot + (nx - x) * 0.9));
    x = nx; y = Math.min(innerHeight - H * S - 4, Math.max(0, innerHeight - e.clientY - drag.oy));
  });
  const drop = () => {
    if (!drag) return;
    clearTimeout(drag.petT);
    if (drag.moved) { state = 'fall'; vy = 0; face = y > 60 ? 'yawn' : 'look'; }
    if (drag.moved || drag.pet) { dragged = true; setTimeout(() => { dragged = false; }, 60); }
    if (drag.pet) until = performance.now();
    drag = null; el.classList.remove('held');
  };
  el.addEventListener('pointerup', drop);
  el.addEventListener('pointercancel', drop);
  let drops = 0;
  function land(now) {
    set('sit', 'look', rnd(1200, 2000), now);
    if (drops++ % 2 === 0) quip(pick(['Whee!', 'Again! Again!', 'I prefer the floor.', 'Next time, a treat first.', 'Okay, that was fun.']));
  }
  function startPet(now) {
    hide(); pose = state === 'lie' || state === 'sleep' ? 'lie' : 'sit';
    state = 'pet'; face = 'yum'; until = now + 700; holdUntil = 0; petHeart = now;
  }
  function endPet(now) {
    petDist = 0; set('sit', 'happy', 2200, now);
    if (now - petLoveAt > 15000) {
      petLoveAt = now; addLove(2);
      if (Math.random() < 0.5) quip(pick(['More scratches, please.', 'Right behind the ears. Perfect.', 'You\'re good at this.']));
    }
  }

  // ---- tricks ---------------------------------------------------------------
  function askTrick(now) {
    if (!free()) return;
    let name;
    if (HOL === 'cny' && !SS.get('begged', false)) { name = 'beg'; SS.set('begged', true); }
    else if (level() < 1) { set('sit', 'look', 2600, now); quip('We just met. Pet me, or share a treat first?'); return; }
    else {
      const pool = ['paw', 'spin', ...(level() >= 2 ? ['dead', 'roll'] : []), ...(level() >= 3 ? ['beg'] : [])].filter(t => t !== lastTrick);
      name = pick(pool);
    }
    hide(); startTrick(name, now);
  }
  let lastTrick = null;
  function startTrick(name, now) { lastTrick = name; trick = { name, t0: now, d0: dir, said: false }; state = 'trick'; holdUntil = 0; }
  function runTrick(now) {
    const t = now - trick.t0, line = s => { if (!trick.said) { trick.said = true; quip(s, 1900); } };
    switch (trick.name) {
      case 'paw':   // shake
        pose = 'paw'; face = 'happy'; line('Nice to meet you.');
        if (t > 1900) endTrick(now); break;
      case 'spin':
        pose = Math.floor(t / 110) % 2 ? 'walk2' : 'walk1'; face = 'happy';
        dir = Math.floor(t / 220) % 2 ? -trick.d0 : trick.d0; hop = Math.abs(Math.sin(t / 140)) * 8;
        if (t > 1320) endTrick(now); break;
      case 'dead':   // play dead, then not
        pose = 'lie'; face = t < 400 ? 'look' : 'sleep'; flipY = t >= 400;
        if (t > 2500) { endTrick(now); quip('…just kidding!', 1600); } break;
      case 'roll':   // side, back, other side, back
        { const ph = Math.floor(t / 210); pose = 'lie'; face = 'happy'; flipY = ph % 2 === 1; dir = Math.floor((ph + 1) / 2) % 2 ? -trick.d0 : trick.d0; }
        if (t > 1680) { endTrick(now); hearts(2); } break;
      case 'beg':   // both paws up: please, or 作揖 at the New Year
        pose = 'beg'; face = 'happy'; hop = Math.floor(t / 260) % 2 ? 3 : 0;
        line(HOL === 'cny' ? 'Happy New Year! 新年快乐!' : 'Pretty please?');
        if (t > 2300) endTrick(now); break;
      default: endTrick(now);
    }
  }
  function endTrick(now) { trick = null; dir = dir || 1; set('sit', 'happy', rnd(1500, 2500), now); }

  // ---- treats and the ball --------------------------------------------------
  const TW = (BONE[0][0].length + 2) * S, BW = (BALL[0][0].length + 2) * S;
  const treats = [];
  let runTreat = null;
  function item(sprite) {
    const e = Object.assign(document.createElement('div'), { className: 'cersei-item' });
    e.appendChild(pixCanvas(...sprite.slice(0, 2), S, sprite[2])); document.body.appendChild(e); return e;
  }
  const place = o => { o.e.style.transform = `translate(${o.x}px, ${-o.y}px)`; };
  function makeTreat(tx, ty, vx, vup) {
    const t = { x: tx, y: ty, vx, vy: vup, landed: false, held: false, e: item(BONE) };
    treats.push(t); place(t); return t;
  }
  function removeTreat(t) {
    const i = treats.indexOf(t); if (i >= 0) treats.splice(i, 1);
    t.e.style.opacity = 0; setTimeout(() => t.e.remove(), 300);
  }
  // shared physics: falls, bounces off the sides; the ball also bounces and rolls
  function physics(o, dt, w, bouncy) {
    o.vy -= G * dt / 1000; o.x += o.vx * dt / 1000; o.y += o.vy * dt / 1000;
    if (o.x < 4) { o.x = 4; o.vx = -o.vx * 0.5; }
    if (o.x > innerWidth - w - 4) { o.x = innerWidth - w - 4; o.vx = -o.vx * 0.5; }
    if (o.y <= 0) {
      o.y = 0;
      if (bouncy && o.vy < -140) { o.vy = -o.vy * 0.45; o.vx *= 0.8; }
      else { o.vy = 0; o.vx *= bouncy ? Math.max(0, 1 - 2.2 * dt / 1000) : 0; }
      return Math.abs(o.vx) < 6 && o.vy === 0;
    }
    return false;
  }
  function tickItems(now, dt) {
    for (const t of treats) {
      if (t.held || t.landed) continue;
      if (physics(t, dt, TW, false)) { t.landed = true; onLand(t); }
      place(t);
    }
    if (ball.out && !carrying && !ball.rest) { if (physics(ball, dt, BW, true)) ball.rest = true; place(ball); }
    tickFly(now, dt);
  }

  // treats: click the jar to toss one, or drag one out and drop it
  function toss() {
    const r = jar.getBoundingClientRect();
    makeTreat(r.left, innerHeight - r.top, -rnd(160, Math.min(520, innerWidth * 0.6)), rnd(520, 760));
  }
  let jarDrag = null;
  jar.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    e.preventDefault(); jar.setPointerCapture(e.pointerId);
    jarDrag = { sx: e.clientX, sy: e.clientY, t: null };
  });
  jar.addEventListener('pointermove', e => {
    if (!jarDrag) return;
    if (!jarDrag.t) {
      if (Math.hypot(e.clientX - jarDrag.sx, e.clientY - jarDrag.sy) < 6) return;
      jarDrag.t = makeTreat(0, 0, 0, 0); jarDrag.t.held = true;
    }
    const t = jarDrag.t; t.x = e.clientX - TW / 2; t.y = Math.max(0, innerHeight - e.clientY - 3 * S); place(t);
  });
  const jarUp = () => {
    if (!jarDrag) return;
    if (jarDrag.t) { jarDrag.t.held = false; jarDrag.t.vy = 0; } else toss();
    jarDrag = null;
  };
  jar.addEventListener('pointerup', jarUp);
  jar.addEventListener('pointercancel', jarUp);
  jar.addEventListener('click', e => { if (e.detail === 0) toss(); });   // keyboard

  // fullness: five treats in three minutes is enough for a small dog
  const eaten = () => SS.get('treats', []).filter(t => Date.now() - t < 180000);
  const full = () => eaten().length >= 5;
  function onLand(t) {
    if (!full()) return;   // tick() sends her running when she is free
    if (free()) { set('sit', 'look', 3000, performance.now()); dir = t.x > x ? 1 : -1; quip(pick(['I\'m stuffed. Saving that for later.', 'Maybe in a bit. My tummy is full.'])); }
    setTimeout(() => removeTreat(t), 4000);
  }
  // where to stand so her mouth is over something at screen x = cx, facing it
  function mouthAt(cx) { const goRight = cx >= mid(); return { dir: goRight ? 1 : -1, x: clampX(goRight ? cx - 30 * S : cx - 2 * S) }; }
  function goTreat() {
    const t = treats.filter(t => t.landed).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
    const cx = t.x + TW / 2, right = cx - 30 * S, left = cx - 2 * S;
    const goRight = Math.abs(right - x) <= Math.abs(left - x);
    dir = goRight ? 1 : -1; target = clampX(goRight ? right : left);
    hide(); runTreat = t; state = 'run'; face = 'happy'; holdUntil = 0; flipY = false; hop = 0;
  }
  function startEat(now) {
    if (!runTreat || !treats.includes(runTreat)) { set('sit', 'look', 1500, now); return; }
    removeTreat(runTreat); runTreat = null;
    state = 'eat'; pose = 'lie'; until = now + 1500;
  }
  function finishEat(now) {
    const list = eaten(); list.push(Date.now()); SS.set('treats', list); lastEat = Date.now();
    set('sit', 'yum', 2200, now); hearts(); addLove(2);
    const n = list.length;
    if (n === 1) quip('Thank you! That was a good one.');
    else if (n === 4) quip('One more and I\'ll need a nap.');
    else if (n >= 5) {
      quip('So full. Nap time.'); setTimeout(() => free() && set('sleep', 'sleep', 14000, performance.now()), 2300);
      setTimeout(() => treats.filter(t => t.landed).forEach(removeTreat), 4000);
    }
  }

  // the ball: throw it, she brings it back to the corner
  const ball = { out: false, rest: false, x: 0, y: 0, vx: 0, vy: 0, e: item(BALL) };
  ball.e.style.display = 'none';
  function throwBall() {
    if (ball.out) return;
    const r = ballBtn.getBoundingClientRect();
    Object.assign(ball, { out: true, rest: false, x: r.left, y: innerHeight - r.top, vx: -rnd(320, Math.min(820, innerWidth * 0.9)), vy: rnd(380, 600) });
    ball.e.style.display = ''; ballBtn.classList.add('out'); place(ball);
  }
  ballBtn.addEventListener('click', throwBall);
  function ballTarget() { const m = mouthAt(ball.x + BW / 2); dir = m.dir; return m.x; }
  function pickUp(now) {
    carrying = true; ball.e.style.display = 'none';
    state = 'carry'; face = 'happy'; target = maxX(); dir = target >= x ? 1 : -1;
  }
  function dropBall(now) {
    carrying = false; ball.out = false; ballBtn.classList.remove('out');
    dir = 1; set('sit', 'happy', 2500, now); addLove(1);
    if (Math.random() < 0.6) quip(pick(['Again?', 'Throw it again!', 'Got it!']), 2000);
  }

  // ---- menu, guide, bed, idle ----------------------------------------------
  const MAIN_ACTS = [
    ['dress', 'Dress'], ['timer', 'Timer'], ['play', 'Play'],
    ['surprise', 'Surprise'], ['guide', 'Guide'], ['bed', 'Bed'],
  ];
  const OUTFIT_KEYS = ['tee', 'shirt', 'stripes', 'suit', 'sweater', 'hoodie', 'raincoat'];
  const OUTFIT_LABEL = { tee: 'Tee', shirt: 'Shirt', stripes: 'Stripes', suit: 'Suit', sweater: 'Sweater', hoodie: 'Hoodie', raincoat: 'Rain' };
  const TIMER_ACTS = [['t1', '1 min'], ['t5', '5 min'], ['t25', '25 min'], ['tstop', 'Stop'], ['back', 'Back']];
  const DEMOS = [
    ['Forecast Copilot', '/forecast-copilot/'], ['Inference Margin', '/inference-margin/'],
    ['Accrual Detective', '/accrual-detective/'], ['Headcount & AOP', '/headcount-aop/'],
    ['Earned Value', '/evm-dashboard/'], ['Schedule Risk', '/schedule-risk/'],
    ['Variance Notes', '/variance-notes/'], ['Kitchen-Table Finance', '/kitchen-table-finance/'],
    ['Cost of Hydrogen', '/hydrogen-lcoh/'],
  ];
  function guideActs() {
    const side = document.body.dataset.side;
    return side === 'b'
      ? [['places', 'Places'], ['trips', 'Trips'], ['contact', 'Contact'], ['sidea', 'Side A'], ['top', 'Top'], ['back', 'Back']]
      : [['projects', 'Projects'], ['contact', 'Contact'], ['sideb', 'Side B'], ['top', 'Top'], ['back', 'Back']];
  }
  function pageScroller() { return document.documentElement.classList.contains('js') ? document.querySelector('.stage') : window; }
  function scrollPage(top) {
    pageScroller().scrollTo({ top: Math.max(0, top), behavior: reduce ? 'auto' : 'smooth' });
  }
  function scrollToNode(node) {
    if (!node) return;
    const stage = document.querySelector('.stage');
    const scroller = pageScroller();
    const origin = scroller === window ? 0 : stage.getBoundingClientRect().top;
    const yNow = scroller === window ? window.scrollY : stage.scrollTop;
    scrollPage(node.getBoundingClientRect().top - origin + yNow - 88);
  }
  function goSide(side, sel) {
    const btn = document.querySelector(`.seg [data-go="${side}"]`);
    const wait = document.body.dataset.side === side ? 0 : 800;
    if (wait) btn && btn.click();
    setTimeout(() => sel ? scrollToNode(document.querySelector(sel)) : scrollPage(0), wait);
  }
  function extraChoices() {
    const list = [['season', 'Season'], ['bow', 'Bow']];
    list.push(level() >= 2 ? ['bandana', 'Bandana'] : ['bandana', 'Later']);
    list.push(['none', 'None']);
    return list;
  }
  function shownOutfit() {
    if (dressed && OUTFIT_LABEL[dressed.outfit]) return OUTFIT_LABEL[dressed.outfit];
    return OUTFIT_LABEL[outfitKey()] || outfit.name;
  }
  function shownExtra() {
    if (extraPeek) return extraPeek;
    const acc = dressed ? (dressed.acc || 'none') : (level() >= 2 && !outfit.tie ? 'bandana' : (HOL ? 'none' : 'season'));
    const hit = extraChoices().find(([id]) => id === acc);
    return hit ? hit[1] : 'None';
  }
  function addBtn(id, label, extra) {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'menuitem'); b.dataset.act = id; b.textContent = label;
    if (extra) extra(b);
    menu.appendChild(b);
    return b;
  }
  function addPick(text, label) {
    const s = document.createElement('span');
    s.className = 'pick'; s.textContent = text; s.setAttribute('aria-label', label);
    menu.appendChild(s);
  }
  function renderMenu(focusAct) {
    menu.innerHTML = '';
    if (menuMode === 'dress') {
      addBtn('out-prev', '◀', b => b.setAttribute('aria-label', 'Previous outfit'));
      addPick(shownOutfit(), 'Outfit ' + shownOutfit());
      addBtn('out-next', '▶', b => b.setAttribute('aria-label', 'Next outfit'));
      addBtn('acc-prev', '◀', b => b.setAttribute('aria-label', 'Previous extra'));
      addPick(shownExtra(), 'Extra ' + shownExtra());
      addBtn('acc-next', '▶', b => b.setAttribute('aria-label', 'Next extra'));
      addBtn('auto', 'Auto', b => { b.setAttribute('aria-pressed', dressed ? 'false' : 'true'); if (!dressed) b.classList.add('on'); });
      addBtn('back', 'Back');
    } else {
      const acts = menuMode === 'guide' ? guideActs()
        : menuMode === 'timer' ? TIMER_ACTS
        : MAIN_ACTS;
      acts.forEach(([id, label]) => addBtn(id, label));
    }
    if (focusAct) menu.querySelector(`[data-act="${focusAct}"]`)?.focus();
  }
  function openMenu(focusFirst) {
    if (tucked) return;
    hide();
    menuOpen = true; menuMode = 'main'; idleNap = false;
    renderMenu();
    menu.classList.add('on');
    more.setAttribute('aria-expanded', 'true');
    el.setAttribute('aria-expanded', 'true');
    if (state === 'sleep' || free()) set('sit', 'look', 20000, performance.now());
    holdUntil = performance.now() + 20000;
    placeChrome();
    if (focusFirst) menu.querySelector('button')?.focus();
  }
  function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false; menu.classList.remove('on');
    more.setAttribute('aria-expanded', 'false');
    el.setAttribute('aria-expanded', 'false');
    holdUntil = 0;
  }
  function toggleMenu(focusFirst) { menuOpen ? closeMenu() : openMenu(focusFirst); }
  function doAct(id) {
    noteActive();
    if (id === 'guide' || id === 'dress' || id === 'timer') { extraPeek = null; menuMode = id; renderMenu(); placeChrome(); menu.querySelector('button')?.focus(); return; }
    if (id === 'back') { menuMode = 'main'; renderMenu(); placeChrome(); menu.querySelector('button')?.focus(); return; }
    if (id === 'out-prev' || id === 'out-next') { cycleOutfit(id === 'out-next' ? 1 : -1); renderMenu(id); placeChrome(); return; }
    if (id === 'acc-prev' || id === 'acc-next') { cycleExtra(id === 'acc-next' ? 1 : -1); renderMenu(id); placeChrome(); return; }
    if (id === 'auto') { extraPeek = null; applyDress('auto'); renderMenu('auto'); placeChrome(); return; }
    closeMenu();
    if (id === 'play') { startGame(); return; }
    if (id === 'surprise') { surprise(); return; }
    if (id === 't1') { startTimer(params.get('timer') ? TIMER_SEC : 60); return; }
    if (id === 't5') { startTimer(params.get('timer') ? TIMER_SEC : 300); return; }
    if (id === 't25') { startTimer(params.get('timer') ? TIMER_SEC : 1500); return; }
    if (id === 'tstop') { stopTimer(false); return; }
    if (id === 'top') { scrollPage(0); quip('Back to the top.', 1600); return; }
    if (id === 'bed') { tuckAway(); return; }
    if (id === 'projects') { goSide('a', '#projects'); quip('Projects. I checked the buttons.', 2000); return; }
    if (id === 'places') { goSide('b', '#places'); quip('Tiny places. Drag to turn them.', 2000); return; }
    if (id === 'trips') { goSide('b', '#trips-h'); quip('Road trips. I rode in the back.', 2000); return; }
    if (id === 'contact') { goSide('a', '.hero-a'); quip('Her email is up top.', 2000); return; }
    if (id === 'sideb') { goSide('b'); quip('Side B. The fun one.', 1800); return; }
    if (id === 'sidea') { goSide('a'); quip('Side A. Quiet paws.', 1800); return; }
  }
  function keptAcc(outfitId) {
    if (dressed) return dressed.acc || 'none';
    if (level() >= 2 && !(OUTFITS[outfitId] && OUTFITS[outfitId].tie)) return 'bandana';
    return HOL ? 'none' : 'season';
  }
  function applyDress(id) {
    extraPeek = null;
    if (id === 'auto') { dressed = null; LS.set('dress', null); }
    else if (id.startsWith('acc-')) {
      const acc = id.slice(4);
      if (acc === 'bandana' && level() < 2) return;
      dressed = { outfit: (dressed && dressed.outfit) || outfitKey(), acc };
      LS.set('dress', dressed);
    } else {
      dressed = { outfit: id, acc: keptAcc(id) };
      LS.set('dress', dressed);
    }
    outfit = baseOutfit = wear() || wardrobe();
  }
  function cycleOutfit(step) {
    extraPeek = null;
    const cur = dressed && OUTFIT_KEYS.includes(dressed.outfit) ? dressed.outfit : outfitKey();
    const i = Math.max(0, OUTFIT_KEYS.indexOf(cur));
    applyDress(OUTFIT_KEYS[(i + step + OUTFIT_KEYS.length) % OUTFIT_KEYS.length]);
  }
  function cycleExtra(step) {
    const keys = extraChoices().map(([id]) => id);
    const cur = extraPeek === 'Later' ? 'bandana' : dressed ? (dressed.acc || 'none') : (level() >= 2 && !outfit.tie ? 'bandana' : (HOL ? 'none' : 'season'));
    let i = keys.indexOf(cur);
    if (i < 0) i = 0;
    i = (i + step + keys.length) % keys.length;
    if (keys[i] === 'bandana' && level() < 2) { extraPeek = 'Later'; return; }
    extraPeek = null;
    applyDress('acc-' + keys[i]);
  }
  function outfitKey() {
    return Object.keys(OUTFITS).find(k => OUTFITS[k] === outfit) || 'tee';
  }
  function surprise() {
    const [name, href] = pick(DEMOS);
    quip(`Surprise: <b>${name}</b>.`, 1400);
    setTimeout(() => { location.href = href; }, reduce ? 0 : 700);
  }
  function fmtLeft(sec) {
    const m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + String(s).padStart(2, '0');
  }
  function showHud(text) {
    hud.textContent = text;
    hud.classList.add('on');
    placeChrome();
  }
  function hideHud() { hud.classList.remove('on'); hud.textContent = ''; }
  function startTimer(sec) {
    stopTimer(true);
    endGame(true);
    timer = { end: Date.now() + sec * 1000 };
    set('sit', 'happy', sec * 1000 + 2000, performance.now());
    holdUntil = performance.now() + sec * 1000 + 2000;
    showHud(fmtLeft(sec));
    quip(sec >= 120 ? 'I\'ll sit with you. Focus.' : 'One quiet minute. I\'ll sit.', 1800);
  }
  function stopTimer(silent) {
    if (!timer) return;
    timer = null; holdUntil = 0; hideHud();
    if (!silent) quip('Timer off. Stretch.', 1600);
  }
  function tickTimer() {
    if (!timer) return;
    const left = Math.ceil((timer.end - Date.now()) / 1000);
    if (left <= 0) {
      timer = null; holdUntil = 0; hideHud();
      set('sit', 'happy', 2800, performance.now());
      hearts(4); quip('Time! You did it. Good sit.', 2800);
      return;
    }
    showHud(fmtLeft(left));
    if (free()) { state = 'sit'; pose = 'sit'; face = 'happy'; }
  }
  function chaseFly(now) {
    if (!game) return;
    if (state === 'chase' && chase) { chase.until = game.until; return; }
    startChase({
      get: () => game ? game.x - W * S / 2 : x,
      until: game.until, gone: () => !game, hop: !reduce,
    }, now);
  }
  function placeGameFly() {
    if (!game) return;
    const lane = innerWidth < 600 ? 128 : 76;
    const h = 18 + Math.sin((performance.now() - game.t0) / 240) * 8;
    paint(game.c, FLY[0][Math.floor(performance.now() / 140) % 2], FLY[1]);
    game.e.style.bottom = Math.min(lane - 28, Math.max(8, h)) + 'px';
    game.e.style.transform = `translate(${game.x}px, 0)`;
  }
  function spawnGameFly() {
    if (game && game.e) game.e.remove();
    const c = pixCanvas(FLY[0][0], FLY[1], S);
    const e = Object.assign(document.createElement('div'), { className: 'cersei-item play' });
    e.appendChild(c); e.setAttribute('role', 'button'); e.tabIndex = 0;
    e.setAttribute('aria-label', 'Catch the butterfly');
    document.body.appendChild(e);
    const fromLeft = Math.random() < 0.5;
    const flyState = {
      x: fromLeft ? 56 : Math.max(80, innerWidth - 140),
      v: (fromLeft ? 1 : -1) * (reduce ? 48 : 92),
      t0: performance.now(), e, c,
    };
    const catchIt = () => {
      if (!game || game.e !== e) return;
      game.score++;
      LS.set('catch', game.score);
      hearts(1);
      spawnGameFly();
      updateGameHud();
      chaseFly(performance.now());
    };
    e.addEventListener('click', catchIt);
    e.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); catchIt(); } });
    if (game) Object.assign(game, flyState);
    else game = flyState;
    placeGameFly();
  }
  function updateGameHud() {
    if (!game) return;
    const left = Math.max(0, Math.ceil((game.until - performance.now()) / 1000));
    const best = Math.max(LS.get('best', 0), game.score);
    showHud(left + 's · ' + game.score + ' · best ' + best);
  }
  function startGame() {
    endGame(true);
    stopTimer(true);
    hide(); closeMenu();
    game = { score: 0, until: performance.now() + GAME_MS, x: 56, v: 92, t0: performance.now(), e: null, c: null };
    spawnGameFly();
    updateGameHud();
    quip('Catch the butterfly. Tap it.', 1600);
    chaseFly(performance.now());
  }
  function endGame(silent) {
    if (!game) return;
    if (game.e) game.e.remove();
    const score = game.score || 0;
    game = null; chase = null; hop = 0; hideHud();
    if (state === 'chase') set('sit', 'happy', 1800, performance.now());
    if (!silent) {
      const best = Math.max(LS.get('best', 0), score);
      LS.set('best', best);
      quip(`Round over. ${score} caught. Best ${best}.`, 2400);
    }
  }
  function tickGame(now, dt) {
    if (!game) return;
    game.x += game.v * dt / 1000;
    if (game.x > innerWidth - 40) game.v = -Math.abs(game.v);
    if (game.x < 48) game.v = Math.abs(game.v);
    placeGameFly();
    updateGameHud();
    if (state !== 'chase' && !tucked) chaseFly(now);
    if (now > game.until) endGame(false);
  }
  function bark(line) {
    if (tucked || menuOpen) return;
    face = 'happy'; quip(line, 1800);
  }
  function placeBeside(node, w, h) {
    const mobile = innerWidth < 600;
    const lane = mobile ? 128 : 76;
    const laneTop = innerHeight - lane;
    if (mobile) {
      const left = node === hud ? Math.max(46, innerWidth - w - 8) : 46;
      node.style.left = left + 'px';
      node.style.top = (laneTop + 4) + 'px';
      return;
    }
    const moreR = 42, toyL = innerWidth - 96, gap = 10;
    const dogL = x, dogR = x + W * S;
    const rightSpace = toyL - (dogR + gap);
    const leftSpace = dogL - gap - moreR;
    let left;
    if (rightSpace >= w) left = dogR + gap;
    else if (leftSpace >= w) left = dogL - gap - w;
    else left = rightSpace >= leftSpace ? Math.min(Math.max(moreR, dogR + gap), toyL - w) : Math.max(moreR, Math.min(dogL - gap - w, toyL - w));
    left = Math.max(moreR, Math.min(left, toyL - w));
    node.style.left = left + 'px';
    node.style.top = Math.max(laneTop + 8, innerHeight - h - 16) + 'px';
  }
  function placeChrome() {
    if (tucked) return;
    const mobile = innerWidth < 600;
    const lane = mobile ? 128 : 76;
    const laneTop = innerHeight - lane;
    more.style.left = '8px';
    more.style.top = (mobile ? laneTop + 6 : innerHeight - 36) + 'px';
    more.style.bottom = 'auto';
    if (hud.classList.contains('on')) placeBeside(hud, hud.offsetWidth, hud.offsetHeight);
    if (!menuOpen) return;
    placeBeside(menu, menu.offsetWidth, menu.offsetHeight);
  }
  function tuckAway() {
    closeMenu(); hide();
    endGame(true); stopTimer(true);
    tucked = true; LS.set('away', true);
    document.body.classList.add('cersei-away');
    bed.classList.add('on');
    if (fly) { fly.e.remove(); fly = null; }
    treats.splice(0).forEach(t => t.e.remove());
    ball.out = false; carrying = false; ball.e.style.display = 'none'; ballBtn.classList.remove('out');
    bed.focus();
  }
  function wakeUp() {
    tucked = false; LS.set('away', false);
    document.body.classList.remove('cersei-away');
    bed.classList.remove('on');
    idleNap = false; lastActive = Date.now();
    set('sit', 'happy', 2200, performance.now());
    quip('I\'m back.', 1800);
    el.focus();
  }
  function noteActive() {
    lastActive = Date.now();
    if (!idleNap || tucked) return;
    idleNap = false;
    if (state === 'sleep' || face === 'yawn') {
      set('sit', 'happy', 1600, performance.now());
      if (!SS.get('idlewake', false)) { SS.set('idlewake', true); quip('I\'m up.', 1400); }
    }
  }
  more.addEventListener('click', e => { e.stopPropagation(); noteActive(); toggleMenu(false); });
  menu.addEventListener('click', e => { const b = e.target.closest('button'); if (b) doAct(b.dataset.act); });
  menu.addEventListener('keydown', e => {
    const items = [...menu.querySelectorAll('button')];
    const i = items.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); closeMenu(); el.focus(); }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
  });
  bed.addEventListener('click', wakeUp);
  addEventListener('pointerdown', e => {
    noteActive();
    if (menuOpen && !menu.contains(e.target) && !more.contains(e.target) && !el.contains(e.target)) closeMenu();
  }, { passive: true });
  addEventListener('keydown', noteActive, { passive: true });
  addEventListener('wheel', noteActive, { passive: true });
  document.querySelector('.stage')?.addEventListener('scroll', noteActive, { passive: true });
  addEventListener('scroll', noteActive, { passive: true });
  if (tucked) { document.body.classList.add('cersei-away'); bed.classList.add('on'); }

  // ---- what you're reading --------------------------------------------------
  const SECTION_SAY = {
    Experience: 'Lots of dates. I counted the snack breaks.',
    Education: 'School pages. I like the quiet ones.',
    Projects: 'Zoe built these. I tested every button. With my nose.',
    Tools: 'So many tools. None of them throw a ball.',
    Places: 'Tiny places. I like the ones with grass.',
    'Road trips': 'I was in the back seat for every one of these.',
    'Little tools': 'House math. I already know sit, and that is enough.',
  };
  const seenSpots = SS.get('seen', {});
  function sectionVisible(node) {
    const stage = document.querySelector('.stage');
    if (!stage || node.offsetParent === null) return false;
    const r = node.getBoundingClientRect(), s = stage.getBoundingClientRect();
    return r.bottom > s.top + 40 && r.top < s.bottom - s.height * 0.35;
  }
  function maybeRemark(node) {
    const key = node.id || node.textContent.trim();
    const line = SECTION_SAY[key] || SECTION_SAY[node.textContent.trim()];
    if (!line || seenSpots[key] || tucked || !sectionVisible(node)) return;
    if (menuOpen || !awake() || say.classList.contains('on')) {
      setTimeout(() => maybeRemark(node), 900);
      return;
    }
    seenSpots[key] = 1; SS.set('seen', seenSpots);
    face = 'happy'; quip(line, 3200);
  }
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) setTimeout(() => maybeRemark(e.target), 700);
  }), { root: document.querySelector('.stage'), rootMargin: '0px 0px -35% 0px' });
  document.querySelectorAll('h2').forEach(n => io.observe(n));

  // ---- weather, side and wardrobe -------------------------------------------
  const forced = OUTFITS[params.get('cersei')];
  function wardrobe() {
    if (forced) return forced;
    if (wear()) return wear();
    if (weather && weather.rain) return OUTFITS.raincoat;
    if (HOL === 'cny') return OUTFITS.cny;
    const t = weather ? weather.temp : 70;
    if (document.body.dataset.side === 'b') return t >= 74 ? OUTFITS.tee : OUTFITS.hoodie;   // off duty
    const la = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Los_Angeles' }));
    if (la.getDay() > 0 && la.getDay() < 6 && la.getHours() >= 9 && la.getHours() < 17) return OUTFITS.suit;
    return t >= 80 ? OUTFITS.tee : t >= 68 ? OUTFITS.shirt : t >= 56 ? OUTFITS.stripes : OUTFITS.sweater;
  }
  const dress = () => { baseOutfit = outfit = wear() || wardrobe(); };
  fetch('https://api.open-meteo.com/v1/forecast?latitude=34.05&longitude=-118.24&current=temperature_2m,weather_code,precipitation&temperature_unit=fahrenheit&timezone=America%2FLos_Angeles')
    .then(r => r.json()).then(d => {
      const c = d.current, code = c.weather_code;
      weather = { temp: c.temperature_2m, rain: c.precipitation > 0 || (code >= 51 && code <= 67) || (code >= 80 && code <= 99) };
    }).catch(() => {}).finally(dress);
  dress();
  let side = document.body.dataset.side;
  new MutationObserver(() => {
    if (document.body.dataset.side === side) return;
    side = document.body.dataset.side; const was = outfit; dress();
    if (tucked || menuOpen) return;
    const seenSide = SS.get('sides', {});
    if (outfit !== was && awake()) setTimeout(() => quip(side === 'b' ? `Off duty. <b>${outfit.name}</b> time.` : `Back to work. <b>${outfit.name}</b> on.`, 2400), 900);
    else if (!seenSide[side] && awake()) {
      seenSide[side] = 1; SS.set('sides', seenSide);
      setTimeout(() => awake() && !tucked && quip(side === 'b' ? 'Side B. Stretch your legs.' : 'Side A. Quiet paws.', 2400), 900);
    } else { seenSide[side] = 1; SS.set('sides', seenSide); }
  }).observe(document.body, { attributes: true, attributeFilter: ['data-side'] });

  // ---- hello ----------------------------------------------------------------
  {
    const now = performance.now(), pod = partOfDay();
    if (pod === 'night') set('sleep', 'sleep', rnd(8000, 14000), now);
    else if (pod === 'morning') set('lie', 'yawn', 1800, now);   // a morning stretch
    if (pod !== 'night' && !SS.get('greeted', false)) setTimeout(() => {
      if (tucked || !awake() || say.classList.contains('on')) return;
      SS.set('greeted', true);
      let g = { xmas: 'Merry Christmas!', newyear: 'Happy New Year!', cny: '新年快乐! Happy New Year!', halloween: 'Happy Halloween!' }[HOL]
        || { morning: 'Morning!', day: 'Hi there!', evening: 'Good evening!' }[pod];
      if (!HOL && SEASON === 'winter') g += ' Brrr.';
      else if (!HOL && SEASON === 'spring') g += ' Spring sniffs.';
      else if (!HOL && SEASON === 'fall') g += ' Leaf season.';
      if (visits === 10) g += ' Visit #10. You\'re officially a regular. ★';
      else if (visits > 1) g += ' You\'re back!';
      face = 'happy'; quip(g, 2600);
    }, 2500);
  }

  const drawer = document.getElementById('case-drawer');
  if (drawer) new MutationObserver(() => { if (drawer.open) bark('A case study. I\'ll wait here.'); })
    .observe(drawer, { attributes: true, attributeFilter: ['open'] });
  document.addEventListener('copy', () => {
    if (String(getSelection()).includes('ziyul@g.ucla.edu')) bark('Copied. Good luck.');
  });
  document.querySelector('.email a[href^="mailto:"]')?.addEventListener('click', () => bark('Say hi for me.'));

  window.__cersei = { frame, OUTFITS, FACES, BODIES, HATS, W, H, toss, throwBall, askTrick: () => askTrick(performance.now()),
    startTrick: n => startTrick(n, performance.now()), spawnFly, addLove, treats, ball,
    openMenu: () => openMenu(false), closeMenu, tuckAway, wakeUp, doAct, noteActive, startTimer, startGame, surprise,
    get state() { return state; }, get x() { return x; }, get y() { return y; }, get love() { return love; }, get level() { return level(); },
    get tucked() { return tucked; }, get idleNap() { return idleNap; }, get season() { return SEASON; }, get menuOpen() { return menuOpen; },
    get dressed() { return dressed; }, get timer() { return timer; }, get game() { return game ? { score: game.score, until: game.until } : null; },
    get best() { return LS.get('best', 0); }, get weather() { return weather; },
    setX(v) { x = clampX(v); } };
  requestAnimationFrame(tick);
})();
