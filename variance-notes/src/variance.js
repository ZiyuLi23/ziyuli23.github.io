// Budget-vs-actual variance screening and first-draft commentary. Pure functions, no DOM.
//
// lines: [{ id, account, type: 'revenue' | 'expense', budget, actual, prior, driver }]
// `driver` is the analyst's own note on why the line moved. The drafts never invent one.

export const PLACEHOLDER = '[driver needed]';

export function money(n) {
  const a = Math.abs(n), s = n < 0 ? '-$' : '$';
  if (a >= 1e6) return s + (a / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace(/\.?0+$/, '') + 'M';
  if (a >= 1e3) return s + Math.round(a / 1e3) + 'K';
  return s + Math.round(a);
}
export const pctStr = p => Math.round(Math.abs(p) * 100) + '%';

/** Variance for one line. Positive `impact` = good for profit, whatever the line type. */
export function lineVariance(l) {
  const v = l.actual - l.budget;
  const pct = l.budget ? v / Math.abs(l.budget) : (v ? Infinity : 0);
  const impact = l.type === 'revenue' ? v : -v;
  const yoy = l.prior ? (l.actual - l.prior) : null;
  return { ...l, variance: v, pct, impact, favorable: impact >= 0, yoy, yoyPct: l.prior ? yoy / Math.abs(l.prior) : null };
}

/** Materiality: both tests by default ($ and %), or either. */
export function isMaterial(r, { abs = 50000, pct = 0.1, rule = 'or' } = {}) {
  const a = Math.abs(r.variance) >= abs, p = Math.abs(r.pct) >= pct;
  return rule === 'or' ? a || p : a && p;
}

export function analyze(lines, opts = {}) {
  const rows = lines.map(lineVariance).map(r => ({ ...r, material: isMaterial(r, opts) }));
  const sum = (f, xs = rows) => xs.reduce((s, r) => s + f(r), 0);
  const rev = rows.filter(r => r.type === 'revenue'), exp = rows.filter(r => r.type === 'expense');
  const budgetOI = sum(r => r.budget, rev) - sum(r => r.budget, exp);
  const actualOI = sum(r => r.actual, rev) - sum(r => r.actual, exp);
  const material = rows.filter(r => r.material).sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));
  const otherImpact = sum(r => r.impact, rows.filter(r => !r.material));
  const gross = sum(r => Math.abs(r.impact));
  const top3 = material.slice(0, 3);
  return {
    rows, material, otherImpact, budgetOI, actualOI, netImpact: actualOI - budgetOI,
    top3Share: gross ? sum(r => Math.abs(r.impact), top3) / gross : 0,
    needDriver: material.filter(r => !r.driver || !r.driver.trim()).length,
  };
}

/** First-draft sentence for one material line. Facts only; the "why" comes from the analyst. */
export function draftLine(r) {
  const dir = r.type === 'revenue' ? (r.variance >= 0 ? 'above' : 'below') : (r.variance >= 0 ? 'over' : 'under');
  const tone = r.favorable ? 'favorable' : 'unfavorable';
  const driver = r.driver && r.driver.trim() ? r.driver.trim().replace(/\.?$/, '.') : `${PLACEHOLDER}: ask the owner what changed.`;
  let s = `${r.account} came in ${money(Math.abs(r.variance))} (${pctStr(r.pct)}) ${dir} budget, ${tone}. ${driver}`;
  if (r.yoy != null) s += ` Versus last year it is ${r.yoy >= 0 ? 'up' : 'down'} ${money(Math.abs(r.yoy))} (${pctStr(r.yoyPct)}).`;
  return s;
}

export function draftSummary(a) {
  const n = a.netImpact;
  const head = `Operating income came in ${money(Math.abs(n))} ${n >= 0 ? 'ahead of' : 'behind'} budget (${money(a.actualOI)} vs. ${money(a.budgetOI)}).`;
  if (!a.material.length) return head + ' No line crossed the materiality threshold.';
  const names = a.material.slice(0, 3).map(r => `${r.account} (${r.impact >= 0 ? '+' : '-'}${money(Math.abs(r.impact))})`);
  const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : names[0];
  return `${head} ${list} explain ${pctStr(a.top3Share)} of the movement.`;
}

// ---- Number check: anything a rewrite says must already be in the data ----------

/** Pull every figure out of a piece of text, as numbers in base units. */
export function extractFigures(text) {
  const out = [];
  const re = /(-?\$?)(\d[\d,]*(?:\.\d+)?)\s*(%|[KkMmBb](?![a-z]))?/g;
  let m;
  while ((m = re.exec(text))) {
    const raw = m[0].trim();
    let v = parseFloat(m[2].replace(/,/g, ''));
    const unit = (m[3] || '').toUpperCase();
    if (unit === 'K') v *= 1e3; else if (unit === 'M') v *= 1e6; else if (unit === 'B') v *= 1e9;
    const isPct = unit === '%';
    if (!isPct && !m[1].includes('$') && !unit && /^(19|20)\d\d$/.test(m[2])) continue; // years
    if (!isPct && !m[1].includes('$') && !unit && v < 10) continue;                     // "two", "Q1" style small counts
    out.push({ raw, value: isPct ? v / 100 : v, pct: isPct });
  }
  return out;
}

/** Figures in `text` that don't match any figure in `allowedText` (after rounding). */
export function unsupportedFigures(text, allowedText) {
  const allowed = extractFigures(allowedText);
  const ok = f => allowed.some(a => a.pct === f.pct && (Math.abs(a.value - f.value) <= Math.max(0.006 * Math.abs(a.value), f.pct ? 0.005 : 500)));
  return extractFigures(text).filter(f => !ok(f));
}

// ---- CSV in / out ---------------------------------------------------------------

function splitRow(line) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur); return out.map(s => s.trim());
}

/** CSV with header: account,type,budget,actual[,prior][,driver]. type = revenue | expense. */
export function parseCSV(text) {
  const rows = text.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim());
  if (rows.length < 2) throw new Error('Need a header row and at least one line.');
  const head = splitRow(rows[0]).map(h => h.toLowerCase());
  const col = k => head.indexOf(k);
  for (const k of ['account', 'type', 'budget', 'actual']) if (col(k) < 0) throw new Error(`Missing column "${k}".`);
  const num = s => { const t = (s || '').replace(/[$,\s]/g, ''); const neg = /^\(.*\)$/.test(t); const v = parseFloat(t.replace(/[()]/g, '')); return isNaN(v) ? null : neg ? -v : v; };
  return rows.slice(1).map((l, i) => {
    const c = splitRow(l), type = (c[col('type')] || '').toLowerCase().startsWith('rev') ? 'revenue' : 'expense';
    const budget = num(c[col('budget')]), actual = num(c[col('actual')]);
    if (budget == null || actual == null) throw new Error(`Row ${i + 2}: budget and actual must be numbers.`);
    return { id: 'r' + i, account: c[col('account')], type, budget, actual,
      prior: col('prior') >= 0 ? num(c[col('prior')]) : null, driver: col('driver') >= 0 ? c[col('driver')] || '' : '' };
  });
}

export function toCSV(rows) {
  const q = s => /[",\n]/.test(s) ? `"${String(s).replace(/"/g, '""')}"` : s;
  return ['account,type,budget,actual,prior,variance,variance_pct,favorable,material,driver',
    ...rows.map(r => [q(r.account), r.type, r.budget, r.actual, r.prior ?? '', r.variance, (r.pct * 100).toFixed(1), r.favorable ? 'F' : 'U', r.material ? 'Y' : '', q(r.driver || '')].join(','))].join('\n');
}
