// 文章页：脚注 -> 页边注、目录高亮、阅读进度、代码复制。
import { copy } from './site';

const prose = document.querySelector<HTMLElement>('.prose');

/* ---------- footnotes become sidenotes ---------- */
if (prose) {
  const refs = prose.querySelectorAll<HTMLAnchorElement>('sup a[data-footnote-ref]');
  refs.forEach((a, n) => {
    const id = decodeURIComponent(a.hash.slice(1));
    const li = document.getElementById(id);
    if (!li) return;
    const note = document.createElement('span');
    note.className = 'sidenote';
    note.setAttribute('role', 'note');
    const num = document.createElement('span');
    num.className = 'sn-n';
    num.textContent = String(n + 1);
    note.append(num);
    const clone = li.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('[data-footnote-backref]').forEach((b) => b.remove());
    clone.querySelectorAll('p').forEach((p) => {
      const s = document.createElement('span');
      s.innerHTML = p.innerHTML + ' ';
      note.append(s);
    });
    if (!clone.querySelector('p')) note.append(...Array.from(clone.childNodes));
    a.textContent = String(n + 1);
    const sup = a.parentElement!;
    // a float must start inside the same block as the reference
    sup.after(note);
    const hot = (on: boolean) => note.classList.toggle('is-hot', on);
    a.addEventListener('mouseenter', () => hot(true));
    a.addEventListener('mouseleave', () => hot(false));
  });
  if (refs.length) prose.classList.add('has-sidenotes');

  /* ---------- section numbers on h2 ---------- */
  prose.querySelectorAll('h2:not(.sr-only)').forEach((h, i) => {
    if (h.closest('.footnotes')) return;
    const s = document.createElement('span');
    s.className = 'h-num';
    s.textContent = `§${i + 1}`;
    h.prepend(s);
  });

  /* ---------- code copy ---------- */
  prose.querySelectorAll('pre').forEach((pre) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'code-copy';
    b.textContent = 'copy';
    b.addEventListener('click', () => copy(pre.querySelector('code')?.innerText ?? pre.innerText));
    pre.append(b);
  });
}

/* ---------- TOC scrollspy ---------- */
const tocLinks = [...document.querySelectorAll<HTMLAnchorElement>('.toc a')];
const targets = tocLinks
  .map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1))))
  .filter(Boolean) as HTMLElement[];
const progress = document.querySelector<HTMLElement>('[data-progress]');

function spy() {
  const y = window.scrollY + window.innerHeight * 0.25;
  let active = -1;
  targets.forEach((t, i) => { if (t.offsetTop <= y) active = i; });
  tocLinks.forEach((a, i) => a.classList.toggle('is-active', i === active));
  if (progress && prose) {
    const r = prose.getBoundingClientRect();
    const total = r.height - window.innerHeight * 0.6;
    const p = Math.max(0, Math.min(1, -r.top / Math.max(1, total) + 0.0));
    progress.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
  }
}
addEventListener('scroll', spy, { passive: true });
addEventListener('resize', spy);
spy();
