import { simulate, probWithin, addWorkdays, order, cpm } from '../src/risk.js';
import { histChart, lineChart, usdK, pct, bindRange, revealOnScroll, onResize } from './chart.js';
import { mountFooter } from './site.js';

let project, res;
const opts = { dist: 'pert', runs: 10000, rho: 0.3, seed: 42 };
const $ = id => document.getElementById(id);
const fmtDate = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const dateOf = days => addWorkdays(project.start, days);
const short = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

function drawTables() {
  let crit = [];
  try { const o = order(project.tasks); const c = cpm(o, o.map(t => t.mode)).crit; crit = o.filter((_, i) => c[i]).map(t => t.id); } catch { /* shown on run */ }
  $('tasks').innerHTML = project.tasks.map((t, i) => `
    <tr>
      <td><input data-t="${i}" data-k="name" value="${t.name}" class="${crit.includes(t.id) ? 'crit' : ''}"></td>
      <td class="id">${t.id}</td>
      ${['min', 'mode', 'max'].map(k => `<td><input class="num" data-t="${i}" data-k="${k}" value="${t[k]}" inputmode="decimal"></td>`).join('')}
      <td><input class="deps" data-t="${i}" data-k="deps" value="${t.deps.join(', ')}"></td>
      <td><input class="num" style="width:64px" data-t="${i}" data-k="rate" value="${t.rate.toLocaleString('en-US')}"></td>
    </tr>`).join('');
  const opt = sel => project.tasks.map(t => `<option value="${t.id}"${t.id === sel ? ' selected' : ''}>${t.name}</option>`).join('');
  $('risks').innerHTML = project.risks.map((r, i) => `
    <tr>
      <td><input data-r="${i}" data-k="name" value="${r.name}"></td>
      <td><input class="num" data-r="${i}" data-k="p" value="${Math.round(r.p * 100)}%"></td>
      <td><input class="num" data-r="${i}" data-k="days" value="${r.days}"></td>
      <td><select data-r="${i}" data-k="task">${opt(r.task)}</select></td>
    </tr>`).join('');
}

function onEdit(e) {
  const t = e.target, k = t.dataset.k;
  if (!k) return;
  if (t.dataset.t !== undefined) {
    const task = project.tasks[+t.dataset.t];
    if (k === 'name') task.name = t.value;
    else if (k === 'deps') task.deps = t.value.split(/[,\s]+/).filter(Boolean);
    else task[k] = Math.max(0, +t.value.replace(/[$,]/g, '') || 0);
    if (['min', 'mode', 'max'].includes(k)) {           // keep min <= mode <= max
      task.mode = Math.max(task.min, task.mode); task.max = Math.max(task.mode, task.max);
    }
  } else {
    const r = project.risks[+t.dataset.r];
    if (k === 'p') r.p = Math.min(1, Math.max(0, (+t.value.replace('%', '') || 0) / 100));
    else if (k === 'days') r.days = Math.max(0, +t.value || 0);
    else r[k] = t.value;
  }
  drawTables(); run();
}
$('tasks').addEventListener('change', onEdit);
$('risks').addEventListener('change', onEdit);
$('add-task').addEventListener('click', () => {
  const last = project.tasks.at(-1);
  project.tasks.push({ id: 't' + (project.tasks.length + 1), name: 'New task', min: 5, mode: 8, max: 14, deps: last ? [last.id] : [], rate: 5000 });
  drawTables(); run();
});
$('add-risk').addEventListener('click', () => {
  project.risks.push({ name: 'New risk', p: 0.2, days: 5, task: project.tasks[0].id });
  drawTables(); run();
});

function seg(id, key, cast) {
  $(id).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $(id).querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    opts[key] = cast(b.dataset.v); run();
  });
}
seg('dist', 'dist', String);
seg('runs', 'runs', Number);
const rho = $('rho');
bindRange(rho, v => v.toFixed(2));
rho.addEventListener('change', () => { opts.rho = +rho.value; run(); });
rho.addEventListener('input', () => { opts.rho = +rho.value; schedule(); });
$('seed').addEventListener('change', e => { opts.seed = +e.target.value || 1; run(); });
$('reroll').addEventListener('click', () => { opts.seed = Math.floor(Math.random() * 99999) + 1; $('seed').value = opts.seed; run(); });

let pending;
const schedule = () => { clearTimeout(pending); pending = setTimeout(run, 60); };

function stat(k, v, s, cls = '') { return `<div class="stat ${cls}"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`; }

