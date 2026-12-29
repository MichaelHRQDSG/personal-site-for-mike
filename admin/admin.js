// 内容后台前端：根据 site.json 的结构自动生成表单；笔记 / 项目直接编辑 Markdown。

const $ = (s, el = document) => el.querySelector(s);

/** 简易 DOM 构造 */
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}

/* ---------------- config ---------------- */
const VIEWS = {
  profile: { title: '个人简介', path: ['profile'], help: '首页顶部的问候语、照片、近况、简介与联系方式。' },
  publications: { title: '论文', path: ['publications'], help: '首页 “Research” 列表与研究页共用。' },
  research: { title: '研究页', path: ['research'], help: '研究页的简介与经历。' },
  openSource: { title: '开源', path: ['openSource'], help: '首页与研究页里的开源项目链接。' },
  life: { title: '生活页', path: ['life'], help: '生活页的简介与照片，按顺序显示。' },
  notes: { title: '笔记', collection: 'notes', base: '/notes/' },
  projects: { title: '项目', collection: 'projects', base: '/projects/' },
};

const LABELS = {
  name: '姓名', greeting: '问候语（首页大标题，*星号* 包住的字会变成强调色斜体）', role: '身份（问候语下方的一行）', portrait: '首页照片', now: '近况（首页照片旁的一行，可留空）', email: '邮箱', github: 'GitHub 链接', bio: '简介（首页第一段，始终显示）', more: '更多（点击 More 后展开的段落）',
  src: '图片地址', full: '大图地址（点开后显示，可留空）', alt: '图片说明', w: '宽', h: '高', caption: '图注',
  title: '标题', venue: '发表于', year: '年份', note: '备注（如获奖，可留空）', href: '链接', links: '其他链接',
  label: '文字', intro: '简介', experience: '经历', period: '时间', org: '机构', detail: '说明', photos: '照片',
};
const LONG = new Set(['bio', 'intro', 'detail', 'more', 'now']);
const TEMPLATES = {
  more: { en: '', zh: '' },
  photos: { src: '', full: '', alt: '', w: 0, h: 0 },
  links: { label: '', href: '' },
  openSource: { label: '', href: '' },
  publications: { title: { en: '', zh: '' }, venue: { en: '', zh: '' }, year: new Date().getFullYear(), note: { en: '', zh: '' }, href: '', links: [] },
  experience: { period: '', title: { en: '', zh: '' }, org: { en: '', zh: '' }, detail: { en: '', zh: '' } },
};

/* ---------------- state ---------------- */
const state = {
  view: 'profile',
  site: null,
  siteDirty: false,
  siteUrl: 'http://localhost:4321',
  coll: null, // { name, items, file, text, dirty }
};

/* ---------------- utils ---------------- */
async function api(url, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `请求失败（${res.status}）`);
  return data;
}

