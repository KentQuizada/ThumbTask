// TaskFlow client-side behaviour.
// Every action also works without JavaScript (plain forms and links);
// this file adds the cork-board interactions and animations on top.
(() => {
  'use strict';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
    const url = new URL(location.href);
    if (url.searchParams.has('msg')) {
      url.searchParams.delete('msg');
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
  }
  const flash = sessionStorage.getItem('tf-flash');
  if (flash) { sessionStorage.removeItem('tf-flash'); showToast(flash); }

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

      const prio = $('.prio', paper);
      const level = fd.get('priority') || 'medium';
      prio.className = `prio prio-${level}`;
      prio.textContent = prioMarks[level];
    };
    form.addEventListener('input', update);
    form.addEventListener('change', update);
    update();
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
  setTimeout(settle, reduceMotion ? 0 : $$('.note', board).length * 75 + 1400);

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
  try { history_ = JSON.parse(sessionStorage.getItem('tf-undo')) || []; } catch { history_ = []; }
  const describe = (a) => (a.type === 'move' ? `move "${a.title}"` : `delete "${a.title}"`);
  const syncUndo = () => {
    sessionStorage.setItem('tf-undo', JSON.stringify(history_.slice(-25)));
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
        await send('/tasks', { ...action.restore, assignee: '' }).catch(failAndReload);
      }
      sessionStorage.setItem('tf-flash', `Restored "${action.title}"`);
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
    localStorage.setItem('tf-search', search.value);
    let shown = 0;
    const notes = $$('.note', board);
    notes.forEach((n) => {
      const hit = !q || n.dataset.search.includes(q);
      n.classList.toggle('filtered', !hit);
      n.tabIndex = hit ? 0 : -1;
      if (hit) shown++;
    });
    searchCount.textContent = q ? `${shown} of ${notes.length}` : '';
  };
  if (search) {
    search.value = localStorage.getItem('tf-search') || '';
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
})();
