import { analyze, draftLine, draftSummary, money, pctStr, parseCSV, toCSV, unsupportedFigures, extractFigures, PLACEHOLDER } from '../src/variance.js';
import { bridgeChart, usdK, pct, bindRange, revealOnScroll, onResize } from './chart.js';
import { mountFooter } from './site.js';

const $ = id => document.getElementById(id);
const opts = { abs: 50000, pct: 0.1, rule: 'or' };
let sample, title, lines, a, facts = '', auto = '', polished = null, view = 'draft';

function stat(k, v, s, cls = '') { return `<div class="stat ${cls}"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`; }
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const signed = n => (n >= 0 ? '+' : '-') + money(Math.abs(n));

function buildDraft() {
  const out = [`**${title}**`, '', draftSummary(a), ''];
  a.material.forEach(r => out.push('- ' + draftLine(r)));
  const rest = a.rows.length - a.material.length;
  if (rest) out.push('', `All other lines (${rest}) netted to ${signed(a.otherImpact)} against budget.`);
  return out.join('\n');
}

function render() {
  a = analyze(lines, opts);
  $('title').textContent = title;
  // table
  $('rows').innerHTML = a.rows.map((r, i) => `
    <tr class="${r.material ? 'mat' : ''}">
      <td class="acct">${esc(r.account)}</td>
      <td><input class="amt" data-i="${i}" data-k="budget" value="${Math.round(r.budget).toLocaleString('en-US')}"></td>
      <td><input class="amt" data-i="${i}" data-k="actual" value="${Math.round(r.actual).toLocaleString('en-US')}"></td>
      <td class="${r.favorable ? 'f' : 'u'}">${signed(r.variance)}</td>
      <td class="${r.favorable ? 'f' : 'u'}">${isFinite(r.pct) ? Math.round(r.pct * 100) + '%' : 'n/a'}</td>
      <td><input class="drv" data-i="${i}" data-k="driver" value="${esc(r.driver)}" placeholder="${r.material ? 'why? (needed)' : ''}"></td>
    </tr>`).join('');
  // stats
  const n = a.netImpact, top = a.material.slice(0, 3).map(r => r.account).join(', ');
  $('stats').innerHTML =
    stat('Operating income', signed(n), `vs. budget · ${money(a.actualOI)} actual, ${money(a.budgetOI)} plan`, n >= 0 ? 'good' : 'bad') +
    stat('Lines to explain', `${a.material.length} <small style="font-size:15px;color:#999">of ${a.rows.length}</small>`, `Over ${usdK(opts.abs)} ${opts.rule === 'or' ? 'or' : 'and'} ${pct(opts.pct)}`) +
    stat('Top three explain', pctStr(a.top3Share), top || 'Nothing material') +
    stat('Reasons still needed', a.needDriver, a.needDriver ? 'Blanks left for a person, on purpose' : 'Every material line has a why', a.needDriver ? 'warn' : 'good');
  // bridge
  bridgeChart($('bridge'), {
    fmt: usdK,
    steps: [{ label: 'Budget OI', value: a.budgetOI, total: true },
      ...a.material.map(r => ({ label: r.account, value: r.impact })),
      ...(a.rows.length > a.material.length ? [{ label: 'All other', value: a.otherImpact }] : []),
      { label: 'Actual OI', value: a.actualOI, total: true }],
  });
  // draft + the facts a rewrite is allowed to quote
  auto = buildDraft();
  facts = auto + '\n' + a.rows.map(r => [r.budget, r.actual, r.variance, r.prior ?? 0, r.yoy ?? 0].map(money).join(' ') + ' ' + pctStr(r.pct) + (r.yoyPct != null ? ' ' + pctStr(r.yoyPct) : '')).join('\n');
  polished = null; setView('draft');
}

function setView(v) {
  view = v;
  $('view').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
  $('view').querySelector('[data-v=polish]').disabled = !polished;
  $('draft').value = v === 'polish' ? polished : auto;
  check();
}

