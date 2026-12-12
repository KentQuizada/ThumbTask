// ThumbTask client-side behaviour.
// Every action also works without JavaScript (plain forms and links);
// this file adds the cork-board interactions and animations on top.
(() => {
  'use strict';
  const root = document.documentElement;
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  // Animations stop when the OS asks for less motion, or when the footer switch is off.
  let reduceMotion = motionQuery.matches || root.dataset.motion === 'off';
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const STATUS_LABEL = { todo: 'To Do', in_progress: 'In Progress', done: 'Done' };

  const announce = (msg) => {
    const live = $('#announcer');
    if (!live) return;
    live.textContent = '';
    setTimeout(() => { live.textContent = msg; }, 30);
  };

  // ---------- Toasts (sticky notes that slide in) ----------
  const wireToast = (toast) => {
    const hide = () => { toast.classList.add('hide'); setTimeout(() => toast.remove(), 450); };
    toast.querySelector('.toast-close')?.addEventListener('click', hide);
    setTimeout(hide, 3200);
  };
  const showToast = (text) => {
    $$('.toast').forEach((t) => t.remove());
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    toast.innerHTML = '<span class="pin pin-blue"></span><span></span><button class="toast-close" aria-label="Dismiss">×</button>';
    toast.children[1].textContent = text;
    document.body.append(toast);
    wireToast(toast);
  };
  const serverToast = $('.toast');
  if (serverToast) {
    wireToast(serverToast);
  }
  {
    // Drop one-time query params (?msg=, ?new=) so a reload doesn't repeat them.
    const url = new URL(location.href);
    if (url.searchParams.has('msg') || url.searchParams.has('new')) {
      url.searchParams.delete('msg');
      url.searchParams.delete('new');
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
  }
  const flash = sessionStorage.getItem('tt-flash');
  if (flash) { sessionStorage.removeItem('tt-flash'); showToast(flash); }

  // ---------- Small page effects ----------
  $$('[data-stagger]').forEach((group) => {
    $$(':scope > .reveal', group).forEach((el, i) => el.style.setProperty('--i', i + 1));
  });

  $$('[data-count]').forEach((el) => {
    const target = Number(el.dataset.count) || 0;
    if (reduceMotion || !target) return;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / 1000);
      el.textContent = Math.round(target * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(tick);
    };
    el.textContent = '0';
    setTimeout(() => requestAnimationFrame(tick), 350);
  });

  const uptime = $('[data-uptime]');
  if (uptime) {
    let s = Number(uptime.dataset.uptime) || 0;
    setInterval(() => { uptime.textContent = ++s; }, 1000);
  }

  // ---------- Animations switch (footer) ----------
  const motionBtn = $('#motion');
  const syncMotion = () => {
    if (!motionBtn) return;
    const on = root.dataset.motion !== 'off';
    motionBtn.setAttribute('aria-pressed', String(on));
    motionBtn.querySelector('b').textContent = on ? 'on' : 'off';
  };
  motionBtn?.addEventListener('click', () => {
    const off = root.dataset.motion !== 'off';
    if (off) root.dataset.motion = 'off'; else delete root.dataset.motion;
    localStorage.setItem('tt-motion', off ? 'off' : 'on');
    reduceMotion = motionQuery.matches || off;
    syncMotion();
    showToast(off ? 'Animations off' : 'Animations on');
  });
  syncMotion();

  // ---------- Desk lamp: dims the room, a warm light follows the pointer ----------
  const lampBtn = $('#lamp');
  const light = $('.lamp-light');
  if (lampBtn && light) {
    let lx = innerWidth * 0.62, ly = innerHeight * 0.38, tx = lx, ty = ly, lampRaf = 0;
    const paint = () => { light.style.setProperty('--lx', `${lx}px`); light.style.setProperty('--ly', `${ly}px`); };
    const glide = () => {
      // The light lags a little behind the pointer, like a real lamp being swung over.
      lx += (tx - lx) * (reduceMotion ? 1 : 0.16);
      ly += (ty - ly) * (reduceMotion ? 1 : 0.16);
      paint();
      lampRaf = Math.abs(tx - lx) + Math.abs(ty - ly) > 0.5 ? requestAnimationFrame(glide) : 0;
    };
    const aim = (x, y) => { tx = x; ty = y; if (!lampRaf && root.dataset.lamp === 'on') lampRaf = requestAnimationFrame(glide); };
    window.addEventListener('pointermove', (e) => aim(e.clientX, e.clientY), { passive: true });
    window.addEventListener('pointerdown', (e) => aim(e.clientX, e.clientY), { passive: true });
    paint();
    const syncLamp = () => lampBtn.setAttribute('aria-pressed', String(root.dataset.lamp === 'on'));
    // Restart a one-shot CSS animation by taking its class off and putting it back.
    const replay = (el, cls) => { el.classList.toggle(cls, false); void el.offsetWidth; el.classList.toggle(cls, true); };
    const toggleLamp = () => {
      const on = root.dataset.lamp !== 'on';
      if (on) root.dataset.lamp = 'on'; else delete root.dataset.lamp;
      localStorage.setItem('tt-lamp', on ? 'on' : 'off');
      syncLamp();
      if (!reduceMotion) {
        replay(lampBtn, 'pulled');
        if (on) replay(light, 'flicker');
      }
      announce(on ? 'Desk lamp on' : 'Desk lamp off');
    };
    lampBtn.addEventListener('click', toggleLamp);
    document.addEventListener('keydown', (e) => {
      if (e.key.toLowerCase() !== 'l' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
      toggleLamp();
    });
    syncLamp();
  }

  // ---------- Seasons: petals, sunshine, leaves or snow drift over the board ----------
  // The decoration hangs under the wooden shelf, so it follows the shelf's height (it wraps on phones).
  const bar = $('.topbar');
  const setBar = () => root.style.setProperty('--bar-h', `${bar ? bar.offsetHeight : 64}px`);
  setBar();
  if (bar && 'ResizeObserver' in window) new ResizeObserver(setBar).observe(bar);
  const picker = $('.season-picker');
  if (picker) {
    const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
    const NAMES = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };
    const fx = $('.season-fx');
    let built = false;
    // The drifting pieces are made once, each with its own column, speed, size, sway and spin.
    const build = () => {
      if (built || !fx) return;
      built = true;
      const count = window.innerWidth < 600 ? 12 : 26;
      const rnd = (lo, hi) => lo + Math.random() * (hi - lo);
      for (let i = 0; i < count; i += 1) {
        const piece = document.createElement('i');
        const dur = rnd(10, 19);
        piece.style.cssText = `--x:${rnd(0, 98).toFixed(1)}vw;--d:${dur.toFixed(1)}s;--delay:${(-rnd(0, dur)).toFixed(1)}s;`
          + `--s:${rnd(0.55, 1.25).toFixed(2)};--sway:${Math.round(rnd(18, 60))}px;`
          + `--spin:${Math.round(rnd(120, 520)) * (Math.random() < 0.5 ? -1 : 1)}deg;--sd:${rnd(2.4, 5).toFixed(1)}s`;
        fx.appendChild(piece);
      }
    };
    const sync = () => {
      const season = root.dataset.season;
      $$('button[data-season]', picker).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.season === season)));
      if (season) build();
    };
    let swapTimer = 0;
    const setSeason = (season) => {
      if (season) root.dataset.season = season; else delete root.dataset.season;
      localStorage.setItem('tt-season', season || 'off');
      sync();
      if (season && !reduceMotion) {
        // Restart the drop-in of the decoration under the shelf.
        root.classList.toggle('season-swap', false);
        void root.offsetWidth;
        root.classList.toggle('season-swap', true);
        clearTimeout(swapTimer);
        swapTimer = setTimeout(() => root.classList.toggle('season-swap', false), 1000);
      }
      announce(season ? `${NAMES[season]} on the board` : 'Seasons off');
    };
    // Clicking the season that is already on turns seasons off.
    picker.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-season]');
      if (b) setSeason(root.dataset.season === b.dataset.season ? null : b.dataset.season);
    });
    // S steps through spring, summer, autumn, winter, then off.
    document.addEventListener('keydown', (e) => {
      if (e.key.toLowerCase() !== 's' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
      const next = SEASONS.indexOf(root.dataset.season) + 1;
      setSeason(SEASONS[next] || null);
    });
    sync();
  }

  // ---------- Member photo: crop square, shrink, then it develops like a polaroid ----------
  const photoFile = $('#photo-file');
  if (photoFile) {
    const pick = $('#photo-pick');
    const snap = $('#snap');
    const shot = $('#photo-preview');
    const initialsEl = $('#photo-initials');
    const dataInput = $('#photo-data');
    const photoError = $('#photo-error');
    const removeBox = $('#photo-remove');
    const nameInput = $('input[name="name"]');
    const caption = $('#snap-name');
    const SIZE = 480;
    const initialsOf = (n) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
    const showError = (msg) => { photoError.textContent = msg; photoError.hidden = !msg; };
    const readImage = async (file) => {
      try { return await createImageBitmap(file); } catch {
        const url = URL.createObjectURL(file);
        return new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = url; });
      }
    };
    const load = async (file) => {
      if (!file) return;
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return showError('Please choose a JPEG, PNG or WebP picture.');
      if (file.size > 15e6) return showError('That picture is over 15 MB.');
      const img = await readImage(file);
      if (!img) return showError('That picture could not be read.');
      showError('');
      // Centre square crop, at most 480 px, as JPEG: about 60 KB to upload.
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = Math.min(SIZE, side);
      const g = canvas.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL('image/jpeg', 0.85);
      dataInput.value = url;
      if (removeBox) { removeBox.checked = false; snap.classList.remove('removing'); }
      shot.src = url;
      shot.hidden = false;
      const pickLabel = $('label[for="photo-file"]');
      if (pickLabel) pickLabel.lastChild.textContent = 'Change photo';
      initialsEl.hidden = true;
      if (!reduceMotion) { snap.classList.remove('eject'); void snap.offsetWidth; snap.classList.add('eject'); }
      announce('Photo ready. Save to pin it up.');
    };
    photoFile.addEventListener('change', () => load(photoFile.files[0]));
    snap.addEventListener('click', () => photoFile.click());
    ['dragenter', 'dragover'].forEach((t) => pick.addEventListener(t, (e) => { e.preventDefault(); pick.classList.add('dragover'); }));
    ['dragleave', 'drop'].forEach((t) => pick.addEventListener(t, (e) => { e.preventDefault(); pick.classList.remove('dragover'); }));
    pick.addEventListener('drop', (e) => load(e.dataTransfer.files[0]));
    if (removeBox) removeBox.addEventListener('change', () => {
      snap.classList.toggle('removing', removeBox.checked);
      if (removeBox.checked) dataInput.value = '';
    });
    if (nameInput) nameInput.addEventListener('input', () => {
      caption.textContent = nameInput.value.trim() || 'Your name';
      initialsEl.textContent = initialsOf(nameInput.value);
    });
  }

  // ---------- Task form: live note preview ----------
  const form = $('form[data-preview]');
  const preview = $('#preview-holder .note');
  if (form && preview) {
    const paper = $('.paper', preview);
    const prioMarks = { high: '!!!', medium: '!!', low: '!' };
    const ensure = (sel, make) => $(sel, paper) || make();
    const update = () => {
      const fd = new FormData(form);
      paper.className = `paper paper-${fd.get('paper') || 'yellow'}`;
      preview.dataset.status = fd.get('status') || 'todo';

      const pin = fd.get('pin') || 'red';
      const holder = $('.pin, .tape', preview);
      const wanted = pin === 'tape' ? 'tape' : `pin pin-${pin}`;
      if (holder.className !== wanted) {
        const el = document.createElement('span');
        el.className = wanted;
        holder.replaceWith(el);
      }

      $('.note-title span', paper).textContent = (fd.get('title') || '').trim() || 'Your note title';

      const tagText = (fd.get('tag') || '').trim();
      const tag = ensure('.note-tag', () => {
        const t = document.createElement('span');
        t.className = 'note-tag';
        $('.note-title', paper).before(t);
        return t;
      });
      tag.textContent = tagText;
      tag.hidden = !tagText;

      const descText = (fd.get('description') || '').trim();
      const desc = ensure('.note-desc', () => {
        const p = document.createElement('p');
        p.className = 'note-desc';
        $('.note-title', paper).after(p);
        return p;
      });
      desc.textContent = descText;
      desc.hidden = !descText;

      // The red-string chip: which task this note waits for.
      const waitSel = form.elements.blockedBy;
      const waitText = waitSel && waitSel.value ? waitSel.selectedOptions[0].text.replace(/ \([^)]*\)$/, '') : '';
      const chip = ensure('.waiting-chip', () => {
        const c = document.createElement('span');
        c.className = 'waiting-chip';
        c.innerHTML = '<span class="knot" aria-hidden="true"></span><span class="wait-text">Waiting on:</span> <span class="wait-title"></span>';
        $('.note-title', paper).before(c);
        return c;
      });
      const titleSpan = $('.wait-title', chip);
      if (titleSpan) titleSpan.textContent = waitText;
      else chip.lastChild.textContent = ` ${waitText}`;
      chip.hidden = !waitText;

      // The assignee's tiny polaroid: their photo, or their initials.
      const who = form.elements.assignee && form.elements.assignee.selectedOptions[0];
      const avatar = $('.avatar', paper);
      if (avatar && who) {
        const key = who.value ? `${who.value}|${who.dataset.photo || ''}` : '';
        if (avatar.dataset.key !== key) {
          avatar.dataset.key = key;
          avatar.className = `avatar${who.value ? '' : ' empty'}${who.dataset.photo ? ' has-photo' : ''}`;
          avatar.title = who.value ? who.textContent : 'Unassigned';
          avatar.style.setProperty('--h', who.dataset.hue || 20);
          avatar.textContent = who.value ? (who.dataset.photo ? '' : who.dataset.initials) : '?';
          if (who.dataset.photo) { const i = new Image(); i.alt = ''; i.src = who.dataset.photo; avatar.append(i); }
        }
      }

      const prio = $('.prio', paper);
      const level = fd.get('priority') || 'medium';
      prio.className = `prio prio-${level}`;
      prio.textContent = prioMarks[level];
    };
    form.addEventListener('input', update);
    form.addEventListener('change', update);
    update();

    // "Pin it": the preview note flies up toward the board before the page changes.
    form.addEventListener('submit', (e) => {
      if (reduceMotion || !(new FormData(form).get('title') || '').trim()) return;
      e.preventDefault();
      preview.classList.add('fly-off');
      setTimeout(() => form.submit(), 480);
    });
  }

  // =========================================================
  // THE CORK BOARD
  // =========================================================
  const board = $('#board');
  if (!board) return;

  const columns = $$('.column', board);
  const colOf = (status) => $(`.column[data-status="${status}"]`, board);
  const tiltOf = (note) => parseFloat(getComputedStyle(note).getPropertyValue('--tilt')) || 0;
  const settle = () => board.classList.add('settled');
  const newNote = board.dataset.new ? $(`.note[data-id="${board.dataset.new}"]`, board) : null;
  const cascade = reduceMotion || newNote ? 0 : $$('.note', board).length * 75 + 1400;
  if (newNote) settle(); else setTimeout(settle, cascade);

  // ---------- Red strings: what waits for what ----------
  const svg = $('#strings');
  const swipeLayout = window.matchMedia('(max-width: 900px)');
  const NS = 'http://www.w3.org/2000/svg';
  let strings = [];
  const anchorOf = (note) => {
    const r = ($('.pin, .tape', note) || note).getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
  const el = (tag, cls) => { const e = document.createElementNS(NS, tag); e.setAttribute('class', cls); return e; };

  const drawStrings = () => {
    if (!svg) return;
    const br = board.getBoundingClientRect();
    // Cover the board (all of it, when the columns swipe sideways on a phone),
    // without letting the layer itself make the board bigger.
    svg.setAttribute('width', swipeLayout.matches ? board.scrollWidth : board.clientWidth);
    svg.setAttribute('height', board.clientHeight);
    const ox = board.scrollLeft - br.left;
    const oy = board.scrollTop - br.top;
    const now = performance.now();
    strings.forEach((s) => {
      const a = anchorOf(s.from);
      const b = anchorOf(s.to);
      const x1 = a.x + ox, y1 = a.y + oy, x2 = b.x + ox, y2 = b.y + oy;
      // A "twang" makes the string vibrate for a moment (when it is pulled or cleared).
      let tension = 1;
      if (s.twang) {
        const t = (now - s.twang) / 1000;
        if (t > 1.1) s.twang = 0; else tension = 1 - 0.75 * Math.exp(-t * 4.5) * Math.cos(t * 26);
      }
      const dist = Math.hypot(x2 - x1, y2 - y1) || 1;
      const sag = Math.min(95, 16 + dist * 0.2) * tension;
      // Strings between notes in the same column bow out into the gap beside it,
      // so they don't run straight through the writing.
      const vertical = Math.max(0, 1 - (Math.abs(x2 - x1) / dist) * 2.2);
      const mx = (x1 + x2) / 2;
      const side = mx - board.scrollLeft >= board.clientWidth * 0.4 ? -1 : 1;
      const cx = mx + side * vertical * Math.min(swipeLayout.matches ? 60 : 330, dist * 1.35) * tension;
      const cy = (y1 + y2) / 2 + sag * (1 - vertical * 0.7);
      const d = `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      s.line.setAttribute('d', d);
      s.shadow.setAttribute('d', d);
      s.k1.setAttribute('cx', x1); s.k1.setAttribute('cy', y1);
      s.k2.setAttribute('cx', x2); s.k2.setAttribute('cy', y2);
      s.g.classList.toggle('cleared', s.from.dataset.status === 'done');
      s.g.classList.toggle('faded', s.from.classList.contains('filtered') || s.to.classList.contains('filtered'));
    });
  };

  // Keep redrawing while notes are moving (FLIP slides, landings, drop-ins, twangs).
  let redrawUntil = 0, redrawing = false, finalDraw = 0;
  const redrawFor = (ms) => {
    redrawUntil = Math.max(redrawUntil, performance.now() + ms);
    // One last draw by timer, in case the browser throttles animation frames (background tabs).
    clearTimeout(finalDraw);
    finalDraw = setTimeout(drawStrings, redrawUntil - performance.now() + 60);
    if (redrawing) return;
    redrawing = true;
    const loop = () => {
      drawStrings();
      if (performance.now() < redrawUntil || strings.some((s) => s.twang)) requestAnimationFrame(loop);
      else redrawing = false;
    };
    requestAnimationFrame(loop);
  };
  const twang = (note) => {
    if (reduceMotion) return;
    strings.filter((s) => s.from === note || s.to === note).forEach((s) => { s.twang = performance.now(); });
    redrawFor(1200);
  };

  // The chip on a note says whether the task it waits for is done yet.
  const updateWaiting = () => {
    strings.forEach((s) => {
      const chip = $('.waiting-chip', s.to);
      if (!chip) return;
      const cleared = s.from.dataset.status === 'done';
      if (chip.classList.contains('cleared') !== cleared) {
        chip.classList.toggle('cleared', cleared);
        $('.wait-text', chip).textContent = cleared ? 'Cleared:' : 'Waiting on:';
        if (!reduceMotion) chip.animate([{ transform: 'rotate(-2deg) scale(1.25)' }, { transform: 'rotate(-2deg)' }], { duration: 420, easing: 'cubic-bezier(.34, 1.56, .64, 1)' });
      }
    });
  };

  const buildStrings = ({ animate = false, delay = 0 } = {}) => {
    if (!svg) return;
    svg.replaceChildren();
    strings = [];
    $$('.note[data-blocked-by]', board).forEach((note) => {
      const from = $(`.note[data-id="${note.dataset.blockedBy}"]`, board);
      if (!from) return;
      const g = el('g', 'string');
      const shadow = el('path', 'string-shadow');
      const line = el('path', 'string-line');
      const k1 = el('circle', 'string-knot');
      const k2 = el('circle', 'string-knot');
      k1.setAttribute('r', 3.2); k2.setAttribute('r', 3.2);
      g.append(shadow, line, k1, k2);
      svg.append(g);
      strings.push({ from, to: note, g, line, shadow, k1, k2, twang: 0 });
    });
    drawStrings();
    updateWaiting();
    if (animate) drawIn(strings, delay);
  };

  // The string is pulled from one pin to the other.
  const drawIn = (list, delay = 0) => {
    if (reduceMotion) return;
    list.forEach((s, i) => {
      s.g.style.setProperty('--len', s.line.getTotalLength());
      s.g.style.setProperty('--sd', `${delay + i * 160}ms`);
      s.g.classList.add('draw');
      setTimeout(() => s.g.classList.remove('draw'), delay + i * 160 + 1100);
    });
  };

  // Light up a note's strings while you hover or focus it.
  const lightStrings = (note) => {
    svg?.classList.toggle('dim', Boolean(note) && strings.some((s) => s.from === note || s.to === note));
    strings.forEach((s) => s.g.classList.toggle('lit', Boolean(note) && (s.from === note || s.to === note)));
  };
  board.addEventListener('pointerover', (e) => { if (!drag) lightStrings(e.target.closest('.note')); });
  board.addEventListener('pointerleave', () => lightStrings(null));
  board.addEventListener('focusin', (e) => lightStrings(e.target.closest('.note')));
  board.addEventListener('focusout', () => lightStrings(null));
  window.addEventListener('resize', () => redrawFor(200));
  board.addEventListener('scroll', () => drawStrings(), { passive: true });
  if (document.fonts?.ready) document.fonts.ready.then(() => drawStrings());

  // ---------- Pin-drop: a newly created note falls in and gets pinned ----------
  const dust = (x, y) => {
    for (let k = 0; k < 10; k++) {
      const p = document.createElement('span');
      p.className = 'dust';
      p.style.left = `${x}px`;
      p.style.top = `${y}px`;
      document.body.append(p);
      const ang = (k / 10) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 26 + Math.random() * 30;
      p.animate(
        [{ transform: 'translate(-50%, -50%) scale(.4)', opacity: 0.9 }, { transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist * 0.6}px)) scale(1.6)`, opacity: 0 }],
        { duration: 650 + Math.random() * 250, easing: 'cubic-bezier(.1, .7, .3, 1)' }
      ).onfinish = () => p.remove();
    }
  };
  const pinDrop = (note) => {
    const title = JSON.parse(note.dataset.restore).title;
    note.scrollIntoView({ block: 'center', behavior: 'instant' });
    if (reduceMotion) { announce(`Pinned "${title}"`); return Promise.resolve(); }
    const tilt = tiltOf(note);
    const holder = $('.pin, .tape', note);
    note.classList.add('pinning');
    const fall = note.animate(
      [
        { transform: `translateY(${-innerHeight}px) rotate(${tilt - 28}deg)`, easing: 'cubic-bezier(.55, 0, 1, .45)' },
        { transform: `translateY(0) rotate(${tilt + 5}deg) scale(1.04, .93)`, offset: 0.6, easing: 'ease-out' },
        { transform: `translateY(-16px) rotate(${tilt - 3}deg)`, offset: 0.78, easing: 'ease-in' },
        { transform: `rotate(${tilt}deg)` },
      ],
      { duration: 1050, delay: 250, fill: 'backwards' }
    );
    return fall.finished.then(() => new Promise((resolve) => {
      holder.style.opacity = '1';
      const slam = holder.animate(
        [
          { transform: 'translate(46px, -90px) rotate(55deg) scale(2.6)', opacity: 0, easing: 'cubic-bezier(.6, 0, 1, .6)' },
          { transform: 'translate(0, 0) rotate(0) scale(1.3)', opacity: 1, offset: 0.72 },
          { transform: 'scale(.82)', offset: 0.86 },
          { transform: 'none' },
        ],
        { duration: 520 }
      );
      setTimeout(() => {
        const r = holder.getBoundingClientRect();
        dust(r.left + r.width / 2, r.top + r.height / 2);
        $('.board-frame').animate([{ transform: 'translateY(0)' }, { transform: 'translateY(3px)' }, { transform: 'translateY(-1px)' }, { transform: 'none' }], { duration: 260 });
        note.animate([{ transform: `rotate(${tilt}deg) scale(1.03, .95)` }, { transform: `rotate(${tilt}deg)` }], { duration: 300, easing: 'cubic-bezier(.34, 1.56, .64, 1)' });
        announce(`Pinned "${title}"`);
      }, 380);
      slam.finished.then(() => { note.classList.remove('pinning'); holder.style.opacity = ''; resolve(); });
    }));
  };


  // ---- Talking to the server (same endpoints the HTML forms use) ----
  const send = async (url, data) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(data),
      redirect: 'manual', // a 302 back means success; no need to download the next page
      keepalive: true,
    });
    if (!(res.type === 'opaqueredirect' || res.ok)) throw new Error(`HTTP ${res.status}`);
    return res;
  };
  const failAndReload = (err) => {
    console.error(err);
    showToast('Could not save. Reloading…');
    setTimeout(() => location.reload(), 1200);
  };

  // ---- Undo history (kept in this browser tab) ----
  const undoBtn = $('#undo');
  let history_ = [];
  try { history_ = JSON.parse(sessionStorage.getItem('tt-undo')) || []; } catch { history_ = []; }
  const describe = (a) => (a.type === 'move' ? `move "${a.title}"` : `delete "${a.title}"`);
  const syncUndo = () => {
    sessionStorage.setItem('tt-undo', JSON.stringify(history_.slice(-25)));
    if (!undoBtn) return;
    undoBtn.disabled = history_.length === 0;
    undoBtn.title = history_.length ? `Undo ${describe(history_.at(-1))} (Ctrl+Z)` : 'Nothing to undo';
  };
  // Forget moves of notes that are no longer on the board (deleted elsewhere, or restored under a new id).
  history_ = history_.filter((a) => a.type !== 'move' || $(`.note[data-id="${a.id}"]`, board));
  const remember = (action) => { history_.push(action); syncUndo(); };
  syncUndo();

  // ---- Helpers ----
  const refresh = (col, bump) => {
    const n = $$('.note', col).length;
    const count = $('.col-count', col);
    count.textContent = n;
    $('.col-empty', col).classList.toggle('hidden', n > 0);
    if (bump && !reduceMotion) {
      count.classList.add('bump');
      setTimeout(() => count.classList.remove('bump'), 330);
    }
  };

  // FLIP: let the other notes slide into their new places instead of jumping.
  const flip = (mutate, except) => {
    const notes = $$('.note', board).filter((n) => n !== except && !n.classList.contains('dragging'));
    const before = new Map(notes.map((n) => [n, n.getBoundingClientRect()]));
    mutate();
    if (reduceMotion) return;
    notes.forEach((n) => {
      if (!n.isConnected) return;
      const a = before.get(n);
      const b = n.getBoundingClientRect();
      const dx = a.left - b.left;
      const dy = a.top - b.top;
      if (Math.abs(dx) + Math.abs(dy) < 1) return;
      const tilt = tiltOf(n);
      n.animate(
        [{ transform: `translate(${dx}px, ${dy}px) rotate(${tilt}deg)` }, { transform: `rotate(${tilt}deg)` }],
        { duration: 380, easing: 'cubic-bezier(.34, 1.56, .64, 1)' }
      );
    });
  };

  const placeTop = (note, col) => $('.col-empty', col).after(note);

  const land = (note) => {
    note.classList.remove('landed');
    void note.offsetWidth; // restart the animation
    note.classList.add('landed');
    setTimeout(() => note.classList.remove('landed'), 900);
  };

  // Paper scraps burst out when a note reaches Done.
  const burst = (note) => {
    if (reduceMotion) return;
    const r = note.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const colors = ['#fff27a', '#ffbcd9', '#b6f0cf', '#ffffff', '#d4ad77', '#93c9ff', '#ef3b36', '#ffc76f'];
    for (let k = 0; k < 30; k++) {
      const s = document.createElement('span');
      s.className = 'scrap';
      s.style.background = colors[k % colors.length];
      s.style.left = `${cx}px`;
      s.style.top = `${cy}px`;
      s.style.width = `${6 + Math.random() * 10}px`;
      s.style.height = `${4 + Math.random() * 8}px`;
      if (k % 3 === 0) s.style.clipPath = 'polygon(0 0, 100% 25%, 80% 100%, 10% 75%)';
      document.body.append(s);
      const angle = Math.random() * Math.PI * 2;
      const dist = 60 + Math.random() * 130;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 70;
      const rot = Math.random() * 900 - 450;
      s.animate(
        [
          { transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 1 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${rot / 2}deg)`, opacity: 1, offset: 0.45 },
          { transform: `translate(calc(-50% + ${dx * 1.3}px), calc(-50% + ${dy + 200}px)) rotate(${rot}deg)`, opacity: 0 },
        ],
        { duration: 900 + Math.random() * 600, easing: 'cubic-bezier(.15, .6, .4, 1)' }
      ).onfinish = () => s.remove();
    }
  };

  // Called after a note has been placed in a new column (drag, keyboard or undo).
  const commit = (note, fromCol, toCol, { record = true } = {}) => {
    const from = fromCol.dataset.status;
    const to = toCol.dataset.status;
    const title = JSON.parse(note.dataset.restore).title;
    note.style.setProperty('--i', 0);
    note.dataset.status = to;
    note.setAttribute('aria-label', note.getAttribute('aria-label').replace(/, (To Do|In Progress|Done),/, `, ${STATUS_LABEL[to]},`));
    land(note);
    refresh(fromCol, true);
    refresh(toCol, true);
    if (to === 'done' && from !== 'done') setTimeout(() => burst(note), 280);
    updateWaiting();
    twang(note);
    redrawFor(900);
    announce(`Moved "${title}" to ${STATUS_LABEL[to]}`);
    if (record) remember({ type: 'move', id: note.dataset.id, from, to, title });
    send(`/tasks/${note.dataset.id}/status?_method=PATCH`, { status: to, redirect: 'board' }).catch(failAndReload);
  };

  const moveTo = (note, toCol, opts) => {
    const fromCol = note.closest('.column');
    if (!toCol || toCol === fromCol) return false;
    settle();
    flip(() => placeTop(note, toCol), note);
    commit(note, fromCol, toCol, opts);
    note.focus({ preventScroll: false });
    return true;
  };

  // ---- Delete: the note crumples into a ball and falls away ----
  const deleteNote = (note, { record = true } = {}) => {
    settle();
    const col = note.closest('.column');
    const restore = JSON.parse(note.dataset.restore);
    const siblings = $$('.note:not(.filtered)', board);
    const nextFocus = siblings[siblings.indexOf(note) + 1] || siblings[siblings.indexOf(note) - 1];

    if (!reduceMotion) {
      const r = note.getBoundingClientRect();
      const w = note.offsetWidth;
      const h = note.offsetHeight;
      const tilt = tiltOf(note);
      const ball = note.cloneNode(true);
      ball.removeAttribute('tabindex');
      ball.classList.add('crumple');
      Object.assign(ball.style, {
        position: 'fixed', margin: '0', zIndex: '1000', pointerEvents: 'none', width: `${w}px`,
        left: `${r.left + r.width / 2 - w / 2}px`, top: `${r.top + r.height / 2 - h / 2}px`,
      });
      document.body.append(ball);
      ball.animate(
        [
          { transform: `rotate(${tilt}deg)` },
          { transform: `rotate(${tilt + 7}deg) scale(.88, .72)`, offset: 0.2 },
          { transform: `rotate(${tilt - 12}deg) scale(.5)`, offset: 0.42 },
          { transform: `translateY(-14px) rotate(${tilt + 30}deg) scale(.42)`, offset: 0.55 },
          { transform: `translateY(${window.innerHeight}px) rotate(${tilt + 260}deg) scale(.38)`, opacity: 0.9 },
        ],
        { duration: 1150, easing: 'cubic-bezier(.45, 0, .75, .3)', fill: 'forwards' }
      ).onfinish = () => ball.remove();
      setTimeout(() => ball.remove(), 1400);
    }

    flip(() => note.remove());
    // Its red strings are cut (the server clears them too).
    $$(`.note[data-blocked-by="${note.dataset.id}"]`, board).forEach((n) => {
      n.removeAttribute('data-blocked-by');
      $('.waiting-chip', n)?.remove();
    });
    buildStrings();
    redrawFor(600);
    refresh(col, true);
    nextFocus?.focus();
    announce(`Deleted "${restore.title}". Press Ctrl+Z to undo.`);
    if (record) remember({ type: 'delete', title: restore.title, restore });
    send(`/tasks/${note.dataset.id}?_method=DELETE`, {}).catch(failAndReload);
  };

  // ---- Undo ----
  const undo = async () => {
    const action = history_.pop();
    syncUndo();
    if (!action) { showToast('Nothing to undo'); return; }

    if (action.type === 'move') {
      const note = $(`.note[data-id="${action.id}"]`, board);
      if (!note) { showToast('That note is no longer on the board'); return; }
      moveTo(note, colOf(action.from), { record: false });
      showToast(`Undone: back to ${STATUS_LABEL[action.from]}`);
      return;
    }

    if (action.type === 'delete') {
      try {
        await send('/tasks', action.restore);
      } catch {
        // The assignee may have been removed since; restore the note without one.
        await send('/tasks', { ...action.restore, assignee: '', blockedBy: '' }).catch(failAndReload);
      }
      sessionStorage.setItem('tt-flash', `Restored "${action.title}"`);
      location.reload();
    }
  };
  undoBtn?.addEventListener('click', undo);
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
      if (e.target.closest('input, textarea, select, [contenteditable]')) return; // keep normal text undo
      e.preventDefault();
      undo();
    }
    if (e.key === '/' && !e.target.closest('input, textarea, select')) {
      e.preventDefault();
      $('#board-search')?.focus();
    }
  });

  // ---- Search ----
  const search = $('#board-search');
  const searchCount = $('#search-count');
  const applySearch = () => {
    const q = search.value.trim().toLowerCase();
    localStorage.setItem('tt-search', search.value);
    let shown = 0;
    const notes = $$('.note', board);
    notes.forEach((n) => {
      const hit = !q || n.dataset.search.includes(q);
      n.classList.toggle('filtered', !hit);
      n.tabIndex = hit ? 0 : -1;
      if (hit) shown++;
    });
    searchCount.textContent = q ? `${shown} of ${notes.length}` : '';
    redrawFor(400);
  };
  if (search) {
    search.value = localStorage.getItem('tt-search') || '';
    search.addEventListener('input', applySearch);
    search.addEventListener('keydown', (e) => { if (e.key === 'Escape') { search.value = ''; applySearch(); } });
    applySearch();
  }

  // ---- Buttons on the notes ----
  let lastDragEnd = 0;
  board.addEventListener('click', (e) => {
    if (performance.now() - lastDragEnd < 350) { e.preventDefault(); e.stopPropagation(); return; }
    const del = e.target.closest('.note-delete');
    if (del) { e.preventDefault(); deleteNote(del.closest('.note')); }
  }, true);
  board.addEventListener('dragstart', (e) => e.preventDefault()); // no native image/link dragging

  // ---- Keyboard ----
  board.addEventListener('keydown', (e) => {
    const note = e.target;
    if (!note.classList?.contains('note')) return;
    const col = note.closest('.column');
    const ci = columns.indexOf(col);
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const target = columns[ci + (e.key === 'ArrowRight' ? 1 : -1)];
      if (!target) { if (!reduceMotion) note.animate([{ translate: '0' }, { translate: '-6px' }, { translate: '6px' }, { translate: '0' }], { duration: 260 }); return; }
      moveTo(note, target);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const list = $$('.note:not(.filtered)', col);
      list[list.indexOf(note) + (e.key === 'ArrowDown' ? 1 : -1)]?.focus();
    } else if (e.key === 'Enter') {
      location.href = $('.note-title a', note).href;
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      deleteNote(note);
    }
  });

  // ---- Drag and drop (mouse, pen and touch via Pointer Events) ----
  let drag = null;

  const beginDrag = () => {
    const { note } = drag;
    settle();
    const w = note.offsetWidth;
    const h = note.offsetHeight;
    const slot = document.createElement('div');
    slot.className = 'note-slot';
    slot.style.height = `${h}px`;
    note.before(slot);
    note.classList.add('dragging');
    const box = slot.getBoundingClientRect();
    Object.assign(note.style, { width: `${w}px`, left: `${box.left}px`, top: `${box.top}px` });
    Object.assign(drag, {
      started: true, slot, fromCol: note.closest('.column'), tilt: tiltOf(note), rot: tiltOf(note),
      offX: drag.cx - box.left, offY: drag.cy - box.top, px: drag.cx,
    });
    document.body.style.cursor = 'grabbing';
    if (navigator.vibrate && drag.type === 'touch') navigator.vibrate(12);
    follow();
    drag.raf = requestAnimationFrame(frame);
  };

  // Each frame: tilt the paper the way it is moving, and scroll near the screen edges.
  const frame = () => {
    if (!drag?.started) return;
    const vx = drag.cx - drag.px;
    drag.px = drag.cx;
    drag.rot += (clamp(vx * 1.5, -24, 24) - drag.rot) * 0.18;
    drag.note.style.transform = `rotate(${drag.rot}deg) scale(1.04)`;
    if (drag.cy < 70) window.scrollBy(0, -14);
    else if (drag.cy > window.innerHeight - 70) window.scrollBy(0, 14);
    // On phones the columns scroll sideways: push the board near its edges.
    if (board.scrollWidth > board.clientWidth + 4) {
      const br = board.getBoundingClientRect();
      if (drag.cx < br.left + 44) board.scrollLeft -= 12;
      else if (drag.cx > br.right - 44) board.scrollLeft += 12;
    }
    drawStrings(); // strings follow the note in your hand
    drag.raf = requestAnimationFrame(frame);
  };

  // On every pointer move: follow the pointer and find the drop spot.
  const follow = () => {
    const { note, cx, cy } = drag;
    note.style.left = `${cx - drag.offX}px`;
    note.style.top = `${cy - drag.offY}px`;
    const col = document.elementFromPoint(cx, cy)?.closest('.column');
    columns.forEach((c) => c.classList.toggle('drop-target', c === col && c !== drag.fromCol));
    if (col) {
      const others = $$('.note', col).filter((n) => n !== note);
      const before = others.find((n) => { const r = n.getBoundingClientRect(); return cy < r.top + r.height / 2; });
      const ref = before || null;
      // Only move the gap when it is not already in front of that note.
      const nextAfterSlot = others.find((n) => drag.slot.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING) || null;
      const alreadyThere = drag.slot.parentElement === col && nextAfterSlot === ref;
      if (!alreadyThere) flip(() => (ref ? ref.before(drag.slot) : col.append(drag.slot)), note);
    }
  };

  const endDrag = () => {
    if (!drag) return;
    clearTimeout(drag.timer);
    if (!drag.started) { drag = null; return; }
    cancelAnimationFrame(drag.raf);
    const { note, slot, fromCol, tilt } = drag;
    drag = null;
    lastDragEnd = performance.now();
    document.body.style.cursor = '';
    columns.forEach((c) => c.classList.remove('drop-target'));
    redrawFor(700);
    const toCol = slot.closest('.column');
    const box = slot.getBoundingClientRect();

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      slot.replaceWith(note);
      note.classList.remove('dragging');
      note.style.removeProperty('width');
      note.style.removeProperty('left');
      note.style.removeProperty('top');
      note.style.removeProperty('transform');
      if (toCol !== fromCol) commit(note, fromCol, toCol);
      else land(note);
      note.focus({ preventScroll: true });
    };
    if (reduceMotion) { finish(); return; }
    note.animate(
      [
        { left: note.style.left, top: note.style.top, transform: note.style.transform },
        { left: `${box.left}px`, top: `${box.top}px`, transform: `rotate(${tilt}deg) scale(1.04)` },
      ],
      { duration: 200, easing: 'cubic-bezier(.2, .8, .2, 1)' }
    ).onfinish = finish;
    setTimeout(finish, 260); // in case the browser skips animation frames (background tab)
  };

  board.addEventListener('pointerdown', (e) => {
    const note = e.target.closest('.note');
    if (!note || e.button !== 0 || drag || e.target.closest('.note-tools')) return;
    drag = { note, id: e.pointerId, type: e.pointerType, x0: e.clientX, y0: e.clientY, cx: e.clientX, cy: e.clientY, started: false };
    // On touch screens a short press-and-hold starts the drag, so normal scrolling still works.
    if (e.pointerType === 'touch') drag.timer = setTimeout(() => { if (drag && !drag.started) beginDrag(); }, 280);
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.cx = e.clientX;
    drag.cy = e.clientY;
    if (drag.started) { follow(); return; }
    const dist = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0);
    if (drag.type === 'touch') { if (dist > 10) { clearTimeout(drag.timer); drag = null; } return; }
    if (dist > 6) beginDrag();
  });
  window.addEventListener('pointerup', (e) => { if (drag && e.pointerId === drag.id) endDrag(); });
  window.addEventListener('pointercancel', (e) => { if (drag && e.pointerId === drag.id) endDrag(); });
  // While dragging on a phone, stop the page from scrolling under your finger.
  document.addEventListener('touchmove', (e) => { if (drag?.started) e.preventDefault(); }, { passive: false });
  board.addEventListener('contextmenu', (e) => { if (drag) e.preventDefault(); });

  // ---- Phones: columns swipe sideways; the dots show which one you see ----
  const dots = $$('.swipe-dots span');
  const syncDots = () => {
    const max = board.scrollWidth - board.clientWidth;
    if (max < 4) return;
    const i = Math.round((board.scrollLeft / max) * (columns.length - 1));
    dots.forEach((d, k) => d.classList.toggle('on', k === i));
  };
  board.addEventListener('scroll', syncDots, { passive: true });
  dots.forEach((d, k) => d.addEventListener('click', () => columns[k].scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', inline: 'center', block: 'nearest' })));

  // ---- Start: strings get pulled once the notes have dropped in ----
  if (newNote) {
    buildStrings();
    const mine = strings.filter((s) => s.from === newNote || s.to === newNote);
    mine.forEach((s) => { s.g.style.transition = 'none'; s.g.style.opacity = '0'; }); // hidden at once, no fade
    redrawFor(1800);
    pinDrop(newNote).then(() => {
      drawStrings();
      mine.forEach((s) => { s.g.style.transition = ''; s.g.style.opacity = ''; });
      drawIn(mine);
      redrawFor(1300);
      if (newNote.dataset.blockedBy || mine.length) twang(newNote);
    });
  } else {
    buildStrings({ animate: true, delay: reduceMotion ? 0 : $$('.note', board).length * 75 + 700 });
    redrawFor(cascade + 1200);
  }
})();
