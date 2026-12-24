// Earned value math. Pure functions, no DOM: the page and the tests both use them.
//
// Input: monthly *current-period* values (what most cost systems export).
//   rows = [{ period: '2026-01', pv, ev, ac }, ...]   (only months with actuals need ev/ac)
//   bac  = budget at completion
// Formulas follow the ANSI/EIA-748 / PMI conventions; Earned Schedule follows Lipke (2003).

const cum = (xs) => { let s = 0; return xs.map(x => (s += x)); };

/** Earned Schedule: how many periods of the plan the work done so far is worth. */
export function earnedSchedule(pvCum, evNow) {
  // Ignore trailing periods with no planned value: ES can't exceed the planned duration.
  let end = pvCum.length;
  while (end > 1 && pvCum[end - 1] <= pvCum[end - 2]) end--;
  pvCum = pvCum.slice(0, end);
  // C = number of whole periods whose cumulative PV is <= EV now
  let C = 0;
  while (C < pvCum.length && pvCum[C] <= evNow + 1e-9) C++;
  if (C === 0) return pvCum[0] > 0 ? evNow / pvCum[0] : 0;
  if (C >= pvCum.length) return pvCum.length;
  const prev = pvCum[C - 1], next = pvCum[C];
  return C + (next > prev ? (evNow - prev) / (next - prev) : 0);
}

export function analyze(rows, bac) {
  if (!rows.length) throw new Error('No rows');
  if (!(bac > 0)) throw new Error('BAC must be positive');
  const pvCum = cum(rows.map(r => +r.pv || 0));
  const actualRows = rows.filter(r => r.ac !== '' && r.ac != null && r.ev !== '' && r.ev != null);
  const n = actualRows.length; // periods with actuals (Actual Time, AT)
  const evCum = cum(actualRows.map(r => +r.ev));
  const acCum = cum(actualRows.map(r => +r.ac));
  const pd = pvCum.findIndex(v => v >= bac - 1e-6) + 1 || rows.length; // planned duration in periods

  const series = actualRows.map((r, i) => {
    const pv = pvCum[i], ev = evCum[i], ac = acCum[i];
    const cpi = ac ? ev / ac : NaN, spi = pv ? ev / pv : NaN;
    const es = earnedSchedule(pvCum, ev), at = i + 1;
    return { period: r.period, pv, ev, ac, cv: ev - ac, sv: ev - pv, cpi, spi, es, spit: es / at };
  });
  const now = series.at(-1);
  const { ev, ac, pv, cpi, spi } = now;

  // CPI over the last three periods (recent performance), if available
  const k = Math.min(3, n);
  const evR = evCum[n - 1] - (n > k ? evCum[n - 1 - k] : 0);
  const acR = acCum[n - 1] - (n > k ? acCum[n - 1 - k] : 0);
  const cpi3 = acR ? evR / acR : cpi;

  const remaining = bac - ev;
  const eac = {
    budgetRate: ac + remaining,                       // remaining work at plan rate
    cpi: bac / cpi,                                   // = AC + (BAC-EV)/CPI
    cpi3: ac + remaining / cpi3,                      // recent 3-period CPI
    cpiSpi: ac + remaining / (cpi * spi),             // composite (cost x schedule)
  };
  const eacMid = eac.cpi;
  const tcpiBac = (bac - ac) !== 0 ? remaining / (bac - ac) : Infinity;
  const tcpiEac = (eacMid - ac) !== 0 ? remaining / (eacMid - ac) : Infinity;
  const spit = now.spit;
  const forecastPeriods = spit > 0 ? pd / spit : Infinity;    // IEAC(t) = PD / SPI(t)

  const flags = [];
  const lvl = v => (v < 0.9 ? 'bad' : v < 0.95 ? 'warn' : 'good');
  if (cpi < 0.95) flags.push({ level: lvl(cpi), text: `CPI ${cpi.toFixed(2)}: each $1 spent is earning ${'$' + cpi.toFixed(2)} of planned work.` });
  if (spit < 0.95) flags.push({ level: lvl(spit), text: `SPI(t) ${spit.toFixed(2)}: work is ${(now.es).toFixed(1)} months' worth after ${n} months.` });
  if (tcpiBac - cpi > 0.10) flags.push({ level: 'bad', text: `TCPI to hit BAC is ${tcpiBac.toFixed(2)} vs. CPI ${cpi.toFixed(2)}. A gap above 0.10 means the BAC is unlikely without a real change in how the work is done.` });
  if (cpi3 < cpi - 0.03) flags.push({ level: 'warn', text: `Recent CPI (${cpi3.toFixed(2)}, last ${k} months) is below cumulative (${cpi.toFixed(2)}): cost performance is getting worse, not better.` });
  if (cpi3 > cpi + 0.03) flags.push({ level: 'good', text: `Recent CPI (${cpi3.toFixed(2)}) beats cumulative (${cpi.toFixed(2)}): the trend is improving.` });
  if (ev / bac >= 0.2 && cpi < 1) flags.push({ level: 'warn', text: `Program is ${(ev / bac * 100).toFixed(0)}% complete. Research on DoD contracts found cumulative CPI rarely improves by more than 0.10 after 20% complete, so plan around $${(eac.cpi / 1e6).toFixed(1)}M rather than hoping to recover to BAC.` });
  if (spi > spit + 0.03 && ev / bac > 0.6) flags.push({ level: 'warn', text: `Classic SPI (${spi.toFixed(2)}) looks better than SPI(t) (${spit.toFixed(2)}). Late in a program, classic SPI drifts toward 1.0; trust SPI(t).` });
  if (!flags.length) flags.push({ level: 'good', text: 'Cost and schedule are within 5% of plan. Nothing to escalate.' });

  return {
    bac, pd, at: n, series, pvCum, ev, ac, pv, cpi, spi, cpi3, spit, es: now.es,
    cv: ev - ac, sv: ev - pv, pctComplete: ev / bac, pctSpent: ac / bac,
    eac, etc: eacMid - ac, vac: bac - eacMid, tcpiBac, tcpiEac, forecastPeriods, flags,
  };
}

/** Parse a CSV with columns period,pv,ev,ac (header required; extra columns ignored). */
export function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/).filter(l => l.trim());
  const head = lines.shift().split(',').map(h => h.trim().toLowerCase());
  const idx = k => head.indexOf(k);
  for (const k of ['period', 'pv']) if (idx(k) < 0) throw new Error(`CSV needs a "${k}" column`);
  const num = v => (v == null || v.trim() === '' ? '' : +v.replace(/[$,\s]/g, ''));
  return lines.map(l => {
    const c = l.split(',');
    return { period: c[idx('period')].trim(), pv: num(c[idx('pv')]), ev: idx('ev') >= 0 ? num(c[idx('ev')]) : '', ac: idx('ac') >= 0 ? num(c[idx('ac')]) : '' };
  });
}
