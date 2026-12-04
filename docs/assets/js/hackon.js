/*
 * HackOn 2027 - modulo unico (type="module", diferido). Sin dependencias.
 * Cada init* sale sin hacer nada si sus elementos no existen.
 */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------ nav */
export function initNav() {
  const header = $('.site-header');
  if (!header) return;
  const inner = $('.header-inner', header);
  const nav = $('.site-nav', header);
  const menu = $('.site-menu', header);
  if (!inner || !nav || !menu) return;
  const dropdown = $('.nav-dropdown', menu);
  const trigger = dropdown && $('.dropdown-trigger', dropdown);
  const sub = dropdown && $('.dropdown-list', dropdown);

  markCurrentPage(menu);

  // Se cierra la hoja del menu al pulsar un enlace (p. ej. anclas de la misma pagina).
  menu.addEventListener('click', (event) => {
    if (event.target.closest('a') && menu.hasAttribute('popover')) {
      try { menu.hidePopover(); } catch { /* sin soporte */ }
    }
  });

  const fits = () => {
    const box = inner.getBoundingClientRect();
    const style = getComputedStyle(inner);
    const right = box.right - parseFloat(style.paddingRight);
    return inner.scrollWidth <= inner.clientWidth + 1 && nav.getBoundingClientRect().right <= right + 1;
  };

  const syncSubmenu = (wide) => {
    if (!sub || !trigger) return;
    if (wide) {
      sub.setAttribute('popover', 'auto');
      sub.hidden = false;
    } else {
      sub.removeAttribute('popover');
      sub.hidden = true;
    }
    trigger.setAttribute('aria-expanded', 'false');
  };

  let lastWidth = -1;
  let busy = false;
  const layout = () => {
    if (busy) return;
    const width = header.clientWidth;
    const wasWide = header.classList.contains('is-wide');
    // Colapsado: solo se vuelve a medir si la cabecera ha crecido.
    if (!wasWide && width <= lastWidth) return;
    busy = true;
    lastWidth = width;
    const wasOpen = menu.hasAttribute('popover') && menu.matches(':popover-open');
    header.classList.add('is-measuring');
    menu.removeAttribute('popover');
    header.classList.add('is-wide');
    const wide = fits();
    if (!wide) {
      header.classList.remove('is-wide');
      menu.setAttribute('popover', 'auto');
      if (wasOpen) { try { menu.showPopover(); } catch { /* sin soporte */ } }
    }
    syncSubmenu(wide);
    requestAnimationFrame(() => { header.classList.remove('is-measuring'); busy = false; });
  };

  const ro = new ResizeObserver(layout);
  ro.observe(header);
  ro.observe(menu);
  layout();
  // Las fuentes cambian el ancho del texto.
  document.fonts?.ready.then(() => { lastWidth = -1; layout(); });

  if (!trigger || !sub) return;
  const isWide = () => header.classList.contains('is-wide');
  const hoverCapable = window.matchMedia('(hover: hover)');
  let previewing = false;

  // Estrecho: disclosure en linea.
  trigger.addEventListener('click', (event) => {
    if (isWide()) {
      if (previewing) {
        previewing = false;
        event.preventDefault();
      }
      return;
    }
    const open = trigger.getAttribute('aria-expanded') === 'true';
    trigger.setAttribute('aria-expanded', String(!open));
    sub.hidden = open;
  });

  // Ancho: el evento toggle del popover mantiene aria-expanded.
  sub.addEventListener('toggle', (event) => {
    if (!isWide()) return;
    const open = event.newState === 'open';
    trigger.setAttribute('aria-expanded', String(open));
    if (open && !CSS.supports('position-area', 'block-end')) placeSubmenu();
    if (!open) previewing = false;
  });

  // Sin anchor positioning: se coloca a mano bajo el boton.
  function placeSubmenu() {
    const t = trigger.getBoundingClientRect();
    const s = sub.getBoundingClientRect();
    let top = t.bottom + 8;
    if (top + s.height > window.innerHeight) top = Math.max(0, t.top - s.height - 8);
    const left = Math.min(Math.max(0, t.left), Math.max(0, window.innerWidth - s.width));
    sub.style.top = `${top}px`;
    sub.style.left = `${left}px`;
  }

  // Vista previa con el puntero (no con el foco de teclado).
  dropdown.addEventListener('pointerenter', (event) => {
    if (!isWide() || !hoverCapable.matches || event.pointerType === 'touch') return;
    if (sub.matches(':popover-open')) return;
    try {
      sub.showPopover({ source: trigger });
      previewing = true;
    } catch { /* sin soporte */ }
  });
  dropdown.addEventListener('pointerleave', () => {
    if (previewing && sub.matches(':popover-open')) {
      previewing = false;
      try { sub.hidePopover(); } catch { /* sin soporte */ }
    }
  });
  dropdown.addEventListener('focusout', (event) => {
    if (!isWide() || !sub.matches(':popover-open')) return;
    if (event.relatedTarget && !dropdown.contains(event.relatedTarget)) {
      try { sub.hidePopover(); } catch { /* sin soporte */ }
    }
  });
}

