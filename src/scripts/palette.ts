// 命令面板：Ctrl/⌘ K 或 “/” 打开。
import { toggleTheme, toggleLang, toggleGrid, copy } from './site';

type Item = { group: string; en: string; zh?: string; hint?: string; href?: string; action?: string; keywords?: string };

const dlg = document.querySelector<HTMLDialogElement>('[data-palette]');
const input = document.querySelector<HTMLInputElement>('[data-pal-input]');
const list = document.querySelector<HTMLUListElement>('[data-pal-list]');
const data: Item[] = JSON.parse(document.getElementById('palette-data')?.textContent || '[]');
const email = data.find((d) => d.action === 'copy-email')?.hint ?? '';

let shown: Item[] = [];
let sel = 0;

const isZh = () => document.documentElement.classList.contains('zh');
const label = (it: Item) => (isZh() && it.zh ? it.zh : it.en);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** subsequence fuzzy match; returns score and matched indices */
function match(q: string, text: string): { score: number; idx: number[] } | null {
  if (!q) return { score: 0, idx: [] };
  const t = text.toLowerCase();
  const direct = t.indexOf(q);
  if (direct >= 0) return { score: 100 - direct, idx: [...Array(q.length).keys()].map((k) => k + direct) };
  const idx: number[] = [];
  let j = 0;
  for (let i = 0; i < t.length && j < q.length; i++) if (t[i] === q[j]) { idx.push(i); j++; }
  if (j < q.length) return null;
  const spread = idx[idx.length - 1] - idx[0];
  if (spread > Math.max(8, q.length * 3)) return null; // too scattered to be meant
  return { score: 50 - spread, idx };
}

function highlight(text: string, idx: number[]) {
  if (!idx.length) return esc(text);
  const set = new Set(idx);
  return [...text].map((c, i) => (set.has(i) ? `<mark>${esc(c)}</mark>` : esc(c))).join('');
}

function render() {
  if (!list || !input) return;
  const q = input.value.trim().toLowerCase();
  const scored = data
    .map((it) => {
      const l = label(it);
      const m = match(q, l);
      const hay = `${it.en} ${it.zh ?? ''} ${it.keywords ?? ''}`.toLowerCase();
      const alt = !m && q && hay.includes(q);
      const best = m ?? (alt ? { score: 10, idx: [] } : null);
      return best ? { it, l, ...best } : null;
    })
    .filter(Boolean) as { it: Item; l: string; score: number; idx: number[] }[];
  if (q) scored.sort((a, b) => b.score - a.score);
  shown = scored.map((s) => s.it);
  sel = Math.min(sel, Math.max(0, shown.length - 1));
  if (!shown.length) {
    list.innerHTML = `<li class="pal-empty">${isZh() ? '没有找到。' : 'Nothing in the index matches.'}</li>`;
    return;
  }
  let html = '';
  let group = '';
  scored.forEach((s, i) => {
    if (!q && s.it.group !== group) {
      group = s.it.group;
      html += `<li class="pal-group" role="presentation">${esc(group)}</li>`;
    }
    html += `<li class="pal-item" role="option" data-i="${i}" aria-selected="${i === sel}"><span class="pt">${highlight(s.l, s.idx)}</span><span class="ph">${esc(s.it.hint ?? '')}</span></li>`;
  });
  list.innerHTML = html;
}

function move(d: number) {
  if (!shown.length || !list) return;
  sel = (sel + d + shown.length) % shown.length;
  list.querySelectorAll('.pal-item').forEach((el) => el.setAttribute('aria-selected', String(Number((el as HTMLElement).dataset.i) === sel)));
  list.querySelector(`[data-i="${sel}"]`)?.scrollIntoView({ block: 'nearest' });
}

function run(it?: Item) {
  if (!it || !dlg) return;
  dlg.close();
  if (it.href) {
    if (/^https?:/.test(it.href)) window.open(it.href, '_blank', 'noopener');
    else location.href = it.href;
    return;
  }
  if (it.action === 'theme') toggleTheme();
  if (it.action === 'lang') toggleLang();
  if (it.action === 'grid') toggleGrid();
  if (it.action === 'copy-email') copy(email, email);
}

export function openPalette() {
  if (!dlg || !input || dlg.open) return;
  input.value = '';
  input.placeholder = isZh() ? '搜索笔记、项目、章节……' : 'Search notes, projects, sections…';
  sel = 0;
  render();
  dlg.showModal();
  input.focus();
}

document.querySelectorAll('[data-palette-open]').forEach((b) => b.addEventListener('click', openPalette));
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    dlg?.open ? dlg.close() : openPalette();
    return;
  }
  const t = e.target as HTMLElement;
  if (e.key === '/' && !t.closest('input, textarea, [contenteditable], dialog[open]')) {
    e.preventDefault();
    openPalette();
  }
});
input?.addEventListener('input', () => { sel = 0; render(); });
input?.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
  else if (e.key === 'Enter') { e.preventDefault(); run(shown[sel]); }
});
list?.addEventListener('click', (e) => {
  const li = (e.target as HTMLElement).closest<HTMLElement>('.pal-item');
  if (li) run(shown[Number(li.dataset.i)]);
});
list?.addEventListener('mousemove', (e) => {
  const li = (e.target as HTMLElement).closest<HTMLElement>('.pal-item');
  if (li && Number(li.dataset.i) !== sel) { sel = Number(li.dataset.i); move(0); }
});
dlg?.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
