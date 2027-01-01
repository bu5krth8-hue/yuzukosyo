(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const sections = all('.section');
  const placeButtons = all('button[data-place]');
  const groupButtons = all('button[data-group]');
  const search = $('#find'), pick = $('#group'), toast = $('.toast');
  const clear = $('#clear'), reset = $('#reset'), tools = $('#tools');
  const dialog = $('#fallback'), manual = $('#manual');
  let selected = 'all', place = 'all', serial = 0, timer = 0, changed;
  const norm = s => s.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,
    ch => String.fromCharCode(ch.charCodeAt(0) - 96)).replace(/\s+/g, ' ').trim();
  const entries = new Map();
  const table = sections.map(section => {
    const key = section.dataset.key;
    const channel = section.classList.contains('tw') ? 'tw' : 'dc';
    const common = section.querySelector('h2').textContent + ' ' + (channel === 'tw' ? 'Twitch 配信' : 'Discord 雑談・連絡用');
    const rows = Array.from(section.querySelectorAll('li'), row => {
      if (row.dataset.kind === 'friend') {
        const info = row.querySelector('.friend-info').textContent + ' ' + common;
        const choices = Array.from(row.querySelectorAll('.friend-copy'), button => {
          const code = button.querySelector('code').textContent;
          const entry = {row, button, code, icon: button.querySelector('use'), terms: norm(code + ' ' + info)};
          entries.set(button, entry);
          button.setAttribute('aria-disabled', 'false');
          return entry;
        });
        return {row, choices, count: row.querySelector('.friend-count')};
      }
      const button = row.querySelector('.copy'), field = row.querySelector('input,select');
      const label = button.querySelector('code'), icon = button.querySelector('use');
      const syntax = row.querySelector('.form-syntax code')?.textContent || label.textContent;
      const primary = [syntax, row.querySelector('.description').textContent, common];
      if (field) primary.push(row.querySelector('.example code').textContent, field.textContent);
      const entry = {row, button, label, field, icon, syntax, terms: norm(primary.join(' '))};
      entries.set(button, entry);
      const refresh = () => {
        const value = field?.value || '';
        const valid = !field || (row.dataset.kind === 'twitch' ? /^[a-zA-Z0-9_]{1,25}$/.test(value) :
          value && Array.from(field.options).some(o => o.value === value));
        const code = !field ? syntax : valid ? row.dataset.prefix + value : '';
        entry.code = code;
        label.textContent = code || syntax;
        button.setAttribute('aria-disabled', code ? 'false' : 'true');
        button.setAttribute('aria-label', code ? code + ' をコピー' : syntax + '　' + row.dataset.hint);
        button.querySelector('.copy-hint span').textContent = code ? 'コピー' : row.dataset.kind === 'twitch' ? '名前を入力' : '番号を選択';
        icon.setAttribute('href', code ? '#i-copy' : '#i-menu');
        if (field && row.dataset.hint) field.setAttribute('aria-describedby', row.querySelector('.hint').id);
      };
      if (field) {
        field.addEventListener('input', () => { cancel(); refresh(); });
        field.addEventListener('change', () => { cancel(); refresh(); });
      }
      refresh();
      return entry;
    });
    return { section, key, channel, rows };
  });
  function cancel() {
    serial++;
    clearTimeout(timer);
    toast.classList.remove('on');
    toast.textContent = '';
    if (changed) {
      changed.button.classList.remove('copied');
      changed.button.querySelector('.copy-hint span').textContent = 'コピー';
      changed.icon.setAttribute('href', '#i-copy');
      changed = null;
    }
  }
  function status(msg) {
    toast.textContent = msg;
    toast.classList.add('on');
    timer = setTimeout(cancel, 2300);
  }
  const choose = () => {
    manual.focus();
    manual.select();
    manual.setSelectionRange(0, manual.value.length);
  };
  $('#select-all').addEventListener('click', choose);
  $('#close').addEventListener('click', () => {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  });
  dialog.addEventListener('close', () => { manual.value = ''; });
  let copying = false;
  $('#book').addEventListener('click', async e => {
    const item = entries.get(e.target.closest('button.copy'));
    if (!item || item.button.hidden || item.row.hidden || item.row.closest('.section').hidden || copying) return;
    cancel();
    const code = item.code;
    if (!code) {
      item.field.focus();
      status(item.row.dataset.hint);
      return;
    }
    const pass = serial;
    copying = true;
    try {
      await navigator.clipboard.writeText(code);
      if (pass !== serial) return;
      changed = item;
      item.icon.setAttribute('href', '#i-done');
      item.button.classList.add('copied');
      item.button.querySelector('.copy-hint span').textContent = 'コピー済み';
      status('コピー済み　' + code);
    } catch {
      if (pass !== serial) return;
      manual.value = code;
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
      choose();
    } finally { copying = false; }
  });
  const byKey = new Map(table.map(s => [s.key, s.channel]));
  function render() {
    cancel();
    const q = norm(search.value).split(' ').filter(Boolean);
    let count = 0;
    for (const s of table) {
      const valid = (selected === 'all' || selected === s.key) && (place === 'all' || place === s.channel);
      let showing = 0;
      for (const entry of s.rows) {
        let hit = valid;
        if (entry.choices) {
          let matches = 0;
          for (const item of entry.choices) {
            const show = valid && q.every(word => item.terms.includes(word));
            if (item.button.hidden === show) item.button.hidden = !show;
            if (show) matches++;
          }
          hit = matches > 0;
          const total = entry.choices.length;
          const text = matches === total ? total + '体' : matches + ' / ' + total + '体';
          if (hit && entry.count.textContent !== text) entry.count.textContent = text;
        } else {
          hit = valid && q.every(word => entry.terms.includes(word));
        }
        if (entry.row.hidden === hit) entry.row.hidden = !hit;
        if (hit) showing++;
      }
      s.section.hidden = !showing;
      count += showing;
    }
    for (const b of placeButtons) b.setAttribute('aria-pressed', String(place === b.dataset.place));
    for (const b of groupButtons) {
      const k = b.dataset.group;
      b.hidden = k !== 'all' && place !== 'all' && byKey.get(k) !== place;
      b.setAttribute('aria-pressed', String(k === selected));
    }
    for (const opt of pick.options) {
      opt.hidden = opt.disabled = opt.value !== 'all' && place !== 'all' && byKey.get(opt.value) !== place;
    }
    pick.value = selected;
    clear.hidden = !search.value.length;
    reset.hidden = !search.value.length && place === 'all' && selected === 'all';
    $('.empty').hidden = !!count;
    $('#results').textContent = count + ' 件のコマンド';
  }
  function head() {
    if (tools.getBoundingClientRect().top < -1) tools.scrollIntoView({block:'start'});
  }
  function category(k) {
    selected = k;
    if (k !== 'all' && byKey.get(k) !== place) place = 'all';
    render(); head();
  }
  for (const b of placeButtons) b.addEventListener('click', () => {
    place = b.dataset.place; selected = 'all'; render(); head();
  });
  for (const b of groupButtons) b.addEventListener('click', () => category(b.dataset.group));
  pick.addEventListener('change', () => category(pick.value));
  clear.addEventListener('click', () => { search.value = ''; render(); search.focus(); });
  search.addEventListener('input', render);
  reset.addEventListener('click', () => {
    selected = place = 'all'; search.value = ''; render(); head(); search.focus();
  });
  const up = $('.to-top');
  up.addEventListener('click', e => { e.preventDefault(); tools.scrollIntoView(); search.focus({preventScroll:true}); });
  function jumpToFriends() {
    if (location.hash !== '#friend-title') return;
    selected = place = 'all';
    search.value = '';
    render();
    $('#friend-title').scrollIntoView({block:'start'});
  }
  window.addEventListener('hashchange', jumpToFriends);
  window.addEventListener('pageshow', e => {
    if (!e.persisted && location.hash === '#friend-title') jumpToFriends();
    else render();
  });
  render();
  document.documentElement.classList.add('js');
})();