let toastTimer;
function toast(msg, err = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = `toast show${err ? ' err' : ''}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = 'toast'), err ? 4000 : 1800);
}

const getIn = (obj, path) => path.reduce((o, k) => (o == null ? o : o[k]), obj);
function setIn(obj, path, value) {
  const last = path[path.length - 1];
  getIn(obj, path.slice(0, -1))[last] = value;
}

function blank(v, key) {
  if (Array.isArray(v)) return [];
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, blank(x, k)]));
  if (typeof v === 'number') return key === 'year' ? new Date().getFullYear() : 0;
  if (typeof v === 'boolean') return false;
  return '';
}
function newItem(arr, key) {
  if (arr.length) return blank(arr[arr.length - 1]);
  return structuredClone(TEMPLATES[key] ?? '');
}

const isPair = (v) => v && typeof v === 'object' && !Array.isArray(v) && 'en' in v && Object.keys(v).every((k) => k === 'en' || k === 'zh');
const isPhoto = (v) => v && typeof v === 'object' && !Array.isArray(v) && 'src' in v && 'w' in v;
const labelOf = (key) => LABELS[key] ?? key;

/* ---------------- status / save ---------------- */
function isDirty() {
  return VIEWS[state.view].collection ? !!state.coll?.dirty : state.siteDirty;
}
function refreshBar(msg, cls = '') {
  const s = $('#status');
  const dirty = isDirty();
  s.textContent = msg ?? (dirty ? '有未保存的修改' : '');
  s.className = `status ${msg ? cls : dirty ? 'dirty' : ''}`;
  $('#save').disabled = !dirty;
}
function markSite() {
  state.siteDirty = true;
  refreshBar();
}

async function save() {
  try {
    if (VIEWS[state.view].collection) {
      const c = state.coll;
      if (!c?.file || !c.dirty) return;
      await api(`/api/content/${c.name}/${encodeURIComponent(c.file)}`, { method: 'PUT', body: { text: c.text } });
      c.dirty = false;
      await loadList(c.name);
      renderCollection();
    } else {
      if (!state.siteDirty) return;
      await api('/api/site', { method: 'PUT', body: state.site });
      state.siteDirty = false;
    }
    const t = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    refreshBar(`已保存 ${t}`, 'ok');
    toast('已保存');
  } catch (e) {
    toast(e.message, true);
  }
}

/* ---------------- image upload ---------------- */
function pickImage() {
  return new Promise((resolve) => {
    const input = $('#file-input');
    input.value = '';
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.click();
  });
}
const readDataUrl = (file) =>
  new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = fail;
    r.readAsDataURL(file);
  });
const imageSize = (url) =>
  new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => ok({ w: 0, h: 0 });
    img.src = url;
  });

async function uploadImage() {
  const file = await pickImage();
  if (!file) return null;
  if (file.size > 20 * 1024 * 1024) {
    toast('图片太大（上限 20 MB）', true);
    return null;
  }
  toast('上传中…');
  const data = await readDataUrl(file);
  const { w, h } = await imageSize(data);
  const { src } = await api('/api/upload', { method: 'POST', body: { name: file.name, data } });
  toast('已上传');
  return { src, w, h, name: file.name };
}

/* ---------------- form editor ---------------- */
function textControl(value, path, key, long) {
  const onInput = (e) => {
    setIn(state.site, path, e.target.value);
    markSite();
  };
  if (long || String(value).length > 90) {
    const ta = h('textarea', { rows: 2, oninput: onInput });
    ta.value = value;
    const fit = () => {
      ta.style.height = 'auto';
      ta.style.height = `${ta.scrollHeight + 2}px`;
    };
    ta.addEventListener('input', fit);
    requestAnimationFrame(fit);
    return ta;
  }
  return h('input', { type: key === 'href' || key === 'github' || key === 'src' || key === 'full' ? 'url' : 'text', value, oninput: onInput });
}

function renderPair(value, path, key) {
  const long = LONG.has(key) || (value.en || '').length > 90 || (value.zh || '').length > 60;
  if (!('zh' in value)) value.zh = '';
  return h(
    'div',
    { class: 'pair' },
    h('div', {}, h('div', { class: 'lang' }, 'English'), textControl(value.en ?? '', [...path, 'en'], key, long)),
    h('div', {}, h('div', { class: 'lang' }, '中文'), textControl(value.zh ?? '', [...path, 'zh'], key, long)),
  );
}

function renderPhoto(value, path) {
  const thumb = h('div', { class: 'thumb' }, value.src ? '' : '无图片');
  if (value.src) thumb.style.backgroundImage = `url("${value.src}")`;
  const upload = h('button', {
    class: 'btn small',
    type: 'button',
    onclick: async () => {
      try {
        const r = await uploadImage();
        if (!r) return;
        Object.assign(value, { src: r.src, w: r.w, h: r.h });
        if ('full' in value) value.full = r.src;
        if ('alt' in value && !value.alt) value.alt = r.name.replace(/\.[^.]+$/, '');
        markSite();
        render();
      } catch (e) {
        toast(e.message, true);
      }
    },
  }, value.src ? '更换图片' : '上传图片');
  const fields = h('div');
  const dims = h('div', { class: 'row2' });
  for (const [k, v] of Object.entries(value)) {
    if (k === 'w' || k === 'h') dims.append(field(k, renderValue(v, [...path, k], k)));
    else fields.append(field(k, renderValue(v, [...path, k], k)));
  }
  fields.append(dims);
  return h('div', { class: 'photo' }, h('div', {}, thumb, upload), fields);
}

function field(key, control) {
  return h('div', { class: 'field' }, h('label', {}, labelOf(key)), control);
}

function renderArray(arr, path, key, nested = false) {
  const wrap = h('div', { class: nested ? 'group-box' : '' });
  arr.forEach((item, i) => {
    const move = (d) => {
      const j = i + d;
      if (j < 0 || j >= arr.length) return;
      [arr[i], arr[j]] = [arr[j], arr[i]];
      markSite();
      render();
    };
    const head = h(
      'div',
      { class: 'card-head' },
      h('span', { class: 'n' }, `#${i + 1}`),
      h('button', { class: 'icon', type: 'button', title: '上移', onclick: () => move(-1) }, '↑'),
      h('button', { class: 'icon', type: 'button', title: '下移', onclick: () => move(1) }, '↓'),
      h('button', {
        class: 'icon danger',
        type: 'button',
        title: '删除',
        onclick: () => {
          if (!confirm(`删除第 ${i + 1} 项？（保存后生效）`)) return;
          arr.splice(i, 1);
          markSite();
          render();
        },
      }, '删除'),
    );
    wrap.append(h('div', { class: 'card' }, head, renderValue(item, [...path, i], key, true)));
  });
  wrap.append(
    h('button', {
      class: 'btn small add',
      type: 'button',
      onclick: () => {
        arr.push(newItem(arr, key));
        markSite();
        render();
      },
    }, '+ 添加一项'),
  );
  return wrap;
}

