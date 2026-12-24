// Little finance tools on side A. Everything runs in the browser; nothing is stored.
(() => {
  const usd = (n, compact) => compact && Math.abs(n) >= 1e6
    ? '$' + (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + 'M'
    : '$' + Math.round(n).toLocaleString('en-US');

  // Animate big numbers toward their new value.
  const tweens = new WeakMap();
  function tween(el, to, fmt) {
    const from = tweens.get(el)?.value ?? to;
    const t0 = performance.now(), dur = 380;
    const state = { value: from };
    tweens.set(el, state);
    const tick = now => {
      if (tweens.get(el) !== state) return;
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      state.value = from + (to - from) * e;
      el.textContent = fmt(state.value);
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function wire(root, labels, compute) {
    const inputs = [...root.querySelectorAll('input[type=range]')];
    const out = n => root.querySelector(`[data-out="${n}"]`);
    const update = () => {
      const v = {};
      inputs.forEach(i => {
        v[i.name] = +i.value;
        i.style.setProperty('--p', ((i.value - i.min) / (i.max - i.min) * 100) + '%');
        i.previousElementSibling.textContent = labels[i.name](+i.value);
      });
      compute(v, out);
    };
    inputs.forEach(i => i.addEventListener('input', update));
    update();
  }

  // ---- Retirement ------------------------------------------------------------
  const retire = document.getElementById('t-retire');
  if (retire) {
  const age = retire.querySelector('[name=age]'), ret = retire.querySelector('[name=retire]');
  wire(retire, {
    age: v => v, retire: v => v, saved: v => usd(v, true), monthly: v => usd(v), ret: v => v + '%',
  }, (v, out) => {
    if (v.retire <= v.age) { ret.value = v.age + 1; v.retire = v.age + 1; }
    const real = (1 + v.ret / 100) / 1.025 - 1;            // after 2.5% inflation
    const m = Math.pow(1 + real, 1 / 12) - 1;
    const pts = [v.saved];
    let b = v.saved;
    for (let y = v.age; y < v.retire; y++) {
      for (let k = 0; k < 12; k++) b = b * (1 + m) + v.monthly;
      pts.push(b);
    }
    const put = v.saved + v.monthly * 12 * (v.retire - v.age);
    tween(out('balance'), b, n => usd(n, true));
    tween(out('income'), b * 0.04 / 12, n => usd(n));
    out('mult').textContent = (put ? b / put : 0).toFixed(1) + '×';
    // chart
    const max = Math.max(...pts) || 1, n = pts.length - 1 || 1;
    const xy = pts.map((p, i) => `${(i / n * 300).toFixed(1)},${(118 - p / max * 110).toFixed(1)}`);
    retire.querySelector('.line').setAttribute('d', 'M' + xy.join('L'));
    retire.querySelector('.area').setAttribute('d', 'M0,120L' + xy.join('L') + 'L300,120Z');
  });
  }

  // ---- The coffee habit ---------------------------------------------------------
  if (document.getElementById('t-latte')) wire(document.getElementById('t-latte'), {
    daily: v => '$' + v.toFixed(2), years: v => v,
  }, (v, out) => {
    const m = Math.pow(1.07, 1 / 12) - 1, pm = v.daily * 365 / 12;
    let b = 0;
    for (let k = 0; k < v.years * 12; k++) b = b * (1 + m) + pm;
    tween(out('value'), b, n => usd(n, true));
    out('cups').textContent = (365 * v.years).toLocaleString('en-US');
  });

  // ---- Mortgage -------------------------------------------------------------------
  if (document.getElementById('t-home')) wire(document.getElementById('t-home'), {
    price: v => usd(v, true), down: v => v + '%', rate: v => v.toFixed(3).replace(/0+$/, '').replace(/\.$/, '') + '%',
  }, (v, out) => {
    const P = v.price * (1 - v.down / 100), r = v.rate / 100 / 12, n = 360;
    const pmt = P * r / (1 - Math.pow(1 + r, -n));
    const paid = pmt * n;
    tween(out('pmt'), pmt, n => usd(n));
    out('prin').textContent = usd(P, true);
    out('int').textContent = usd(paid - P, true);
    out('pbar').style.width = (P / paid * 100).toFixed(1) + '%';
  });

  const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + usd(Math.abs(n), true);
  const idx = n => Number.isFinite(n) ? n.toFixed(2) : '—';
  const meter = (el, value) => {
    if (!el) return;
    const t = Number.isFinite(value) ? Math.max(0, Math.min(1.5, value)) / 1.5 : 0;
    el.style.width = (t * 100).toFixed(1) + '%';
    el.closest('.meter-row').classList.toggle('is-low', Number.isFinite(value) && value < 0.95);
    el.closest('.meter-row').classList.toggle('is-ok', Number.isFinite(value) && value >= 0.95);
  };

  // ---- EAC / CPI ----------------------------------------------------------------
  const eac = document.getElementById('t-eac');
  if (eac) wire(eac, {
    bac: v => usd(v, true), ev: v => usd(v, true), ac: v => usd(v, true), pv: v => usd(v, true),
  }, (v, out) => {
    const cpi = v.ac ? v.ev / v.ac : NaN;
    const spi = v.pv ? v.ev / v.pv : NaN;
    const cv = v.ev - v.ac, sv = v.ev - v.pv;
    const eacCpi = cpi ? v.bac / cpi : NaN;
    const eacBud = v.ac + (v.bac - v.ev);
    if (Number.isFinite(cpi)) tween(out('cpi'), cpi, n => n.toFixed(2));
    else out('cpi').textContent = '—';
    out('spi').textContent = idx(spi);
    out('cv').textContent = signed(cv);
    out('sv').textContent = signed(sv);
    out('eac1').textContent = Number.isFinite(eacCpi) ? usd(eacCpi, true) : '—';
    out('eac2').textContent = usd(eacBud, true);
    meter(out('cpiBar'), cpi);
    meter(out('spiBar'), spi);
    const note = out('note');
    if (!Number.isFinite(cpi) || !Number.isFinite(spi)) note.textContent = 'Enter a non-zero actual cost and planned value.';
    else if (cpi >= 1 && spi >= 1) note.textContent = 'At or ahead of the plan on cost and schedule.';
    else if (cpi < 1 && spi < 1) note.textContent = 'Behind on both cost and schedule. The CPI forecast sits above BAC.';
    else if (cpi < 1) note.textContent = 'Cost is the tighter constraint. Watch EAC = BAC / CPI.';
    else note.textContent = 'Schedule is the tighter constraint. SPI is below 1.00.';
  });

  // ---- Variance & sensitivity ---------------------------------------------------
  const sens = document.getElementById('t-sens');
  if (sens) wire(sens, {
    qb: v => v.toLocaleString('en-US'), qa: v => v.toLocaleString('en-US'),
    pb: v => usd(v), pa: v => usd(v), cb: v => usd(v), ca: v => usd(v),
  }, (v, out) => {
    const budget = v.qb * (v.pb - v.cb);
    const actual = v.qa * (v.pa - v.ca);
    const volume = (v.qa - v.qb) * (v.pb - v.cb);
    const price = (v.pa - v.pb) * v.qa;
    const cost = -(v.ca - v.cb) * v.qa;
    const total = actual - budget;
    const drivers = [
      { key: 'vol', name: 'Volume', value: volume },
      { key: 'rate', name: 'Rate / price', value: price },
      { key: 'cost', name: 'Cost / efficiency', value: cost },
    ];
    const top = drivers.reduce((a, b) => Math.abs(b.value) > Math.abs(a.value) ? b : a);
    tween(out('total'), total, n => signed(n));
    out('budget').textContent = usd(budget, true);
    out('actual').textContent = usd(actual, true);
    out('vol').textContent = signed(volume);
    out('rate').textContent = signed(price);
    out('cost').textContent = signed(cost);
    out('lead').textContent = Math.abs(total) < 1 ? 'No material variance.' : top.name + ' dominates.';
    const max = Math.max(...drivers.map(d => Math.abs(d.value)), 1);
    drivers.forEach(d => {
      const bar = out(d.key + 'Bar');
      bar.style.width = (Math.abs(d.value) / max * 100).toFixed(1) + '%';
      bar.classList.toggle('neg', d.value < 0);
      bar.closest('.bridge-row').classList.toggle('lead', d === top && Math.abs(total) >= 1);
    });
  });

  // ---- Little tools tabs --------------------------------------------------------
  const tabs = document.querySelector('.tool-tabs');
  if (tabs) {
    const buttons = [...tabs.querySelectorAll('[role=tab]')];
    const show = id => {
      buttons.forEach(b => {
        const on = b.getAttribute('aria-controls') === id;
        b.setAttribute('aria-selected', on);
        b.tabIndex = on ? 0 : -1;
        document.getElementById(b.getAttribute('aria-controls')).hidden = !on;
      });
    };
    tabs.addEventListener('click', e => {
      const b = e.target.closest('[role=tab]');
      if (b) show(b.getAttribute('aria-controls'));
    });
    tabs.addEventListener('keydown', e => {
      const i = buttons.indexOf(document.activeElement);
      if (i < 0) return;
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      const n = e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1
        : (i + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
      buttons[n].focus();
      show(buttons[n].getAttribute('aria-controls'));
    });
  }

  // Fade sections in as they scroll into view.
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in-view'); io.unobserve(e.target); }
  }), { threshold: 0.12, root: document.documentElement.classList.contains('js') ? document.querySelector('.stage') : null });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
})();
