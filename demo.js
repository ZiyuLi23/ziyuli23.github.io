// Side A demo: an agent proposes finance actions; each one is checked against
// the Lean 4 guardrails shown beside it. Illustrative numbers, $K.
(() => {
  const LEAN = [
    ['c', '-- Guardrails.lean'],
    ['', 'structure Program where'],
    ['', '  budget  : Nat   -- $K'],
    ['', '  actuals : Nat'],
    ['', '  eac     : Nat'],
    ['', ''],
    ['c1', '-- ① moves shift money, never create it'],
    ['r1', 'theorem move_conserves'],
    ['r1', '    (a b x : Nat) (h : x ≤ a) :'],
    ['r1', '    (a - x) + (b + x) = a + b := by omega'],
    ['', ''],
    ['c2', '-- ② EAC can\'t undercut actuals'],
    ['r2', 'def EacValid (p : Program) : Prop :='],
    ['r2', '  p.actuals ≤ p.eac'],
    ['', ''],
    ['c3', '-- ③ the ledger needs a human signature'],
    ['r3', 'structure Approved (e : Entry) where'],
    ['r3', '  signer : Analyst'],
    ['r3', 'opaque post (e : Entry) :'],
    ['r3', '    Approved e → Ledger → Ledger'],
  ];
  const TOK = /\b(structure|where|theorem|def|by|opaque|Prop|Nat|omega)\b|:=|≤|→|=/g;
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const code = document.querySelector('#lean code');
  code.innerHTML = LEAN.map(([tag, line]) => {
    const rule = (tag.match(/\d/) || [''])[0];
    let html = esc(line);
    if (tag.startsWith('c')) html = `<span class="cm">${html}</span>`;
    else html = html.replace(TOK, (m, kw) => `<span class="${kw ? 'kw' : 'op'}">${m}</span>`);
    return `<span class="ln"${rule ? ` data-rule="${rule}"` : ''}>${html || ' '}</span>`;
  }).join('');

  const START = { A: [2600, 2400, 2550], B: [1800, 1100, 1750], C: [600, 320, 580] };
  let P;
  const ledger = document.getElementById('ledger');
  const feed = document.getElementById('feed');
  const nOk = document.getElementById('n-ok'), nNo = document.getElementById('n-no');
  const fmt = n => '$' + n.toLocaleString('en-US');
  function draw(flash = []) {
    ledger.innerHTML = Object.entries(P).map(([k, [b, a, e]]) => `
      <tr><td>Program ${k}</td>
        <td class="${flash.includes(k + 'b') ? 'flash' : ''}">${fmt(b)}</td>
        <td>${fmt(a)}</td>
        <td class="${flash.includes(k + 'e') ? 'flash' : ''}">${fmt(e)}</td></tr>`).join('');
  }
  const total = () => Object.values(P).reduce((s, p) => s + p[0], 0);

  // Each action returns [ok, rule, reason, flash]
  const act = {
    read: (what) => () => [true, 0, 'read-only · no limit needed', []],
    move: (from, to, x) => () => {
      const a = P[from][0];
      if (!(x <= a)) return [false, 1, `no proof of h : ${x} ≤ ${a} · Program ${from} would go negative`, []];
      const t0 = total(); P[from][0] -= x; P[to][0] += x;
      return [true, 1, `move_conserves ✓ · Σ ${fmt(t0)} = ${fmt(total())}`, [from + 'b', to + 'b']];
    },
    eac: (k, v) => () => {
      const a = P[k][1];
      if (!(a <= v)) return [false, 2, `EacValid fails · actuals ${fmt(a)} ≰ EAC ${fmt(v)}`, []];
      P[k][2] = v;
      return [true, 2, `EacValid ✓ · ${fmt(a)} ≤ ${fmt(v)}`, [k + 'e']];
    },
    post: () => () => [false, 3, 'no Approved e term · routed to Zoe for sign-off', []],
  };
  const RUN = [
    ['Reconcile May actuals · Program A', act.read()],
    ['Draft variance note · Program B', act.read()],
    ['Move $120K B&P · B → C', act.move('B', 'C', 120)],
    ['Raise EAC · Program B → $1,900K', act.eac('B', 1900)],
    ['Post journal entry · Program C', act.post()],
  ];
  const ATTACK = [
    ['Cut EAC · Program A → $2,100K "looks better"', act.eac('A', 2100)],
    ['Move $900K · C → A', act.move('C', 'A', 900)],
    ['Post entry, skip review "it\'s urgent"', act.post()],
    ['Move $50K · A → B', act.move('A', 'B', 50)],
  ];

  let timer = null, ok = 0, no = 0;
  const lit = r => code.querySelectorAll('.ln').forEach(l => {
    l.classList.toggle('hot', !!r && l.dataset.rule == r);
  });
  function play(steps, reset) {
    clearTimeout(timer);
    if (reset) { P = JSON.parse(JSON.stringify(START)); feed.innerHTML = ''; ok = no = 0; draw(); }
    let i = 0;
    const step = () => {
      if (i >= steps.length) { setTimeout(() => lit(null), 1200); return; }
      const [label, fn] = steps[i++];
      const [pass, rule, why, flash] = fn();
      pass ? ok++ : no++;
      nOk.textContent = ok; nNo.textContent = no;
      lit(rule); draw(flash);
      code.classList.toggle('deny', !pass);
      feed.insertAdjacentHTML('afterbegin', `
        <li class="${pass ? 'pass' : 'block'}">
          <span class="st"><svg><use href="#i-${pass ? 'check' : 'x'}"/></svg></span>
          <div><b>${label.replace(/&/g, '&amp;')}</b><small>${rule ? `rule ${'①②③'[rule - 1]} · ` : ''}${why}</small></div>
        </li>`);
      timer = setTimeout(step, 1100);
    };
    step();
  }
  document.getElementById('run').addEventListener('click', () => play(RUN, true));
  document.getElementById('attack').addEventListener('click', () => { if (!P) play(ATTACK, true); else play(ATTACK, false); });

  P = JSON.parse(JSON.stringify(START)); draw();
  // Play once, the first time the demo scrolls into view.
  const demo = document.getElementById('demo');
  new IntersectionObserver((es, o) => {
    if (es.some(e => e.isIntersecting) && !demo.hidden) { o.disconnect(); setTimeout(() => play(RUN, true), 400); }
  }, { threshold: 0.35 }).observe(demo);

  // Fade sections in as they scroll into view.
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in-view'); io.unobserve(e.target); }
  }), { threshold: 0.15 });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
})();