function markCurrentPage(menu) {
  const norm = (p) => p.replace(/index\.html$/, '').replace(/\/$/, '') || '/';
  const here = norm(location.pathname);
  for (const a of $$('a[href]', menu)) {
    const url = new URL(a.getAttribute('href'), location.href);
    if (url.origin !== location.origin || url.hash) continue;
    if (a.closest('.dropdown-list')) continue;
    if (norm(url.pathname) === here) a.setAttribute('aria-current', 'page');
  }
}

/* -------------------------------------------------- command / commandfor */
export function initCommandFallback() {
  if ('commandForElement' in HTMLButtonElement.prototype) return;
  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('[commandfor]');
    if (!button) return;
    const target = document.getElementById(button.getAttribute('commandfor'));
    if (!(target instanceof HTMLDialogElement)) return;
    const command = button.getAttribute('command');
    if (command === 'show-modal') {
      if (!target.open) target.showModal();
    } else if (command === 'close' || command === 'request-close') {
      if (command === 'request-close' && target.requestClose) target.requestClose();
      else target.close();
    }
  });
}

/* ------------------------------------------------------------- closedby */
const closedbyBound = new WeakSet();
export function initClosedbyFallback() {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of $$('dialog[closedby="any"]')) {
    if (closedbyBound.has(dialog)) continue;
    closedbyBound.add(dialog);
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  }
}

/* ------------------------------------------------------------ deep link */
export function initDialogDeepLink() {
  const open = () => {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    if (!id) return;
    const target = document.getElementById(id);
    if (target instanceof HTMLDialogElement && !target.open && !document.querySelector('dialog[open]')) target.showModal();
  };
  if (!$('dialog')) return;
  open();
  window.addEventListener('hashchange', open);
}

/* ------------------------------------------------------------ countdown */
export function initCountdown() {
  const els = $$('[data-countdown]');
  if (!els.length) return;
  const pad = (n, len) => String(n).padStart(len, '0');
  const tick = () => {
    const now = Date.now();
    for (const el of els) {
      const start = Date.parse(el.getAttribute('datetime') || '2027-02-19T09:00:00+01:00');
      const end = Date.parse(el.dataset.end || '2027-02-20T23:59:59+01:00');
      if (Number.isNaN(start)) continue;
      let text;
      if (now < start) {
        const total = Math.floor((start - now) / 60000);
        const days = Math.floor(total / 1440);
        const hours = Math.floor((total % 1440) / 60);
        const mins = total % 60;
        text = `${pad(days, 3)} d · ${pad(hours, 2)} h · ${pad(mins, 2)} min`;
      } else if (now <= end) {
        text = '¡En marcha!';
      } else {
        text = 'Edición celebrada: ¡gracias por venir!';
      }
      if (el.textContent !== text) el.textContent = text;
    }
  };
  const schedule = () => {
    tick();
    setTimeout(schedule, 60000 - (Date.now() % 60000) + 50);
  };
  schedule();
}

/* --------------------------------------------------------- agenda en vivo */
export function initAgendaLive() {
  const slots = $$('.slot');
  if (!slots.length) return;
  const range = (slot) => {
    const times = $$('time[datetime]', slot.querySelector('.slot__time') || slot);
    if (times.length < 2) return null;
    const a = Date.parse(times[0].getAttribute('datetime'));
    const b = Date.parse(times[1].getAttribute('datetime'));
    return Number.isNaN(a) || Number.isNaN(b) ? null : [a, b];
  };
  const ranges = slots.map(range);
  const update = () => {
    const now = Date.now();
    slots.forEach((slot, i) => {
      const r = ranges[i];
      const live = r && now >= r[0] && now < r[1];
      if (live) slot.setAttribute('aria-current', 'time');
      else slot.removeAttribute('aria-current');
    });
  };
  update();
  setInterval(update, 60000);
}