function run() {
  try { res = simulate(project.tasks, project.risks, opts); }
  catch (err) { $('drivers').innerHTML = `<p style="color:var(--bad)">${err.message}</p>`; return; }
  const { p, plan } = res;
  const planDate = dateOf(plan), p50 = dateOf(p.p50), p80 = dateOf(p.p80);
  const odds = res.pPlan;
  const oneIn = odds > 0 ? Math.round(1 / odds) : Infinity;
  $('lede').innerHTML = `The plan says <b>${short(planDate)}</b>. The odds say that's ${odds >= 0.5 ? 'a fair bet' : `a <b>1-in-${oneIn}</b> shot`}. Promise <b>${short(p80)}</b> instead.`;
  $('stats').innerHTML =
    stat('The plan', short(planDate), `${pct(odds)} chance of making it`, odds < 0.3 ? 'bad' : odds < 0.6 ? 'warn' : 'good') +
    stat('Coin flip · P50', short(p50), `${Math.round(p.p50 - plan)} working days after plan`) +
    stat('Safe to promise · P80', short(p80), `Late only 1 time in 5`, 'good') +
    stat('Cost at P80', usdK(res.cost.p80), `Plan ${usdK(res.planCost)} · +${pct(res.cost.p80 / res.planCost - 1)}`, res.cost.p80 > res.planCost * 1.1 ? 'warn' : '');
  $('runs-note').textContent = `${res.runs.toLocaleString()} runs · seed ${opts.seed}`;
  document.querySelector('.stack:last-child .card h3').firstChild.textContent = `Finish date, ${res.runs.toLocaleString()} futures `;

  // histogram
  const lo = Math.floor(res.sorted[0]), hi = Math.ceil(res.sorted.at(-1));
  const nb = Math.min(40, Math.max(10, hi - lo)), w = (hi - lo) / nb || 1;
  const bins = Array.from({ length: nb }, (_, i) => ({ x0: lo + i * w, x1: lo + (i + 1) * w, n: 0 }));
  for (const v of res.ends) bins[Math.min(nb - 1, Math.floor((v - lo) / w))].n++;
  bins.forEach(b => { b.color = b.x1 <= plan ? '#c4b5fd' : b.x0 >= p.p80 ? '#e9d5ff' : '#8b5cf6'; });
  histChart($('hist'), {
    bins, height: 230, xFmt: d => short(dateOf(d)),
    vlines: [
      { x: plan, label: 'Plan', color: '#dc2626', left: true },
      { x: p.p50, label: 'P50', color: '#111', row: 0 },
      { x: p.p80, label: 'P80', color: '#7c3aed', row: 1 },
    ],
    tipFmt: b => `${short(dateOf(b.x0))} – ${short(dateOf(b.x1))}<br><b>${(b.n / res.runs * 100).toFixed(1)}%</b> of futures`,
  });

  // S-curve
  const pts = [];
  for (let d = lo; d <= hi; d += Math.max(0.5, (hi - lo) / 120)) pts.push([d, probWithin(res, d)]);
  lineChart($('scurve'), {
    series: [{ name: 'Chance', color: '#7c3aed', points: pts, fill: 'rgba(124,58,237,.07)' }],
    hlines: [{ y: 0.8, label: '80%', color: '#7c3aed' }, { y: 0.5, label: '50%', color: '#999' }],
    vlines: [{ x: plan, label: 'Plan', color: '#dc2626' }],
    yMin: 0, yMax: 1, xFmt: d => short(dateOf(d)), yFmt: v => Math.round(v * 100) + '%', height: 210,
    tipFmt: rows => `By ${fmtDate(dateOf(rows[0].p[0]))}<br><b>${Math.round(rows[0].p[1] * 100)}%</b> chance`,
  });

  // date picker
  const pick = $('pick');
  pick.min = lo; pick.max = hi; pick.step = 1;
  if (!pick.dataset.touched) pick.value = Math.round(p.p80);
  syncPick();

  // drivers: sort by sensitivity
  const ts = [...res.tasks].sort((a, b) => b.sensitivity - a.sensitivity);
  $('drivers').innerHTML = `<div class="drv drv-head"><span>Task</span><span>Criticality</span><span>Sensitivity</span></div>` + ts.map(t => `
    <div class="drv"><span>${t.name}</span>
      <span class="m"><span class="b c"><i style="width:${(t.criticality * 100).toFixed(0)}%"></i></span><em>${pct(t.criticality)}</em></span>
      <span class="m"><span class="b s"><i style="width:${(Math.max(0, t.sensitivity) * 100).toFixed(0)}%"></i></span><em>${t.sensitivity.toFixed(2)}</em></span>
    </div>`).join('');
}

function syncPick() {
  const pick = $('pick');
  pick.style.setProperty('--p', ((pick.value - pick.min) / (pick.max - pick.min) * 100) + '%');
  $('pick-date').textContent = fmtDate(dateOf(+pick.value));
  $('pick-p').textContent = pct(probWithin(res, +pick.value));
}
$('pick').addEventListener('input', e => { e.target.dataset.touched = 1; syncPick(); });

mountFooter('schedule-risk');
revealOnScroll();
onResize(run);
fetch('data/sample-project.json').then(r => r.json()).then(j => { project = j; drawTables(); run(); });