function check() {
  const text = $('draft').value, bad = unsupportedFigures(text, facts);
  const nFig = extractFigures(text).length, holes = text.split(PLACEHOLDER).length - 1;
  const el = $('check');
  if (bad.length) {
    el.className = 'check bad';
    el.innerHTML = `<svg class="i"><use href="assets/icons.svg#alert"/></svg><span><b>${bad.length} figure${bad.length > 1 ? 's' : ''} not in the data:</b> ${[...new Set(bad.map(b => b.raw))].map(x => `<code>${esc(x)}</code>`).join(' ')}. Fix or remove before sending.</span>`;
  } else if (holes) {
    el.className = 'check todo';
    el.innerHTML = `<svg class="i"><use href="assets/icons.svg#pen"/></svg><span>All ${nFig} figures trace to the data. <b>${holes} line${holes > 1 ? 's' : ''} still need${holes > 1 ? '' : 's'} a reason</b>: type it in the table.</span>`;
  } else {
    el.className = 'check ok';
    el.innerHTML = `<svg class="i"><use href="assets/icons.svg#check"/></svg><span>All ${nFig} figures trace to the data, and every material line has a reason. Ready to send.</span>`;
  }
}

// ---- edits ----
$('rows').addEventListener('change', e => {
  const t = e.target, r = lines[+t.dataset.i]; if (!r) return;
  if (t.dataset.k === 'driver') r.driver = t.value;
  else { const v = parseFloat(t.value.replace(/[$,\s]/g, '')); if (!isNaN(v)) r[t.dataset.k] = v; }
  render();
});
$('draft').addEventListener('input', () => { if (view === 'polish') polished = $('draft').value; else auto = $('draft').value; check(); });
$('view').addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) setView(b.dataset.v); });
[['abs', usdK], ['pct', v => pct(v)]].forEach(([id, fmt]) => {
  const inp = $(id); bindRange(inp, fmt); inp.addEventListener('input', () => { opts[id] = +inp.value; render(); });
});
$('rule').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  opts.rule = b.dataset.v; $('rule').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); render();
});
$('file').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try { lines = parseCSV(await f.text()); title = f.name.replace(/\.csv$/i, ''); $('err').textContent = ''; render(); }
  catch (err) { $('err').textContent = err.message; }
  e.target.value = '';
});
$('reset').addEventListener('click', () => { load(); });
const save = (name, text, type) => { const u = URL.createObjectURL(new Blob([text], { type })); const l = Object.assign(document.createElement('a'), { href: u, download: name }); l.click(); URL.revokeObjectURL(u); };
$('dl-csv').addEventListener('click', () => save('variance-table.csv', toCSV(a.rows), 'text/csv'));
$('dl-md').addEventListener('click', () => save('variance-commentary.md', $('draft').value, 'text/markdown'));
$('copy').addEventListener('click', async () => { await navigator.clipboard.writeText($('draft').value); const b = $('copy'), t = b.innerHTML; b.lastChild.textContent = 'Copied'; setTimeout(() => (b.innerHTML = t), 1200); });

// ---- optional polish, the user's own key, straight to the Claude API ----
const SYSTEM = `You edit month-end variance commentary for a finance team.
Rewrite the draft so it reads like an experienced controller wrote it: plain, active, specific, no filler.
Rules you must follow:
- Use only the figures that appear in the draft. Do not add, recompute, or round any number differently.
- Do not add causes, explanations, or forecasts that are not in the draft.
- Keep every "${PLACEHOLDER}" marker exactly as written, so the reader knows a reason is still missing.
- Keep the bold title line, the summary paragraph first, and one bullet per line item, in the same order.
Return only the rewritten commentary in Markdown.`;

$('polish').addEventListener('click', async () => {
  const key = $('key').value.trim(), btn = $('polish');
  if (!key) { $('key').focus(); return; }
  btn.disabled = true; btn.textContent = 'Polishing…';
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true', 'anthropic-beta': 'server-side-fallback-2026-07-01',
      },
      body: JSON.stringify({
        model: 'claude-opus-5-5', max_tokens: 4000, output_config: { effort: 'low' }, fallbacks: 'default',
        system: SYSTEM, messages: [{ role: 'user', content: auto }],
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`);
    if (data.stop_reason === 'refusal') throw new Error('The model declined this request.');
    polished = data.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
    setView('polish');
  } catch (err) {
    $('check').className = 'check bad';
    $('check').innerHTML = `<svg class="i"><use href="assets/icons.svg#alert"/></svg><span>Polish failed: ${esc(err.message)}. The draft is unchanged.</span>`;
  } finally { btn.disabled = false; btn.textContent = 'Polish'; }
});

function load() { lines = structuredClone(sample.lines); title = sample.title; $('err').textContent = ''; render(); }
sample = await (await fetch('data/sample-month.json')).json();
load();
mountFooter('variance-notes');
revealOnScroll();
onResize(render);