/* ------------------------------------------------------------- lightbox */
export function initLightbox() {
  const links = $$('[data-lightbox]');
  if (!links.length) return;
  let dialog = $('#lightbox');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'lightbox';
    dialog.setAttribute('aria-label', 'Fotografía ampliada');
    dialog.setAttribute('closedby', 'any');
    dialog.innerHTML = `
      <img class="lightbox__img" alt="">
      <div class="lightbox__bar">
        <span class="lightbox__count" aria-live="polite"></span>
        <div class="lightbox__btns">
          <button type="button" class="lightbox__prev" aria-label="Anterior"><svg class="icon" aria-hidden="true" focusable="false"><use href="/assets/img/icons.svg#i-arrow-right"/></svg></button>
          <button type="button" class="lightbox__next" aria-label="Siguiente"><svg class="icon" aria-hidden="true" focusable="false"><use href="/assets/img/icons.svg#i-arrow-right"/></svg></button>
          <button type="button" class="lightbox__close" aria-label="Cerrar" autofocus><svg class="icon" aria-hidden="true" focusable="false"><use href="/assets/img/icons.svg#i-close"/></svg></button>
        </div>
      </div>`;
    document.body.append(dialog);
    // El dialogo es nuevo: el fallback de closedby se aplica a mano.
    if (!('closedBy' in HTMLDialogElement.prototype)) initClosedbyFallback();
  }
  const img = $('.lightbox__img', dialog);
  const count = $('.lightbox__count', dialog);
  let index = 0;

  const show = (i, animate) => {
    index = (i + links.length) % links.length;
    const link = links[index];
    const thumb = $('img', link);
    img.src = link.getAttribute('href');
    img.alt = thumb ? thumb.alt : '';
    if (count) count.textContent = `${index + 1} / ${links.length}`;
    if (animate && !reducedMotion()) {
      img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' });
    }
  };

  links.forEach((link, i) => {
    link.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.button > 0) return;
      event.preventDefault();
      show(i, false);
      if (!dialog.open) dialog.showModal();
    });
  });
  $('.lightbox__prev', dialog).addEventListener('click', () => show(index - 1, true));
  $('.lightbox__next', dialog).addEventListener('click', () => show(index + 1, true));
  $('.lightbox__close', dialog).addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') { show(index - 1, false); event.preventDefault(); }
    if (event.key === 'ArrowRight') { show(index + 1, false); event.preventDefault(); }
  });
}

/* --------------------------------------------------------------- develop */
export function initDevelop() {
  const els = $$('[data-develop]');
  if (!els.length) return;
  if (reducedMotion() || !('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('is-developed'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-developed');
      io.unobserve(entry.target);
    }
  }, { threshold: 0.35 });
  els.forEach((el) => io.observe(el));
}

/* ------------------------------------------------------------------ copy */
export function initCopy() {
  const buttons = $$('[data-copy]');
  if (!buttons.length) return;
  let status = $('.copy-status');
  if (!status) {
    status = document.createElement('p');
    status.className = 'copy-status';
    status.setAttribute('aria-live', 'polite');
    document.body.append(status);
  }
  for (const button of buttons) {
    const label = $('span', button) || button;
    const original = label.textContent;
    let timer;
    button.addEventListener('click', async () => {
      const value = button.dataset.copy;
      let ok = true;
      try {
        await navigator.clipboard.writeText(value);
      } catch {
        const area = document.createElement('textarea');
        area.value = value;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.append(area);
        area.select();
        try { ok = document.execCommand('copy'); } catch { ok = false; }
        area.remove();
      }
      clearTimeout(timer);
      label.textContent = ok ? 'Copiado' : 'No se pudo copiar';
      status.textContent = ok ? `${value} copiado` : 'No se pudo copiar';
      timer = setTimeout(() => {
        label.textContent = original;
        status.textContent = '';
      }, 1500);
    });
  }
}

/* ----------------------------------------------------------------- theme */
const THEME_KEY = 'hackon-theme';
const THEME_BAR = { dark: '#140C0B', light: '#F6F5F3' };
export function initTheme() {
  const button = $('.theme-toggle');
  const scheme = $('meta[name="color-scheme"]');
  const bar = $('meta[name="theme-color"]');
  if (!button || !scheme) return;
  const apply = (mode) => { scheme.content = mode; if (bar) bar.content = THEME_BAR[mode]; };
  const stored = () => { try { return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark'; } catch { return 'dark'; } };
  button.addEventListener('click', () => {
    const next = scheme.content === 'light' ? 'dark' : 'light';
    try { if (next === 'light') localStorage.setItem(THEME_KEY, 'light'); else localStorage.removeItem(THEME_KEY); } catch { /* sin almacenamiento: solo esta visita */ }
    if (!document.startViewTransition || reducedMotion()) { apply(next); return; }
    const root = document.documentElement;
    root.dataset.vt = 'theme';
    document.startViewTransition(() => apply(next)).finished.finally(() => { delete root.dataset.vt; });
  });
  window.addEventListener('storage', (e) => { if (e.key === THEME_KEY) apply(stored()); }); // otra pestana
  window.addEventListener('pageshow', (e) => { if (e.persisted) apply(stored()); }); // vuelta desde bfcache
}

/* ------------------------------------------------------------------ init */
const inits = [
  initNav, initCommandFallback, initClosedbyFallback, initDialogDeepLink,
  initCountdown, initAgendaLive, initLightbox, initDevelop, initCopy, initTheme,
];
for (const fn of inits) {
  try { fn(); } catch (error) { console.error(`[hackon] ${fn.name}`, error); }
}
