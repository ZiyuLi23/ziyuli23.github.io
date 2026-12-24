import { analyze, parseCSV } from '../src/evm.js';
import { lineChart, usdK, revealOnScroll, onResize } from './chart.js';
import { mountFooter } from './site.js';

const tbody = document.getElementById('rows');
const bacIn = document.getElementById('bac');
let rows = [], bac = 0;

const money = v => (v === '' || v == null ? '' : Math.round(v).toLocaleString('en-US'));
const parseMoney = s => (s.trim() === '' ? '' : +s.replace(/[$,\s]/g, ''));
const monthLabel = p => {
  const m = /^(\d{4})-(\d{2})$/.exec(p);
  return m ? new Date(+m[1], +m[2] - 1, 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' }) : p;
};

function drawTable() {
  tbody.innerHTML = rows.map((r, i) => `
    <tr><td>${monthLabel(r.period)}</td>
      ${['pv', 'ev', 'ac'].map(k => `<td><input data-i="${i}" data-k="${k}" value="${money(r[k])}" inputmode="numeric" aria-label="${k.toUpperCase()} ${r.period}"></td>`).join('')}
    </tr>`).join('');
  bacIn.value = money(bac);
}

tbody.addEventListener('change', e => {
  const t = e.target; if (!t.dataset.k) return;
  rows[+t.dataset.i][t.dataset.k] = parseMoney(t.value);
  t.value = money(rows[+t.dataset.i][t.dataset.k]);
  update();
});
bacIn.addEventListener('change', () => { bac = parseMoney(bacIn.value) || 0; bacIn.value = money(bac); update(); });

function stat(k, v, s, cls = '') {
  return `<div class="stat ${cls}"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`;
}
const tone = v => (v < 0.9 ? 'bad' : v < 0.95 ? 'warn' : 'good');

function update() {
  let r;
  try { r = analyze(rows, bac); } catch (err) { document.getElementById('flags').innerHTML = `<li class="bad"><span class="dot"></span>${err.message}</li>`; return; }
  window.__evm = r;
  const months = rows.map(x => x.period);
  const addMonths = (n) => {
    const m = /^(\d{4})-(\d{2})$/.exec(months[0]);
    if (!m || !isFinite(n)) return `${n.toFixed(1)} months`;
    const d = new Date(+m[1], +m[2] - 1 + Math.ceil(n) - 1, 1);
    return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  };
  const eacs = Object.values(r.eac);
  const lo = Math.min(...eacs), hi = Math.max(...eacs);

  document.getElementById('stats').innerHTML =
    stat('Cost efficiency · CPI', r.cpi.toFixed(2), `Each $1 spent earns ${(r.cpi * 100).toFixed(0)}¢ of planned work`, tone(r.cpi)) +
    stat('Schedule · SPI(t)', r.spit.toFixed(2), `${r.es.toFixed(1)} months of work done in ${r.at}`, tone(r.spit)) +
    stat('Likely final cost', usdK(r.eac.cpi), `Range ${usdK(lo)}–${usdK(hi)} vs. BAC ${usdK(r.bac)}`, r.vac < 0 ? (r.vac / r.bac < -0.05 ? 'bad' : 'warn') : 'good') +
    stat('Likely finish', addMonths(r.forecastPeriods), `Plan: ${addMonths(r.pd)} · ${(r.forecastPeriods - r.pd).toFixed(1)} months late`, r.forecastPeriods - r.pd > 1 ? 'bad' : r.forecastPeriods - r.pd > 0.25 ? 'warn' : 'good');

  // S-curve with forecast
  const idx = i => i + 1;
  const pvPts = r.pvCum.map((v, i) => [idx(i), v]);
  const evPts = r.series.map((s, i) => [idx(i), s.ev]);
  const acPts = r.series.map((s, i) => [idx(i), s.ac]);
  const fEnd = Math.max(r.forecastPeriods, r.pd);
  const fcPts = [[r.at, r.ac], [fEnd, r.eac.cpi]];
  const fmtX = x => {
    const m = /^(\d{4})-(\d{2})$/.exec(months[0]);
    if (!m) return months[Math.round(x) - 1] || `M${Math.round(x)}`;
    return new Date(+m[1], +m[2] - 2 + Math.round(x), 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
  };
  lineChart(document.getElementById('scurve'), {
    series: [
      { name: 'PV', color: '#94a3b8', points: pvPts },
      { name: 'EV', color: '#1d4ed8', points: evPts, fill: 'rgba(29,78,216,.06)' },
      { name: 'AC', color: '#dc2626', points: acPts },
      { name: 'Forecast AC', color: '#dc2626', points: fcPts, dash: '5 5', width: 1.6 },
    ],
    hlines: [{ y: r.bac, label: 'BAC ' + usdK(r.bac), color: '#64748b' }],
    vlines: [{ x: r.at, label: 'Today', color: '#111' }],
    xMin: 1, xMax: Math.max(rows.length, Math.ceil(fEnd)), xFmt: fmtX, yFmt: usdK, height: 300,
  });

  lineChart(document.getElementById('trend'), {
    series: [
      { name: 'CPI', color: '#1d4ed8', points: r.series.map((s, i) => [idx(i), s.cpi]) },
      { name: 'SPI(t)', color: '#7c3aed', points: r.series.map((s, i) => [idx(i), s.spit]) },
    ],
    hlines: [{ y: 1, label: 'On plan', color: '#16a34a' }, { y: 0.9, label: '0.90', color: '#dc2626' }],
    xFmt: fmtX, yFmt: v => v.toFixed(2), yMin: 0.75, yMax: 1.1, height: 220,
  });

  const names = {
    budgetRate: ['At budget rate', 'Remaining work goes to plan'],
    cpi: ['At cumulative CPI', 'Past efficiency continues'],
    cpi3: ['At last-3-month CPI', 'Recent efficiency continues'],
    cpiSpi: ['Cost × schedule', 'Behind schedule costs extra'],
  };
  const max = Math.max(hi, r.bac) * 1.04;
  document.getElementById('eacs').innerHTML = Object.entries(r.eac).map(([k, v]) => `
    <div class="eac-row">
      <span>${names[k][0]}<small>${names[k][1]}</small></span>
      <span class="bar"><i style="width:${(v / max * 100).toFixed(1)}%"></i><b style="left:${(r.bac / max * 100).toFixed(1)}%"></b></span>
      <span>${usdK(v)}</span>
    </div>`).join('');

  document.getElementById('flags').innerHTML = r.flags.map(f => `<li class="${f.level}"><span class="dot"></span><span>${f.text}</span></li>`).join('');
  document.getElementById('bac-note').textContent = `TCPI to BAC ${isFinite(r.tcpiBac) ? r.tcpiBac.toFixed(2) : '–'}`;
}

async function loadSample() {
  const text = await (await fetch('data/sample-program.csv')).text();
  rows = parseCSV(text); bac = 12_000_000;
  drawTable(); update();
}

document.getElementById('reset').addEventListener('click', loadSample);
document.getElementById('file').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    rows = parseCSV(await f.text());
    bac = rows.reduce((s, r) => s + (+r.pv || 0), 0);
    drawTable(); update();
  } catch (err) { alert(err.message); }
  e.target.value = '';
});
document.getElementById('dl').addEventListener('click', () => {
  const r = window.__evm; if (!r) return;
  const head = 'period,pv_cum,ev_cum,ac_cum,cv,sv,cpi,spi,es,spi_t';
  const body = r.series.map(s => [s.period, s.pv, s.ev, s.ac, s.cv, s.sv, s.cpi.toFixed(4), s.spi.toFixed(4), s.es.toFixed(3), s.spit.toFixed(4)].join(','));
  const summary = [`# BAC,${r.bac}`, `# EAC budget rate,${r.eac.budgetRate.toFixed(0)}`, `# EAC CPI,${r.eac.cpi.toFixed(0)}`, `# EAC CPI3,${r.eac.cpi3.toFixed(0)}`, `# EAC CPIxSPI,${r.eac.cpiSpi.toFixed(0)}`, `# TCPI(BAC),${r.tcpiBac.toFixed(4)}`, `# Forecast duration (months),${r.forecastPeriods.toFixed(2)}`];
  const blob = new Blob([[head, ...body, '', ...summary].join('\n')], { type: 'text/csv' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'evm-results.csv' });
  a.click(); URL.revokeObjectURL(a.href);
});

mountFooter('evm-dashboard');
onResize(update);
revealOnScroll();
loadSample();
