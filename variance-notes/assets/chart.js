// Small SVG chart helpers shared by Zoe Li's project pages. No dependencies.
// Every chart takes a <svg class="chart"> inside a .chart-wrap (for the tooltip).

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
};

export function niceTicks(min, max, count = 5) {
  if (!isFinite(min) || !isFinite(max)) return [0, 1];
  if (min === max) { max = min + 1; }
  const span = max - min, step0 = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => span / s <= count) || 10 * mag;
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
  const out = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(+v.toFixed(10));
  return out;
}

function frame(svg, { width, height = 280, pad = [16, 16, 30, 56] } = {}) {
  // Draw at the element's real pixel width so text never scales down.
  width = width || Math.round(svg.getBoundingClientRect().width) || 640;
  svg.innerHTML = '';
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const [t, r, b, l] = pad;
  return { W: width, H: height, t, r, b, l, iw: width - l - r, ih: height - t - b };
}

function tooltip(svg) {
  const wrap = svg.closest('.chart-wrap');
  let tip = wrap.querySelector('.tip');
  if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; wrap.appendChild(tip); }
  return {
    show(html, xFrac, yFrac) {
      tip.innerHTML = html; tip.style.opacity = 1;
      tip.style.left = (xFrac * 100) + '%'; tip.style.top = (yFrac * 100) + '%';
    },
    hide() { tip.style.opacity = 0; },
  };
}

function axes(g, f, xs, ys, xScale, yScale, xFmt, yFmt) {
  const grid = el('g', { class: 'grid' }, g);
  ys.forEach(v => {
    const y = yScale(v);
    el('line', { x1: f.l, x2: f.l + f.iw, y1: y, y2: y }, grid);
    el('text', { x: f.l - 8, y: y + 4, 'text-anchor': 'end' }, g).textContent = yFmt(v);
  });
  xs.forEach(v => {
    el('text', { x: xScale(v), y: f.t + f.ih + 18, 'text-anchor': 'middle' }, g).textContent = xFmt(v);
  });
  const ax = el('g', { class: 'axis' }, g);
  el('line', { x1: f.l, x2: f.l + f.iw, y1: f.t + f.ih, y2: f.t + f.ih }, ax);
}

/**
 * Line chart.
 * series: [{ name, color, points: [[x, y], ...], dash, width, fill }]
 * bands:  [{ color, upper: [[x,y]], lower: [[x,y]] }]
 * vlines: [{ x, label, color }], hlines: [{ y, label, color }]
 */
