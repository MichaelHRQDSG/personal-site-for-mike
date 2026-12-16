// 全站交互：主题、语言、时钟、网格、复制、相册、履历联动、渐显。
const root = document.documentElement;
const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);
document.querySelectorAll<HTMLElement>('[data-mod]').forEach((k) => (k.textContent = isMac ? '⌘ K' : 'Ctrl K'));

/* ---------- toast ---------- */
const toastEl = document.querySelector<HTMLElement>('[data-toast]');
let toastTimer = 0;
export function toast(msg: string) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 1600);
}
const zh = () => root.classList.contains('zh');

/* ---------- theme ---------- */
export function toggleTheme() {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch {}
  window.dispatchEvent(new CustomEvent('themechange'));
}
document.querySelectorAll('[data-theme-toggle]').forEach((b) => b.addEventListener('click', toggleTheme));

/* ---------- language ---------- */
export function toggleLang() {
  const toZh = !zh();
  root.classList.toggle('zh', toZh);
  root.lang = toZh ? 'zh-CN' : 'en';
  try { localStorage.setItem('lang', toZh ? 'zh' : 'en'); } catch {}
  window.dispatchEvent(new CustomEvent('langchange'));
}
document.querySelectorAll('[data-lang-toggle]').forEach((b) => b.addEventListener('click', toggleLang));

/* ---------- grid ---------- */
export function toggleGrid() {
  document.body.classList.toggle('show-grid');
}

/* ---------- copy ---------- */
export async function copy(text: string, label?: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(label ?? (zh() ? '已复制' : 'Copied'));
  } catch {
    toast(zh() ? '复制失败' : 'Copy failed');
  }
}
document.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-copy]');
  if (!btn) return;
  e.preventDefault();
  const src = btn.dataset.copySrc ? document.getElementById(btn.dataset.copySrc)?.textContent : btn.dataset.copy;
  if (src) copy(src.trim(), btn.dataset.copyMsg);
});

/* ---------- BibTeX toggles ---------- */
document.querySelectorAll<HTMLButtonElement>('[data-bib-toggle]').forEach((b) => {
  b.addEventListener('click', () => {
    const el = document.getElementById(b.getAttribute('aria-controls')!);
    if (!el) return;
    const open = el.hidden;
    el.hidden = !open;
    b.setAttribute('aria-expanded', String(open));
  });
});

/* ---------- keyboard shortcuts ---------- */
document.addEventListener('keydown', (e) => {
  const t = e.target as HTMLElement;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (t.closest('input, textarea, select, [contenteditable], dialog[open]')) return;
  const k = e.key.toLowerCase();
  if (k === 't') toggleTheme();
  else if (k === 'l') toggleLang();
  else if (k === 'g') toggleGrid();
});

/* ---------- clock (UTC+8) ---------- */
const clock = document.querySelector<HTMLElement>('[data-clock]');
if (clock) {
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hour12: false });
  const tick = () => (clock.textContent = `UTC+8 ${fmt.format(new Date())}`);
  tick();
  setInterval(tick, 15_000);
}

/* ---------- masthead hairline ---------- */
const mast = document.querySelector('[data-masthead]');
const onScroll = () => mast?.classList.toggle('is-scrolled', scrollY > 8);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* ---------- reveal ---------- */
const reveals = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window && reveals.length) {
  const io = new IntersectionObserver(
    (entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
    }),
    { rootMargin: '0px 0px -8% 0px' },
  );
  reveals.forEach((r) => io.observe(r));
} else reveals.forEach((r) => r.classList.add('is-in'));

/* ---------- trajectory: ruler <-> rows ---------- */
document.querySelectorAll<HTMLElement>('[data-trajectory]').forEach((wrap) => {
  const focus = (id: string | null) => {
    wrap.classList.toggle('has-focus', !!id);
    wrap.querySelectorAll<HTMLElement | SVGElement>('[data-stint]').forEach((el) => {
      el.classList.toggle('is-focus', el.getAttribute('data-stint') === id);
    });
  };
  wrap.querySelectorAll<HTMLElement | SVGElement>('[data-stint]').forEach((el) => {
    const id = el.getAttribute('data-stint');
    el.addEventListener('mouseenter', () => focus(id));
    el.addEventListener('mouseleave', () => focus(null));
    el.addEventListener('focus', () => focus(id));
    el.addEventListener('blur', () => focus(null));
    if (el.tagName.toLowerCase() === 'rect') {
      el.addEventListener('click', () => {
        const row = wrap.querySelector<HTMLElement>(`li[data-stint="${id}"]`);
        row?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      });
    }
  });
});

/* ---------- plates lightbox ---------- */
const box = document.querySelector<HTMLDialogElement>('[data-lightbox]');
if (box) {
  const btns = [...document.querySelectorAll<HTMLButtonElement>('[data-plate]')];
  const img = box.querySelector<HTMLImageElement>('img')!;
  const cap = box.querySelector<HTMLElement>('[data-lb-cap]')!;
  let i = 0;
  const show = (n: number) => {
    i = (n + btns.length) % btns.length;
    const b = btns[i];
    img.src = b.dataset.full!;
    img.alt = b.querySelector('img')?.alt ?? '';
    cap.textContent = `Pl. ${['II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'][i] ?? i + 2} — ${zh() ? b.dataset.zh : b.dataset.en}`;
  };
  btns.forEach((b, n) => b.addEventListener('click', () => { show(n); box.showModal(); }));
  box.querySelector('[data-lb-prev]')?.addEventListener('click', () => show(i - 1));
  box.querySelector('[data-lb-next]')?.addEventListener('click', () => show(i + 1));
  box.querySelector('[data-lb-close]')?.addEventListener('click', () => box.close());
  box.addEventListener('click', (e) => { if (e.target === box || e.target === img) box.close(); });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(i - 1);
    if (e.key === 'ArrowRight') show(i + 1);
  });
}
