(() => {
  'use strict';
  // Preserve direct links, including nested sections and repeated visits to the same hash.
  function reveal(hash) {
    if (!hash || hash === '#top') return;
    let id;
    try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
    const target = document.getElementById(id);
    if (!target) return;
    const section = id === 'visitStamp' ? document.getElementById('homeStamp') : target;
    for (let node = section; node; node = node.parentElement) {
      if (node.tagName === 'DETAILS') node.open = true;
    }
    requestAnimationFrame(() => {
      if (id === 'portalBeginner') target.focus({preventScroll:true});
      target.scrollIntoView({block:'start', behavior:'auto'});
    });
  }
  document.addEventListener('click', event => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href^="#"]');
    if (link) reveal(link.hash);
  });
  window.addEventListener('hashchange', () => reveal(location.hash));
  reveal(location.hash);
})();