export function lineChart(svg, { series = [], bands = [], vlines = [], hlines = [], xFmt = String, yFmt = String,
  xMin, xMax, yMin, yMax, height = 280, xTicks = 6, yTicks = 5, tipFmt } = {}) {
  const f = frame(svg, { height });
  const all = [...series.flatMap(s => s.points), ...bands.flatMap(b => [...b.upper, ...b.lower])];
  const xs0 = all.map(p => p[0]), ys0 = all.map(p => p[1]).concat(hlines.map(h => h.y));
  const yT = niceTicks(yMin ?? Math.min(0, ...ys0), yMax ?? Math.max(...ys0), yTicks);
  const x0 = xMin ?? Math.min(...xs0), x1 = xMax ?? Math.max(...xs0);
  const y0 = yT[0], y1 = yT[yT.length - 1];
  const xScale = x => f.l + (x - x0) / ((x1 - x0) || 1) * f.iw;
  const yScale = y => f.t + f.ih - (y - y0) / ((y1 - y0) || 1) * f.ih;
  const xT = niceTicks(x0, x1, xTicks).filter(v => v >= x0 - 1e-9 && v <= x1 + 1e-9);
  const g = el('g', {}, svg);
  axes(g, f, xT, yT, xScale, yScale, xFmt, yFmt);
  const path = pts => pts.map((p, i) => (i ? 'L' : 'M') + xScale(p[0]).toFixed(1) + ',' + yScale(p[1]).toFixed(1)).join('');
  bands.forEach(b => el('path', { d: path(b.upper) + path([...b.lower].reverse()).replace(/^M/, 'L') + 'Z', fill: b.color, stroke: 'none' }, g));
  hlines.forEach(h => {
    const y = yScale(h.y);
    el('line', { x1: f.l, x2: f.l + f.iw, y1: y, y2: y, stroke: h.color || '#999', 'stroke-dasharray': '4 4' }, g);
    if (h.label) el('text', { x: f.l + f.iw, y: y - 6, 'text-anchor': 'end', style: `fill:${h.color || '#999'}` }, g).textContent = h.label;
  });
  vlines.forEach(v => {
    const x = xScale(v.x);
    el('line', { x1: x, x2: x, y1: f.t, y2: f.t + f.ih, stroke: v.color || '#999', 'stroke-dasharray': '4 4' }, g);
    if (v.label) el('text', { x: x + 6, y: f.t + 12, style: `fill:${v.color || '#999'}` }, g).textContent = v.label;
  });
  series.forEach(s => {
    if (s.fill) el('path', { d: path(s.points) + `L${xScale(s.points.at(-1)[0])},${yScale(y0)}L${xScale(s.points[0][0])},${yScale(y0)}Z`, fill: s.fill, stroke: 'none' }, g);
    el('path', { d: path(s.points), fill: 'none', stroke: s.color, 'stroke-width': s.width || 2.2, 'stroke-dasharray': s.dash, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g);
  });
  // hover
  const cursor = el('line', { class: 'cursor', y1: f.t, y2: f.t + f.ih, visibility: 'hidden' }, g);
  const dots = series.map(s => el('circle', { r: 4, fill: '#fff', stroke: s.color, 'stroke-width': 2, visibility: 'hidden' }, g));
  const tip = tooltip(svg);
  const hit = el('rect', { x: f.l, y: f.t, width: f.iw, height: f.ih, fill: 'transparent' }, g);
  const move = ev => {
    const r = svg.getBoundingClientRect();
    const px = (ev.clientX - r.left) / r.width * f.W;
    const xv = x0 + (px - f.l) / f.iw * (x1 - x0);
    const rows = [];
    let cx = null, topY = Infinity;
    series.forEach((s, i) => {
      let best = s.points[0];
      for (const p of s.points) if (Math.abs(p[0] - xv) < Math.abs(best[0] - xv)) best = p;
      cx = xScale(best[0]); const cy = yScale(best[1]); topY = Math.min(topY, cy);
      dots[i].setAttribute('cx', cx); dots[i].setAttribute('cy', cy); dots[i].setAttribute('visibility', 'visible');
      rows.push({ s, p: best });
    });
    if (cx === null) return;
    cursor.setAttribute('x1', cx); cursor.setAttribute('x2', cx); cursor.setAttribute('visibility', 'visible');
    const html = tipFmt ? tipFmt(rows) :
      `<div>${xFmt(rows[0].p[0])}</div>` + rows.map(r => `<div><i style="background:${r.s.color}"></i>${r.s.name}: <b>${yFmt(r.p[1])}</b></div>`).join('');
    tip.show(html, cx / f.W, topY / f.H);
  };
  hit.addEventListener('mousemove', move);
  hit.addEventListener('mouseleave', () => { tip.hide(); cursor.setAttribute('visibility', 'hidden'); dots.forEach(d => d.setAttribute('visibility', 'hidden')); });
  return { xScale, yScale };
}

/** Histogram. bins: [{ x0, x1, n, color? }], vlines like lineChart. */
export function histChart(svg, { bins, color = '#0f766e', vlines = [], xFmt = String, height = 240, tipFmt } = {}) {
  const f = frame(svg, { height, pad: [16, 16, 30, 40] });
  const x0 = bins[0].x0, x1 = bins.at(-1).x1, max = Math.max(...bins.map(b => b.n));
  const xScale = x => f.l + (x - x0) / ((x1 - x0) || 1) * f.iw;
  const yScale = n => f.t + f.ih - n / (max || 1) * f.ih;
  const g = el('g', {}, svg);
  const xT = niceTicks(x0, x1, 6).filter(v => v >= x0 && v <= x1);
  axes(g, f, xT, [], xScale, yScale, xFmt, String);
  const tip = tooltip(svg);
  bins.forEach(b => {
    const x = xScale(b.x0), w = Math.max(1, xScale(b.x1) - x - 1);
    const r = el('rect', { x, y: yScale(b.n), width: w, height: f.t + f.ih - yScale(b.n), rx: 2, fill: b.color || color, opacity: .85 }, g);
    r.addEventListener('mousemove', () => tip.show(tipFmt ? tipFmt(b) : `${xFmt(b.x0)}–${xFmt(b.x1)}: <b>${b.n}</b>`, (x + w / 2) / f.W, yScale(b.n) / f.H));
    r.addEventListener('mouseleave', tip.hide);
  });
  vlines.forEach(v => {
    const x = xScale(v.x);
    el('line', { x1: x, x2: x, y1: f.t, y2: f.t + f.ih, stroke: v.color || '#111', 'stroke-width': 1.5, 'stroke-dasharray': v.dash || '4 3' }, g);
    if (v.label) el('text', { x: x + (v.left ? -6 : 6), y: f.t + 12 + (v.row || 0) * 14, 'text-anchor': v.left ? 'end' : 'start', style: `fill:${v.color || '#111'};font-weight:600` }, g).textContent = v.label;
  });
}

/** Tornado: items [{ label, low, high }] around base value (low/high = result when input at its low/high). */
export function tornadoChart(svg, { items, base, fmt = String, lowColor = '#93c5fd', highColor = '#fca5a5', lowLabel = 'Low', highLabel = 'High' }) {
  const rowH = 30, height = items.length * rowH + 40;
  const f = frame(svg, { height, pad: [24, 70, 16, 150] });
  const vals = items.flatMap(i => [i.low, i.high]).concat(base);
  const mn = Math.min(...vals), mx = Math.max(...vals), padv = (mx - mn) * .05 || 1;
  const xScale = v => f.l + (v - (mn - padv)) / ((mx - mn) + 2 * padv) * f.iw;
  const g = el('g', {}, svg);
  const tip = tooltip(svg);
  el('text', { x: xScale(base), y: 12, 'text-anchor': 'middle', style: 'fill:#111;font-weight:600' }, g).textContent = 'Base ' + fmt(base);
  items.forEach((it, i) => {
    const y = f.t + i * rowH + 4, h = rowH - 10;
    el('text', { x: f.l - 10, y: y + h / 2 + 4, 'text-anchor': 'end', style: 'fill:#444' }, g).textContent = it.label;
    [[it.low, lowColor, lowLabel], [it.high, highColor, highLabel]].forEach(([v, c, nm]) => {
      const a = xScale(Math.min(v, base)), b = xScale(Math.max(v, base));
      const r = el('rect', { x: a, y, width: Math.max(1, b - a), height: h, rx: 3, fill: c }, g);
      r.addEventListener('mousemove', () => tip.show(`${it.label}<br>${nm}${it.note ? ' (' + it.note(nm) + ')' : ''}: <b>${fmt(v)}</b>`, (a + b) / 2 / f.W, y / f.H));
      r.addEventListener('mouseleave', tip.hide);
    });
    const lo = Math.min(it.low, it.high), hi = Math.max(it.low, it.high);
    el('text', { x: xScale(hi) + 6, y: y + h / 2 + 4, style: 'fill:#888' }, g).textContent = fmt(hi);
    el('text', { x: xScale(lo) - 6, y: y + h / 2 + 4, 'text-anchor': 'end', style: 'fill:#888' }, g).textContent = fmt(lo);
  });
  el('line', { x1: xScale(base), x2: xScale(base), y1: f.t - 4, y2: f.t + items.length * rowH, stroke: '#111', 'stroke-width': 1.2 }, g);
}

/** Horizontal stacked bar(s): rows [{ label, parts: [{ name, value, color }] }]. */
export function stackChart(svg, { rows, fmt = String, height } = {}) {
  const rowH = 38; height = height || rows.length * rowH + 20;
  const f = frame(svg, { height, pad: [8, 70, 8, 120] });
  const max = Math.max(...rows.map(r => r.parts.reduce((s, p) => s + Math.max(0, p.value), 0))) || 1;
  const g = el('g', {}, svg), tip = tooltip(svg);
  rows.forEach((r, i) => {
    const y = f.t + i * rowH + 6, h = rowH - 14;
    el('text', { x: f.l - 10, y: y + h / 2 + 4, 'text-anchor': 'end', style: 'fill:#444' }, g).textContent = r.label;
    let x = f.l, tot = 0;
    r.parts.forEach(p => {
      const w = Math.max(0, p.value) / max * f.iw;
      const rect = el('rect', { x, y, width: Math.max(0, w - 1), height: h, rx: 3, fill: p.color }, g);
      rect.addEventListener('mousemove', () => tip.show(`${p.name}: <b>${fmt(p.value)}</b>`, (x + w / 2) / f.W, y / f.H));
      rect.addEventListener('mouseleave', tip.hide);
      x += w; tot += p.value;
    });
    el('text', { x: x + 8, y: y + h / 2 + 4, style: 'fill:#111;font-weight:600' }, g).textContent = fmt(tot);
  });
}

/** Horizontal bridge (waterfall): steps [{ label, value, total? }]. Totals start at zero. */
export function bridgeChart(svg, { steps, fmt = String, good = '#15803d', bad = '#b91c1c', totalColor = '#111' } = {}) {
  const rowH = 30, height = steps.length * rowH + 30;
  const f = frame(svg, { height, pad: [6, 64, 24, 150] });
  let run = 0; const spans = steps.map(s => { if (s.total) { run = s.value; return [0, s.value]; } const a = run; run += s.value; return [a, run]; });
  const ends = spans.map((sp, i) => steps[i].total ? [sp[1]] : sp).flat();
  const mn = Math.min(...ends), hi = Math.max(...ends);
  const from = mn > 0 ? Math.max(0, mn - (hi - mn) * 0.6) : mn;   // zoom in; totals are cut at the axis
  const ticks = niceTicks(from, hi, 4), x0 = ticks[0], x1 = ticks.at(-1);
  const X = v => f.l + (Math.max(v, x0) - x0) / (x1 - x0) * f.iw;
  const g = el('g', {}, svg), tip = tooltip(svg), grid = el('g', { class: 'grid' }, g);
  ticks.forEach(v => { el('line', { x1: X(v), x2: X(v), y1: f.t, y2: f.t + steps.length * rowH }, grid);
    el('text', { x: X(v), y: f.t + steps.length * rowH + 16, 'text-anchor': 'middle' }, g).textContent = fmt(v); });
  steps.forEach((s, i) => {
    const [a, b] = spans[i], y = f.t + i * rowH + 5, h = rowH - 10;
    const xa = X(Math.min(a, b)), w = Math.max(2, X(Math.max(a, b)) - xa);
    el('text', { x: f.l - 10, y: y + h / 2 + 4, 'text-anchor': 'end', style: s.total ? 'fill:#111;font-weight:600' : 'fill:#444' }, g).textContent = s.label;
    const rect = el('rect', { x: xa, y, width: w, height: h, rx: 3, fill: s.total ? totalColor : s.value >= 0 ? good : bad, opacity: s.total ? 0.85 : 0.9 }, g);
    if (i < steps.length - 1) el('line', { x1: X(b), x2: X(b), y1: y + h, y2: y + rowH, stroke: '#bbb', 'stroke-dasharray': '2 2' }, g);
    el('text', { x: xa + w + 6, y: y + h / 2 + 4, style: 'fill:#111;font-weight:600' }, g).textContent = (s.total || s.value < 0 ? '' : '+') + fmt(s.value);
    rect.addEventListener('mousemove', () => tip.show(`${s.label}: <b>${(s.total || s.value < 0 ? '' : '+') + fmt(s.value)}</b>`, (xa + w / 2) / f.W, y / f.H));
    rect.addEventListener('mouseleave', tip.hide);
  });
}

// Small helpers shared by the apps.
export const usd = (n, d = 0) => (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export const usdK = n => {
  const a = Math.abs(n), s = n < 0 ? '-$' : '$';
  if (a >= 1e9) return s + (a / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return s + (a / 1e6).toFixed(a >= 1e7 ? 1 : 2) + 'M';
  if (a >= 1e3) return s + (a / 1e3).toFixed(a >= 1e4 ? 0 : 1) + 'K';
  return s + a.toFixed(0);
};
export const pct = (n, d = 0) => (n * 100).toFixed(d) + '%';

export function bindRange(input, fmt) {
  const out = input.closest('.field')?.querySelector('output');
  const sync = () => {
    input.style.setProperty('--p', ((input.value - input.min) / (input.max - input.min) * 100) + '%');
    if (out) out.textContent = fmt(+input.value);
  };
  input.addEventListener('input', sync); sync();
}

export function revealOnScroll() {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.08 });
  document.querySelectorAll('.reveal').forEach(x => io.observe(x));
}

/** Re-run fn when the window width changes (charts are drawn at pixel size). */
export function onResize(fn) {
  let w = innerWidth, t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (innerWidth !== w) { w = innerWidth; fn(); } }, 150); });
}
