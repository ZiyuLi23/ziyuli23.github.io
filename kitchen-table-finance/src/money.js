// Household money math: retirement odds, rent vs. buy, debt payoff. Pure functions, no DOM.
// All retirement figures are in today's dollars (real returns, real spending).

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
function normal(r) { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }
const quantile = (sorted, q) => { const i = (sorted.length - 1) * q, lo = Math.floor(i); return sorted[lo] + (sorted[Math.min(lo + 1, sorted.length - 1)] - sorted[lo]) * (i - lo); };

/** Lognormal yearly return with the given arithmetic mean and standard deviation. */
export function lognormalParams(mean, sd) {
  const s2 = Math.log(1 + (sd * sd) / ((1 + mean) ** 2));
  return { mu: Math.log(1 + mean) - s2 / 2, sigma: Math.sqrt(s2) };
}

/**
 * Retirement Monte Carlo, yearly steps.
 * p: { age, retireAge, endAge, balance, contrib, spend, mean, sd, runs, seed }
 * Contributions until retirement, spending after. A run fails the year the balance hits zero.
 */
export function retirement(p) {
  const { age, retireAge, endAge, balance, contrib, spend, mean, sd, runs = 5000, seed = 7 } = p;
  const years = Math.max(1, endAge - age), r = rng(seed), { mu, sigma } = lognormalParams(mean, sd);
  const paths = Array.from({ length: years + 1 }, () => new Float64Array(runs));
  let ok = 0; const failAges = [];
  for (let k = 0; k < runs; k++) {
    let b = balance, failed = false; paths[0][k] = b;
    for (let y = 1; y <= years; y++) {
      const a = age + y - 1;
      b = b * Math.exp(mu + sigma * normal(r)) + (a < retireAge ? contrib : -spend);
      if (b <= 0) { if (!failed) failAges.push(a + 1); failed = true; b = 0; }
      paths[y][k] = b;
    }
    if (!failed) ok++;
  }
  const qs = [0.1, 0.25, 0.5, 0.75, 0.9];
  const bands = paths.map(col => { const s = Array.from(col).sort((x, y) => x - y); return qs.map(q => quantile(s, q)); });
  failAges.sort((x, y) => x - y);
  // the same plan if every year earned exactly the average
  const straight = [balance];
  for (let y = 1; y <= years; y++) straight.push(Math.max(0, straight[y - 1] * (1 + mean) + (age + y - 1 < retireAge ? contrib : -spend)));
  return { ages: bands.map((_, y) => age + y), bands, success: ok / runs, medianFailAge: failAges.length ? quantile(failAges, 0.5) : null,
    atRetire: bands[Math.min(years, Math.max(0, retireAge - age))], straight };
}

/** Highest yearly spend with at least `target` success. Same seed, so the search is smooth. */
export function safeSpend(p, target = 0.9) {
  let lo = 0, hi = Math.max(p.spend * 3, 1e5);
  for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; (retirement({ ...p, spend: m, runs: Math.min(p.runs || 2000, 2000) }).success >= target ? (lo = m) : (hi = m)); }
  return lo;
}

/** Monthly payment on a fixed-rate loan. */
export function payment(principal, annualRate, years) {
  const r = annualRate / 12, n = years * 12;
  return r ? principal * r / (1 - (1 + r) ** -n) : principal / n;
}

/**
 * Rent vs. buy, monthly. Whoever has the cheaper month invests the difference at `invest`.
 * p: { price, down, rate, term, tax, insurance, maint, hoa, appreciation, rent, rentGrowth, invest, closing, selling, years }
 * Returns yearly net worth for each side (buyer = home after selling costs − loan + investments).
 */
export function rentVsBuy(p) {
  const { price, down, rate, term, tax, insurance, maint, hoa = 0, appreciation, rent, rentGrowth, invest, closing, selling, years = 30 } = p;
  const loan0 = price * (1 - down), pmt = payment(loan0, rate, term), mi = (1 + invest) ** (1 / 12) - 1;
  let home = price, loan = loan0, r = rent, buyInv = 0, rentInv = price * down + price * closing;
  const out = [{ year: 0, buyer: home * (1 - selling) - loan, renter: rentInv, ownCost: 0, rentCost: 0 }];
  let first = null;
  for (let m = 1; m <= years * 12; m++) {
    const interest = loan * rate / 12, principal = loan > 0 ? Math.min(loan, pmt - interest) : 0;
    loan -= principal;
    const own = (loan + principal > 0 ? interest + principal : 0) + home * (tax + insurance + maint) / 12 + hoa;
    buyInv *= 1 + mi; rentInv *= 1 + mi;
    if (own > r) rentInv += own - r; else buyInv += r - own;
    if (m === 1) first = { own, rent: r, pi: pmt };
    home *= (1 + appreciation) ** (1 / 12);
    if (m % 12 === 0) {
      out.push({ year: m / 12, buyer: home * (1 - selling) - loan + buyInv, renter: rentInv, ownCost: own, rentCost: r });
      r *= 1 + rentGrowth;
    }
  }
  const be = out.findIndex((y, i) => i > 0 && y.buyer >= y.renter && out.slice(i).every(z => z.buyer >= z.renter));
  return { years: out, breakEven: be > 0 ? be : null, first, loan: loan0 };
}

/**
 * Debt payoff. method: 'avalanche' (highest APR first) or 'snowball' (smallest balance first).
 * debts: [{ name, balance, apr, min }]. Freed-up minimums roll into the next target.
 */
export function payoff(debts, extra, method = 'avalanche', cap = 600) {
  const ds = debts.map(d => ({ ...d, bal: d.balance, paidOff: null, interest: 0 }));
  const budget = ds.reduce((s, d) => s + d.min, 0) + extra;
  const rank = method === 'avalanche' ? (a, b) => b.apr - a.apr || a.bal - b.bal : (a, b) => a.balance - b.balance || b.apr - a.apr;
  const order = [...ds].sort(rank);
  const total = [ds.reduce((s, d) => s + d.bal, 0)];
  let month = 0, interest = 0;
  while (ds.some(d => d.bal > 0.005) && month < cap) {
    month++;
    ds.forEach(d => { if (d.bal > 0) { const i = d.bal * d.apr / 12; d.bal += i; d.interest += i; interest += i; } });
    let left = budget;
    ds.forEach(d => { if (d.bal > 0) { const pay = Math.min(d.min, d.bal); d.bal -= pay; left -= pay; } });
    for (const d of order) { if (left <= 0) break; if (d.bal > 0) { const pay = Math.min(left, d.bal); d.bal -= pay; left -= pay; } }
    ds.forEach(d => { if (d.bal <= 0.005 && d.paidOff == null) { d.bal = 0; d.paidOff = month; } });
    total.push(ds.reduce((s, d) => s + d.bal, 0));
  }
  const done = !ds.some(d => d.bal > 0.005);
  return { months: done ? month : null, interest, total, order: order.map(d => ({ name: d.name, paidOff: d.paidOff })), budget };
}

/** Rule of 72 vs. the exact doubling time. */
export const doubling = r => ({ rule72: 72 / (r * 100), exact: Math.log(2) / Math.log(1 + r) });
