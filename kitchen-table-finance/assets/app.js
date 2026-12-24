import { retirement, safeSpend, rentVsBuy, payoff, doubling } from '../src/money.js';
import { lineChart, usd, usdK, pct, bindRange, revealOnScroll, onResize } from './chart.js';
import { mountFooter } from './site.js';

const $ = id => document.getElementById(id);
const S = await (await fetch('data/sample-household.json')).json();
const R = { ...S.retirement }, H = { ...S.home }, D = S.debts.map(d => ({ ...d })); let extra = S.extra;
const TEAL = '#0f766e', AMBER = '#f59e0b', INK = '#111';
const pct1 = v => (v * 100).toFixed(v * 100 % 1 ? (v * 1000 % 1 ? 2 : 1) : 0) + '%';
const yrs = m => m == null ? 'never' : m < 12 ? `${m} mo` : `${Math.floor(m / 12)} yr ${m % 12 ? (m % 12) + ' mo' : ''}`.trim();
let out = {};

function stat(k, v, s, cls = '') { return `<div class="stat ${cls}"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`; }
function stats() {
  const { r, safe, h, av, sb } = out;
  if (!r || !h || !av) return;
  $('stats').innerHTML =
    stat('Retirement odds', pct(r.success), `Spending ${usdK(R.spend)}/yr to age ${R.endAge}`, r.success >= 0.85 ? 'good' : r.success >= 0.7 ? 'warn' : 'bad') +
    stat('Spend for 90% odds', usdK(safe) + '<small style="font-size:15px;color:#999">/yr</small>', `vs. ${usdK(R.spend)} planned`) +
    stat('Buying pulls ahead', h.breakEven ? `Year ${h.breakEven}` : 'Never', h.breakEven ? 'Stay shorter, and renting wins' : 'Renting wins over 30 years', h.breakEven && h.breakEven <= 7 ? 'good' : h.breakEven ? 'warn' : 'bad') +
    stat('Debt-free', av.months ? yrs(av.months) : 'Never', av.months ? `Avalanche saves ${usd(sb.interest - av.interest)} vs. snowball` : 'Minimums don\'t cover the interest', av.months ? '' : 'bad');
}

// ---- retirement ----
function ctrls(boxId, obj, fmts, run) {
  $(boxId).querySelectorAll('input[data-k]').forEach(inp => {
    const k = inp.dataset.k; inp.value = obj[k];
    bindRange(inp, fmts[k] || String);
    inp.addEventListener('input', () => { obj[k] = +inp.value; run(); });
  });
}
function runRetire(fast) {
  if (R.retireAge <= R.age) R.retireAge = R.age + 1;
  const r = retirement(R);
  out.r = r; if (!fast) out.safe = safeSpend(R, 0.9);
  const cap = Math.max(...r.bands.map(b => b[3])) * 1.25;
  const c = (y, v) => [y, Math.min(cap, v)];
  lineChart($('fan'), {
    height: 300, yMin: 0, yMax: cap, xFmt: v => 'Age ' + v, yFmt: usdK,
    bands: [{ color: 'rgba(15,118,110,.10)', upper: r.ages.map((a, i) => c(a, r.bands[i][4])), lower: r.ages.map((a, i) => c(a, r.bands[i][0])) },
            { color: 'rgba(15,118,110,.18)', upper: r.ages.map((a, i) => c(a, r.bands[i][3])), lower: r.ages.map((a, i) => c(a, r.bands[i][1])) }],
    series: [{ name: 'Flat return', color: INK, dash: '5 5', width: 1.6, points: r.ages.map((a, i) => c(a, r.straight[i])) },
             { name: 'Median', color: TEAL, points: r.ages.map((a, i) => [a, r.bands[i][2]]) }],
    vlines: [{ x: R.retireAge, label: 'Retire', color: '#999' }],
    tipFmt: rows => { const i = rows[0].p[0] - R.age, b = r.bands[i]; return `<div>Age ${rows[0].p[0]}</div><div>Median: <b>${usdK(b[2])}</b></div><div>Bad luck (P10): <b>${usdK(b[0])}</b></div><div>Good luck (P90): <b>${usdK(b[4])}</b></div><div>Flat ${pct1(R.mean)}: <b>${usdK(r.straight[i])}</b></div>`; },
  });
  $('rres').innerHTML =
    `<div><div class="k">Chance the money lasts</div><div class="v big">${pct(r.success)}</div><div class="s">${r.medianFailAge ? `If it runs out, typically at ${Math.round(r.medianFailAge)}` : 'Lasts in every run'}</div></div>` +
    `<div><div class="k">For 90% odds, spend</div><div class="v">${usdK(out.safe)}/yr</div><div class="s">${out.safe < R.spend ? usdK(R.spend - out.safe) + ' less than planned' : 'You have room'}</div></div>` +
    `<div><div class="k">Median at retirement</div><div class="v">${usdK(r.atRetire[2])}</div><div class="s">Range ${usdK(r.atRetire[0])} – ${usdK(r.atRetire[4])}</div></div>`;
  stats();
}
let rt; const retireLater = () => { runRetire(true); clearTimeout(rt); rt = setTimeout(() => runRetire(false), 250); };

