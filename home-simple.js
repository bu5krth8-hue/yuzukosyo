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

  // Keep visual and keyboard order together. Reuse the one shared BGM player.
  const nav = document.getElementById('shortcutMenuLinks');
  if (!nav) return;
  const mobile = matchMedia('(max-width: 760px), (orientation: landscape) and (pointer: coarse) and (max-height: 500px)');
  const town = nav.querySelector('a[href="#yuzuTown"]');
  const shop = nav.querySelector('a[href="#appSalesShop"]');
  const stamp = nav.querySelector('a[href="#visitStamp"]');
  const draw = nav.querySelector('a[href="#omikuji"]');
  const updates = nav.querySelector('a[href="#updates"]');
  const toggle = document.querySelector('.mobile-shortcut-toggle');
  const links = nav.querySelectorAll('a[href]:not([tabindex])');
  let musicHome;

  function arrange() {
    const focused = document.activeElement;
    // WebKit may skip native links when using a keyboard on a touch screen.
    for (const link of links) {
      if (mobile.matches) link.tabIndex = 0;
      else link.removeAttribute('tabindex');
    }
    if (town && shop && stamp && draw) {
      const first = mobile.matches ? town : shop;
      const second = mobile.matches ? shop : town;
      if (stamp.previousElementSibling !== first) stamp.before(first);
      if (draw.previousElementSibling !== second) draw.before(second);
    }
    // Keep supplemental search matches in the same tab sequence as the main links.
    const extra = nav.querySelector('.destination-extra-links');
    const status = nav.querySelector('.destination-search-status');
    const end = mobile.matches ? updates : nav.querySelector('.base-personal-tools');
    if (end && extra && status && extra.previousElementSibling !== end) end.after(extra, status);
    const music = nav.querySelector('#yuzuMusicSeat');
    if (music && updates) {
      if (mobile.matches) {
        musicHome ||= music.nextElementSibling;
        (status || updates).after(music);
      } else if (musicHome) {
        musicHome.before(music);
        musicHome = null;
      }
    }
    if (nav.contains(focused) && document.activeElement !== focused) focused.focus({preventScroll:true});
  }
  arrange();
  mobile.addEventListener('change', arrange);
  // The account script can finish after the deferred home scripts.
  if (!nav.querySelector('#yuzuMusicSeat')) {
    document.querySelector('script[src^="/yuzu-access.js"]')?.addEventListener('load', arrange, {once:true});
  }
  toggle?.addEventListener('click', () => {
    if (toggle.getAttribute('aria-expanded') !== 'true') return;
    if (mobile.matches) nav.scrollTop = 0;
    // A touch on the toggle after Escape can blur it before the click in WebKit.
    if (document.activeElement === document.body) toggle.focus({preventScroll:true});
  });
  nav.addEventListener('click', event => {
    const button = event.target.closest('button, summary');
    if (!button) return;
    // Stop hides itself. Keep focus on the player instead of closing the menu.
    if (button.matches('.yuzu-bgm-stop')) {
      nav.querySelector('.yuzu-bgm-toggle')?.focus({preventScroll:true});
    } else if (document.activeElement === document.body && !button.hidden) {
      button.focus({preventScroll:true});
    }
    if (!mobile.matches || !button.matches('.yuzu-bgm-fab[aria-expanded="true"]')) return;
    const panel = nav.querySelector('#yuzuBgmPanel');
    if (!panel) return;
    const bounds = nav.getBoundingClientRect();
    const gap = panel.getBoundingClientRect().bottom - bounds.bottom + 12;
    // On short screens keep the opener in view and scroll only the menu.
    nav.scrollTop += Math.max(0, Math.min(gap, button.getBoundingClientRect().top - bounds.top - 12));
  });
})();
