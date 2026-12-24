// Monte Carlo schedule risk. Pure functions, no DOM.
//
// tasks: [{ id, name, min, mode, max, deps: [ids], rate }]   durations in working days, rate in $/day
// risks: [{ name, p, days, task }]                           discrete risk events (probability, impact)
// opts:  { runs, seed, dist: 'pert' | 'tri', rho }           rho = correlation between task durations

/** Small fast seeded RNG (mulberry32), so a run can be reproduced exactly. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard normal via Box-Muller. */
function normal(rand) {
  let u = 0; while (u === 0) u = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

/** Standard normal CDF (Abramowitz & Stegun 7.1.26, |error| < 1.5e-7). */
export function phi(x) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x / 2);
  return 0.5 * (1 + (x >= 0 ? y : -y));
}

/** Inverse CDF of the triangular distribution. */
export function triInv(u, a, m, b) {
  if (b <= a) return a;
  const f = (m - a) / (b - a);
  return u < f ? a + Math.sqrt(u * (b - a) * (m - a)) : b - Math.sqrt((1 - u) * (b - a) * (b - m));
}

/** PERT (beta, lambda = 4): returns an inverse-CDF function built from a fine numeric table. */
export function pertInv(a, m, b) {
  if (b <= a) return () => a;
  const al = 1 + 4 * (m - a) / (b - a), be = 1 + 4 * (b - m) / (b - a);
  const N = 1024, cdf = new Float64Array(N + 1);
  let s = 0, prev = 0;
  for (let i = 1; i <= N; i++) {
    const x = (i - 0.5) / N;
    const d = Math.pow(x, al - 1) * Math.pow(1 - x, be - 1);
    s += d; cdf[i] = s; prev = d;
  }
  for (let i = 1; i <= N; i++) cdf[i] /= s;
  return u => {
    let lo = 0, hi = N;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; (cdf[mid] < u ? (lo = mid) : (hi = mid)); }
    const span = cdf[hi] - cdf[lo];
    const x = (lo + (span > 0 ? (u - cdf[lo]) / span : 0)) / N;
    return a + x * (b - a);
  };
}

/** Topological order; throws on unknown ids or cycles. */
export function order(tasks) {
  const byId = new Map(tasks.map(t => [t.id, t]));
  const seen = new Map(), out = [];
  const visit = (t, stack) => {
    if (seen.get(t.id) === 2) return;
    if (seen.get(t.id) === 1) throw new Error(`Dependency loop at "${t.name}"`);
    seen.set(t.id, 1);
    for (const d of t.deps || []) {
      const p = byId.get(d);
      if (!p) throw new Error(`"${t.name}" depends on unknown task "${d}"`);
      visit(p, stack);
    }
    seen.set(t.id, 2); out.push(t);
  };
  tasks.forEach(t => visit(t));
  return out;
}

/** Critical-path (CPM) pass for one set of durations. Returns finish times, end, and critical flags. */
export function cpm(ordered, dur) {
  const idx = new Map(ordered.map((t, i) => [t.id, i]));
  const n = ordered.length, start = new Float64Array(n), fin = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (const d of ordered[i].deps || []) s = Math.max(s, fin[idx.get(d)]);
    start[i] = s; fin[i] = s + dur[i];
  }
  let end = 0; for (let i = 0; i < n; i++) end = Math.max(end, fin[i]);
  // walk back along driving predecessors
  const crit = new Uint8Array(n), eps = 1e-9;
  const stack = []; for (let i = 0; i < n; i++) if (Math.abs(fin[i] - end) < eps) stack.push(i);
  while (stack.length) {
    const i = stack.pop(); if (crit[i]) continue; crit[i] = 1;
    for (const d of ordered[i].deps || []) { const j = idx.get(d); if (Math.abs(fin[j] - start[i]) < eps) stack.push(j); }
  }
  return { start, fin, end, crit };
}

export function simulate(tasks, risks = [], { runs = 10000, seed = 42, dist = 'pert', rho = 0 } = {}) {
  const ord = order(tasks), n = ord.length;
  const inv = ord.map(t => (dist === 'tri' ? (u => triInv(u, t.min, t.mode, t.max)) : pertInv(t.min, t.mode, t.max)));
  const riskIdx = risks.map(r => ord.findIndex(t => t.id === r.task));
  const rand = rng(seed);
  const plan = cpm(ord, ord.map(t => t.mode));
  const ends = new Float64Array(runs), costs = new Float64Array(runs);
  const critCount = new Float64Array(n);
  const durs = ord.map(() => new Float64Array(runs));
  const r1 = Math.sqrt(Math.max(0, 1 - rho * rho));
  const dur = new Float64Array(n);
  for (let k = 0; k < runs; k++) {
    const z0 = normal(rand);
    for (let i = 0; i < n; i++) {
      const u = phi(rho * z0 + r1 * normal(rand));
      dur[i] = inv[i](Math.min(1 - 1e-12, Math.max(1e-12, u)));
    }
    risks.forEach((r, j) => { if (riskIdx[j] >= 0 && rand() < r.p) dur[riskIdx[j]] += r.days; });
    const res = cpm(ord, dur);
    ends[k] = res.end;
    let c = 0;
    for (let i = 0; i < n; i++) { durs[i][k] = dur[i]; c += dur[i] * (ord[i].rate || 0); if (res.crit[i]) critCount[i]++; }
    costs[k] = c;
  }
  const sorted = Float64Array.from(ends).sort();
  const q = p => sorted[Math.min(runs - 1, Math.floor(p * runs))];
  const cs = Float64Array.from(costs).sort();
  const qc = p => cs[Math.min(runs - 1, Math.floor(p * runs))];
  const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
  const corr = (x, y) => {
    const mx = mean(x), my = mean(y); let sxy = 0, sx = 0, sy = 0;
    for (let i = 0; i < x.length; i++) { const dx = x[i] - mx, dy = y[i] - my; sxy += dx * dy; sx += dx * dx; sy += dy * dy; }
    return sx && sy ? sxy / Math.sqrt(sx * sy) : 0;
  };
  const planCost = ord.reduce((s, t) => s + t.mode * (t.rate || 0), 0);
  return {
    runs, plan: plan.end, planCrit: plan.crit, planCost, ends, sorted,
    p: { p10: q(0.1), p50: q(0.5), p80: q(0.8), p90: q(0.9) },
    cost: { p50: qc(0.5), p80: qc(0.8), p90: qc(0.9) },
    pPlan: (i => (i < 0 ? 1 : i / runs))(sorted.findIndex(v => v > plan.end + 1e-9)),
    tasks: ord.map((t, i) => ({ ...t, criticality: critCount[i] / runs, sensitivity: corr(durs[i], ends), mean: mean(durs[i]) })),
  };
}

/** Probability of finishing within d working days. */
export const probWithin = (res, d) => {
  let lo = 0, hi = res.sorted.length;
  while (lo < hi) { const m = (lo + hi) >> 1; (res.sorted[m] <= d ? (lo = m + 1) : (hi = m)); }
  return lo / res.sorted.length;
};

/** Add n working days (Mon–Fri) to an ISO date. Day 0 = start date. */
export function addWorkdays(iso, n) {
  const d = new Date(iso + 'T12:00:00');
  let left = Math.ceil(n);
  while (left > 0) { d.setDate(d.getDate() + 1); const w = d.getDay(); if (w !== 0 && w !== 6) left--; }
  return d;
}