// ---- rent vs buy ----
function runHome() {
  const h = rentVsBuy(H); out.h = h;
  const be = h.breakEven;
  lineChart($('rvb'), {
    height: 300, xFmt: v => 'Year ' + v, yFmt: usdK,
    series: [{ name: 'Buy', color: TEAL, points: h.years.map(y => [y.year, y.buyer]) }, { name: 'Rent and invest', color: AMBER, points: h.years.map(y => [y.year, y.renter]) }],
    vlines: be ? [{ x: be, label: `Buying ahead from year ${be}`, color: TEAL }] : [],
  });
  const f = h.first, extraCost = f.own - f.pi;
  $('hres').innerHTML =
    `<div><div class="k">Month one, owning</div><div class="costs"><span>Mortgage (P&amp;I)</span><b>${usd(f.pi)}</b><span>Tax, insurance, upkeep</span><b>${usd(extraCost)}</b><span class="tot">Total</span><b class="tot">${usd(f.own)}</b></div></div>` +
    `<div><div class="k">Month one, renting</div><div class="v">${usd(f.rent)}</div><div class="s">${f.own > f.rent ? `Renter invests ${usd(f.own - f.rent)}/mo` : `Buyer invests ${usd(f.rent - f.own)}/mo`}</div></div>` +
    `<div><div class="k">After 30 years</div><div class="v big">${h.years[30].buyer >= h.years[30].renter ? 'Buy' : 'Rent'} +${usdK(Math.abs(h.years[30].buyer - h.years[30].renter))}</div><div class="s">${be ? `Sell before year ${be} and renting wins` : 'Renting stays ahead every year'}</div></div>`;
  stats();
}

