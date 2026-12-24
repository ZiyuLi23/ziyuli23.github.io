import { lcoh, powerFor, tornado } from '../src/lcoh.js';
import { lineChart, tornadoChart, pct, bindRange, revealOnScroll, onResize } from './chart.js';
import { mountFooter } from './site.js';

const $ = id => document.getElementById(id);
const S = await (await fetch('data/sample-plant.json')).json();
const P = { ...S.plant };
const kg$ = v => (v < 0 ? '-$' : '$') + Math.abs(v).toFixed(2);
const COL = { capital: '#0e7490', om: '#67e8f9', stack: '#a5b4fc', power: '#f59e0b', water: '#94a3b8' };
const NAME = { capital: 'Capital recovery', om: 'Fixed O&M', stack: 'Stack replacements', power: 'Electricity', water: 'Water' };
const LABEL = { power: 'Electricity price', cf: 'Capacity factor', capex: 'Installed cost', kwhPerKg: 'Energy use per kg', wacc: 'Cost of capital', om: 'Fixed O&M', life: 'Plant life', stackLife: 'Stack life' };
const FMT = {
  power: v => `$${v}/MWh`, cf: v => pct(v), kwhPerKg: v => `${v} kWh`, capex: v => `$${v.toLocaleString('en-US')}/kW`,
  om: v => pct(v, 1), stackLife: v => `${(v / 1000).toFixed(0)}k hours`, stackCost: v => pct(v), wacc: v => pct(v, 1),
  life: v => `${v} years`, credit: v => `$${v.toFixed(2)}/kg`,
};

function stat(k, v, s, cls = '') { return `<div class="stat ${cls}"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`; }

function render() {
  const r = lcoh(P), free = lcoh({ ...P, power: 0 }).total, need = powerFor(P, 4);
  const shares = Object.fromEntries(Object.entries(r.parts).map(([k, v]) => [k, v / r.gross]));
  $('stats').innerHTML =
    stat('Cost per kg', kg$(r.total), P.credit ? `${kg$(r.gross)} before the credit` : 'At the plant gate') +
    stat('Electricity share', pct(shares.power), `Capital is ${pct(shares.capital)}`) +
    stat('With free power', kg$(free), 'The floor set by the plant itself', free > 3 ? 'warn' : '') +
    stat('Power for $4/kg', need > 0 ? `$${need.toFixed(0)}<small style="font-size:15px;color:#999">/MWh</small>` : 'Not possible', need > 0 ? 'Everything else held' : 'Even free power won\'t do it at these settings', need > 0 ? 'good' : 'bad');
  $('lc').textContent = kg$(r.total);
  $('lc-sub').textContent = P.credit ? `${kg$(r.gross)} before a ${kg$(P.credit)} credit` : 'Before any credit';
  $('bar').innerHTML = Object.keys(r.parts).map(k => `<div style="width:${shares[k] * 100}%;background:${COL[k]}" title="${NAME[k]}"></div>`).join('');
  $('parts').innerHTML = Object.keys(r.parts).map(k => `<div class="part"><i style="background:${COL[k]}"></i><span>${NAME[k]}</span><b>${kg$(r.parts[k])}</b><em>${pct(shares[k])}</em></div>`).join('');
  const t = r.kg / 1000;
  $('facts').innerHTML = [
    ['Hydrogen per year', `${t.toLocaleString('en-US', { maximumFractionDigits: 0 })} t`],
    ['Hours running per year', Math.round(8760 * P.cf).toLocaleString('en-US')],
    ['Upfront capital', `$${(P.mw * 1000 * P.capex / 1e6).toFixed(1)}M`],
    ['Stack swaps over life', r.swaps.length ? `${r.swaps.length} (year ${r.swaps.join(', ')})` : 'None'],
    ['Capital recovery factor', r.crf.toFixed(4)],
  ].map(([a, b]) => `<div class="part" style="grid-template-columns:1fr auto"><span>${a}</span><b>${b}</b></div>`).join('');

  // utilization curve
  const prices = [...new Set([20, 40, 60, P.power])].sort((a, b) => a - b), cfs = Array.from({ length: 41 }, (_, i) => 0.15 + i * 0.02);
  const shade = ['#67e8f9', '#0e7490', '#164e63', '#0c4a6e'];
  const series = prices.map((pw, i) => ({ name: `$${pw}/MWh`, color: pw === P.power ? '#f59e0b' : shade[i % shade.length], width: pw === P.power ? 2.8 : 2, points: cfs.map(c => [c, lcoh({ ...P, power: pw, cf: c }).total]) }));
  const top = Math.min(15, Math.max(...series.map(s => s.points[0][1])));
  series.forEach(s => s.points = s.points.map(([x, y]) => [x, Math.min(y, top)]));
  const g = lineChart($('cfc'), { height: 300, series, yMin: 0, yMax: top, xFmt: v => pct(v), yFmt: v => '$' + v.toFixed(0), xTicks: 8,
    vlines: [{ x: P.cf, label: 'Your plant', color: '#f59e0b' }],
    tipFmt: rows => `<div>Capacity factor ${pct(rows[0].p[0])}</div>` + rows.map(x => `<div><i style="background:${x.s.color}"></i>${x.s.name}: <b>${kg$(x.p[1])}/kg</b></div>`).join('') });
  const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  Object.entries({ cx: g.xScale(P.cf), cy: g.yScale(Math.min(r.total, top)), r: 6, fill: '#f59e0b', stroke: '#fff', 'stroke-width': 2 }).forEach(([k, v]) => dot.setAttribute(k, v));
  $('cfc').appendChild(dot);
  $('cfl').innerHTML = series.map(s => `<span><i style="background:${s.color}"></i>${s.name}${s.color === '#f59e0b' ? ' (yours)' : ''}</span>`).join('');

  // tornado
  const items = tornado(P, S.ranges).map(x => ({ label: LABEL[x.key], low: x.low, high: x.high, note: nm => FMT[x.key](nm === 'Low' ? x.lo : x.hi) }));
  tornadoChart($('tor'), { items, base: r.total, fmt: kg$, lowColor: '#67e8f9', highColor: '#fca5a5' });
}

document.querySelectorAll('#ctl input[data-k]').forEach(inp => {
  const k = inp.dataset.k; inp.value = P[k]; bindRange(inp, FMT[k]);
  inp.addEventListener('input', () => { P[k] = +inp.value; render(); });
});
render();
mountFooter('hydrogen-lcoh');
revealOnScroll();
onResize(render);
