// 仅有的交互：中英切换、首页 “More” 展开。
const root = document.documentElement;

document.querySelectorAll('[data-lang-toggle]').forEach((b) =>
  b.addEventListener('click', () => {
    const zh = !root.classList.contains('zh');
    root.classList.toggle('zh', zh);
    root.lang = zh ? 'zh-CN' : 'en';
    try { localStorage.setItem('lang', zh ? 'zh' : 'en'); } catch {}
  }),
);

document.querySelectorAll<HTMLElement>('[data-more]').forEach((btn) =>
  btn.addEventListener('click', () => btn.closest('.bio')?.classList.add('open')),
);
