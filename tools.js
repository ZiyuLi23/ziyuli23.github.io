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

  // ---- The coffee habit ---------------------------------------------------------
  wire(document.getElementById('t-latte'), {
    daily: v => '$' + v.toFixed(2), years: v => v,
  }, (v, out) => {
    const m = Math.pow(1.07, 1 / 12) - 1, pm = v.daily * 365 / 12;
    let b = 0;
    for (let k = 0; k < v.years * 12; k++) b = b * (1 + m) + pm;
    tween(out('value'), b, n => usd(n, true));
    out('cups').textContent = (365 * v.years).toLocaleString('en-US');
  });

  // ---- Mortgage -------------------------------------------------------------------
  wire(document.getElementById('t-home'), {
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

  // Fade sections in as they scroll into view.
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in-view'); io.unobserve(e.target); }
  }), { threshold: 0.12, root: document.documentElement.classList.contains('js') ? document.querySelector('.stage') : null });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
})();