function renderValue(value, path, key, inArray = false) {
  if (isPair(value)) return renderPair(value, path, key);
  if (isPhoto(value)) return renderPhoto(value, path);
  if (Array.isArray(value)) return renderArray(value, path, key, !inArray && path.length > 1);
  if (value && typeof value === 'object') {
    const box = h('div');
    for (const [k, v] of Object.entries(value)) box.append(field(k, renderValue(v, [...path, k], k)));
    return box;
  }
  if (typeof value === 'number')
    return h('input', {
      type: 'number',
      value: String(value),
      oninput: (e) => {
        setIn(state.site, path, e.target.value === '' ? 0 : Number(e.target.value));
        markSite();
      },
    });
  if (typeof value === 'boolean')
    return h('label', { class: 'check' }, h('input', {
      type: 'checkbox',
      checked: value,
      onchange: (e) => {
        setIn(state.site, path, e.target.checked);
        markSite();
      },
    }), '是');
  return textControl(value ?? '', path, key, LONG.has(key));
}

function renderSiteView(v) {
  const root = getIn(state.site, v.path);
  const view = $('#view');
  const scroll = scrollY;
  view.replaceChildren(h('p', { class: 'field help', style: 'color:var(--muted)' }, v.help || ''), renderValue(root, v.path, v.path.at(-1)));
  scrollTo(0, scroll);
}

/* ---------------- markdown collections ---------------- */
async function loadList(name) {
  const items = await api(`/api/content/${name}`);
  state.coll = { ...(state.coll?.name === name ? state.coll : { name, file: null, text: '', dirty: false }), items };
}

async function openFile(file) {
  const c = state.coll;
  if (c.dirty && !confirm('当前文件有未保存的修改，放弃并打开另一个？')) return;
  const { text } = await api(`/api/content/${c.name}/${encodeURIComponent(file)}`);
  Object.assign(c, { file, text, dirty: false });
  renderCollection();
  refreshBar();
}

async function createFile() {
  const c = state.coll;
  if (c.dirty && !confirm('当前文件有未保存的修改，放弃并新建？')) return;
  const title = prompt(c.name === 'notes' ? '新笔记的标题：' : '新项目的名称：');
  if (!title) return;
  const guess = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const slug = prompt('网址名（只用小写字母、数字和 -，会成为网址的一部分）：', guess || `${c.name === 'notes' ? 'note' : 'project'}-${Date.now().toString(36)}`);
  if (!slug) return;
  try {
    const { file } = await api(`/api/content/${c.name}`, { method: 'POST', body: { slug, title } });
    c.dirty = false;
    await loadList(c.name);
    await openFile(file);
    toast('已新建');
  } catch (e) {
    toast(e.message, true);
  }
}

/* ---- 导入 .md 文件（可同时选上文中引用的图片） ---- */
const MD_RE = /\.(md|markdown|mdx)$/i;
const IMG_RE = /\.(jpe?g|png|webp|gif|avif)$/i;
const readText = (file) =>
  new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = fail;
    r.readAsText(file, 'utf-8');
  });
