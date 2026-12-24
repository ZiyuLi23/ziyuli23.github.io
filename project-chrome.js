(() => {
  const target = document.getElementById('try')
    || document.getElementById('retire')
    || document.querySelector('.sec[id], main .tool, #stats');
  if (!target) return;
  const a = document.createElement('a');
  a.className = 'try-jump';
  a.href = '#' + (target.id || 'try');
  a.textContent = 'Try it';
  a.hidden = true;
  document.body.appendChild(a);
  const sync = () => {
    const r = target.getBoundingClientRect();
    const mobile = innerWidth <= 860;
    a.hidden = !mobile || scrollY < 220 || (r.top < innerHeight * 0.55 && r.bottom > 80);
  };
  addEventListener('scroll', sync, { passive: true });
  addEventListener('resize', sync);
  sync();

  const nl = document.getElementById('nl');
  if (nl && nl.tagName === 'TEXTAREA') {
    const fit = () => {
      nl.style.height = 'auto';
      nl.style.height = Math.max(96, nl.scrollHeight) + 'px';
    };
    nl.addEventListener('input', fit);
    fit();
  }
})();