// ---- debt ----
function drawDebts() {
  $('debts').innerHTML = D.map((d, i) => `<tr>
    <td><input data-i="${i}" data-k="name" value="${d.name}"></td>
    <td><input class="num" data-i="${i}" data-k="balance" value="${Math.round(d.balance).toLocaleString('en-US')}"></td>
    <td><input class="num" style="width:62px" data-i="${i}" data-k="apr" value="${(d.apr * 100).toFixed(1)}%"></td>
    <td><input class="num" style="width:62px" data-i="${i}" data-k="min" value="${d.min}"></td>
    <td><button class="del" data-del="${i}" title="Remove">×</button></td></tr>`).join('');
}
function runDebt() {
  if (!D.length) { $('debtc').innerHTML = ''; $('dres').innerHTML = ''; $('dorder').innerHTML = ''; out.av = out.sb = { months: 0, interest: 0, total: [0], order: [] }; stats(); return; }
  const av = payoff(D, extra, 'avalanche'), sb = payoff(D, extra, 'snowball'), mins = payoff(D, 0, 'avalanche'); out.av = av; out.sb = sb;
  const pts = t => t.map((v, m) => [m / 12, v]);
  lineChart($('debtc'), {
    height: 260, yMin: 0, xFmt: y => Number.isInteger(y) ? 'Year ' + y : 'Month ' + Math.round(y * 12), yFmt: usdK, xTicks: 6,
    series: [{ name: 'Minimums only', color: '#bbb', dash: '4 4', width: 1.6, points: pts(mins.total) }, { name: 'Snowball', color: AMBER, points: pts(sb.total) }, { name: 'Avalanche', color: TEAL, points: pts(av.total) }],
  });
  const fmtM = m => m == null ? 'Never' : yrs(m);
  $('dres').innerHTML =
    `<div><div class="k">Avalanche</div><div class="v big">${fmtM(av.months)}</div><div class="s">${usd(av.interest)} interest</div></div>` +
    `<div><div class="k">Snowball</div><div class="v">${fmtM(sb.months)}</div><div class="s">${usd(sb.interest)} interest</div></div>` +
    `<div><div class="k">Minimums only</div><div class="v" style="color:#999">${fmtM(mins.months)}</div><div class="s">${mins.months ? usd(mins.interest) + ' interest' : 'Interest outruns payments'}</div></div>`;
  const list = (p, c, t) => `<div><h4><i style="background:${c}"></i>${t}</h4><ol>${p.order.map(o => `<li><b>${o.name}</b> · ${o.paidOff ? 'paid off month ' + o.paidOff : 'not paid off'}</li>`).join('')}</ol></div>`;
  $('dorder').innerHTML = list(av, TEAL, 'Avalanche order') + list(sb, AMBER, 'Snowball order') +
    (mins.months && av.months && extra ? `<p class="note" style="grid-column:1/-1;margin:4px 0 0">The bigger lever is the extra ${usd(extra)}/mo: it saves <b>${usd(mins.interest - av.interest)}</b> and <b>${yrs(mins.months - av.months)}</b> vs. minimums only. Method choice: ${usd(sb.interest - av.interest)}.</p>` : '');
  stats();
}
$('debts').addEventListener('change', e => {
  const t = e.target, d = D[+t.dataset.i]; if (!d) return;
  const n = parseFloat(t.value.replace(/[$,%\s]/g, ''));
  if (t.dataset.k === 'name') d.name = t.value; else if (!isNaN(n)) d[t.dataset.k] = t.dataset.k === 'apr' ? n / 100 : Math.max(0, n);
  drawDebts(); runDebt();
});
$('debts').addEventListener('click', e => { const i = e.target.dataset.del; if (i != null) { D.splice(+i, 1); drawDebts(); runDebt(); } });
$('add-debt').addEventListener('click', () => { D.push({ name: 'New debt', balance: 5000, apr: 0.15, min: 100 }); drawDebts(); runDebt(); });
$('extra').value = extra; bindRange($('extra'), v => usd(v)); $('extra').addEventListener('input', e => { extra = +e.target.value; runDebt(); });

// rule of 72 card
const d7 = doubling(0.07);
$('r72').innerHTML = `Divide 72 by the rate to get the years it takes money to double. At 7%: <b>${d7.rule72.toFixed(1)}</b> years by the rule, <b>${d7.exact.toFixed(1)}</b> exactly. The same rule works against you: card debt at 24% doubles in about three years.`;

const money0 = v => usdK(v), p = v => pct1(v);
ctrls('rc', R, { age: String, retireAge: String, balance: money0, contrib: money0, spend: money0, mean: p, sd: p }, retireLater);
ctrls('hc', H, { price: money0, down: p, rate: p, rent: v => usd(v), appreciation: p, rentGrowth: p, invest: p, tax: p }, runHome);
drawDebts();
runRetire(false); runHome(); runDebt();
mountFooter('kitchen-table-finance');
revealOnScroll();
onResize(() => { runRetire(false); runHome(); runDebt(); });