const baseName = (p) => {
  const last = String(p).split(/[\\/]/).pop().split(/[?#]/)[0];
  try {
    return decodeURIComponent(last).toLowerCase();
  } catch {
    return last.toLowerCase();
  }
};

async function importFiles(fileList) {
  const c = state.coll;
  const files = [...fileList];
  const mds = files.filter((f) => MD_RE.test(f.name));
  const imgs = files.filter((f) => IMG_RE.test(f.name));
  if (!mds.length) {
    toast('请选择 .md / .markdown / .mdx 文件（可同时选上其中引用的图片）', true);
    return;
  }
  if (c.dirty && !confirm('当前文件有未保存的修改，放弃并导入？')) return;

  try {
    // 1. 先上传一起选中的图片，记下“文件名 → 网站路径”
    const map = new Map();
    for (const img of imgs) {
      toast(`上传图片 ${img.name}…`);
      const data = await readDataUrl(img);
      const { src } = await api('/api/upload', { method: 'POST', body: { name: img.name, data } });
      map.set(img.name.toLowerCase(), src);
    }

    // 2. 逐个导入 md，把正文里指向这些图片的相对路径换成上传后的地址
    let last = null;
    let done = 0;
    const missing = new Set();
    for (const md of mds) {
      let text = await readText(md);
      text = text.replace(/(!\[[^\]]*\]\()(<?)([^)\s>]+)(>?)((?:\s+"[^"]*")?\))/g, (all, pre, _lt, url, _gt, post) => {
        if (/^(https?:|\/|data:)/i.test(url)) return all;
        const hit = map.get(baseName(url));
        return hit ? `${pre}${hit}${post}` : all;
      });
      let res;
      try {
        res = await api(`/api/import/${c.name}`, { method: 'POST', body: { filename: md.name, text } });
      } catch (e) {
        if (!/已存在/.test(e.message)) throw e;
        if (!confirm(`${e.message}\n要用 ${md.name} 覆盖它吗？`)) continue;
        res = await api(`/api/import/${c.name}`, { method: 'POST', body: { filename: md.name, text, overwrite: true } });
      }
      (res.missingImages || []).forEach((n) => missing.add(n));
      last = res.file;
      done++;
    }

    c.dirty = false;
    await loadList(c.name);
    if (last) await openFile(last);
    else renderCollection();
    let msg = `已导入 ${done} 个文件`;
    if (missing.size)
      msg += `；${missing.size} 张图片没有一起上传（${[...missing].slice(0, 3).join('、')}${missing.size > 3 ? '…' : ''}），已指向 /images/notes/，把图片放进 public/images/notes/ 或用“插入图片”替换即可`;
    toast(msg, missing.size > 0);
  } catch (e) {
    toast(e.message, true);
  }
}

function pickMarkdown() {
  const input = $('#md-input');
  input.value = '';
  input.click();
}
$('#md-input').addEventListener('change', (e) => {
  const files = e.target.files;
  if (files?.length && state.coll) importFiles(files);
});

async function deleteFile() {
  const c = state.coll;
  if (!c.file || !confirm(`删除 ${c.file}？\n文件会移到项目里的 .trash/ 文件夹，可以找回。`)) return;
  try {
    await api(`/api/content/${c.name}/${encodeURIComponent(c.file)}`, { method: 'DELETE' });
    Object.assign(c, { file: null, text: '', dirty: false });
    await loadList(c.name);
    renderCollection();
    refreshBar();
    toast('已移到 .trash/');
  } catch (e) {
    toast(e.message, true);
  }
}

function renderCollection() {
  const c = state.coll;
  const v = VIEWS[state.view];
  const list = h('ul');
  for (const it of c.items) {
    list.append(
      h('li', { class: it.file === c.file ? 'active' : '', onclick: () => openFile(it.file) },
        h('span', { class: 't' }, it.title, it.draft ? h('span', { class: 'tag' }, '草稿') : null, it.template ? h('span', { class: 'tag' }, '模板') : null),
        h('span', { class: 'd' }, `${it.date || ''}  ${it.file}`),
      ),
    );
  }
  const files = h('div', { class: 'files' },
    h('div', { class: 'head' },
      h('strong', {}, `${c.items.filter((i) => !i.template).length} 篇`),
      h('span', { class: 'head-actions' },
        h('button', { class: 'btn small', type: 'button', onclick: pickMarkdown, title: '可多选，也可以把文件拖到这里' }, '上传 .md'),
        h('button', { class: 'btn small', type: 'button', onclick: createFile }, '+ 新建'),
      ),
    ),
    list,
    h('p', { class: 'drop-hint' }, '把 .md 文件（连同其中的图片）拖到这里也可以导入'),
  );
  // 拖拽导入
  files.addEventListener('dragover', (e) => {
    if (![...(e.dataTransfer?.types || [])].includes('Files')) return;
    e.preventDefault();
    files.classList.add('drag');
  });
  files.addEventListener('dragleave', (e) => {
    if (!files.contains(e.relatedTarget)) files.classList.remove('drag');
  });
  files.addEventListener('drop', (e) => {
    e.preventDefault();
    files.classList.remove('drag');
    if (e.dataTransfer?.files?.length) importFiles(e.dataTransfer.files);
  });

  let editor;
  if (!c.file) {
    editor = h('div', { class: 'editor empty' }, '从左侧选择一个文件，或新建一个。');
  } else {
    const ta = h('textarea', { spellcheck: 'false' });
    ta.value = c.text;
    ta.addEventListener('input', () => {
      c.text = ta.value;
      if (!c.dirty) {
        c.dirty = true;
        refreshBar();
      }
    });
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end');
        ta.dispatchEvent(new Event('input'));
      }
    });
    const slug = c.file.replace(/\.mdx?$/, '');
    const insertImg = h('button', {
      class: 'btn small',
      type: 'button',
      onclick: async () => {
        try {
          const r = await uploadImage();
          if (!r) return;
          ta.focus();
          ta.setRangeText(`\n![${r.name.replace(/\.[^.]+$/, '')}](${r.src})\n`, ta.selectionStart, ta.selectionEnd, 'end');
          ta.dispatchEvent(new Event('input'));
        } catch (e) {
          toast(e.message, true);
        }
      },
    }, '插入图片');
    editor = h('div', { class: 'editor' },
      h('div', { class: 'tools' },
        h('span', { class: 'fname' }, c.file),
        insertImg,
        c.file.startsWith('_') ? null : h('a', { class: 'btn small', href: `${state.siteUrl}${v.base}${slug}/`, target: '_blank', rel: 'noopener' }, '在网站中查看 ↗'),
        h('button', { class: 'btn small danger', type: 'button', onclick: deleteFile }, '删除'),
      ),
      ta,
    );
  }
  $('#view').replaceChildren(h('div', { class: 'split' }, files, editor));
}

