// Case-study drawer for the five Side A projects. Content lives in the page.
(() => {
  const drawer = document.getElementById('case-drawer');
  if (!drawer) return;
  const body = document.getElementById('case-body');
  const title = document.getElementById('case-title');
  const closeBtn = drawer.querySelector('.case-close');
  let lastFocus = null;

  function fill(id) {
    const src = document.getElementById('case-' + id);
    if (!src) return false;
    title.textContent = src.dataset.title || 'Case study';
    body.innerHTML = src.innerHTML;
    return true;
  }

  function open(id, opener) {
    if (!fill(id)) return;
    lastFocus = opener || document.activeElement;
    if (typeof drawer.showModal === 'function') drawer.showModal();
    else drawer.setAttribute('open', '');
    closeBtn.focus();
  }

  function close() {
    if (drawer.open) drawer.close();
    else drawer.removeAttribute('open');
  }

  document.querySelectorAll('.case-open').forEach(btn => {
    btn.addEventListener('click', () => open(btn.dataset.case, btn));
  });
  closeBtn.addEventListener('click', close);
  drawer.addEventListener('click', e => { if (e.target === drawer) close(); });
  drawer.addEventListener('close', () => { lastFocus && lastFocus.focus(); lastFocus = null; });
  drawer.addEventListener('cancel', e => { e.preventDefault(); close(); });
})();