/* ---------------- routing ---------------- */
async function render() {
  const v = VIEWS[state.view];
  $('#title').textContent = v.title;
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.view === state.view));
  $('#view-site').href = state.siteUrl + (v.collection ? v.base : { research: '/research/', life: '/life/' }[state.view] ?? '/');
  if (v.collection) {
    if (state.coll?.name !== v.collection) {
      state.coll = null;
      await loadList(v.collection);
    }
    renderCollection();
  } else renderSiteView(v);
  refreshBar();
}

async function go(view) {
  if (!VIEWS[view]) view = 'profile';
  if (view === state.view && document.querySelector('#view').childElementCount) return;
  const leavingColl = VIEWS[state.view]?.collection;
  if (leavingColl && state.coll?.dirty && !confirm('当前文件有未保存的修改，确定离开？')) {
    location.hash = state.view;
    return;
  }
  if (leavingColl && state.coll) state.coll.dirty = false;
  state.view = view;
  try {
    await render();
  } catch (e) {
    toast(e.message, true);
  }
}

window.addEventListener('hashchange', () => go(location.hash.slice(1)));
$('#save').addEventListener('click', save);
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    save();
  }
});
window.addEventListener('beforeunload', (e) => {
  if (state.siteDirty || state.coll?.dirty) e.preventDefault();
});

(async () => {
  try {
    const [cfg, site] = await Promise.all([api('/api/config'), api('/api/site')]);
    state.siteUrl = cfg.siteUrl;
    state.site = site;
    state.view = '';
    await go(location.hash.slice(1) || 'profile');
  } catch (e) {
    $('#view').textContent = `加载失败：${e.message}`;
  }
})();
