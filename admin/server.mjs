// 本地内容后台：npm run admin，然后打开 http://localhost:4322
// 只监听 127.0.0.1，不随网站部署；没有登录，请勿暴露到公网。
//
// 数据：
//   src/data/site.json            首页 / 研究 / 生活 等结构化内容
//   src/content/notes/*.md(x)     笔记
//   src/content/projects/*.md(x)  项目
//   public/images/uploads/        上传的图片
// 保存 site.json 前会把旧版本备份到 .backup/；删除的笔记/项目会移到 .trash/。

import http from 'node:http';
import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ADMIN = path.join(ROOT, 'admin');
const SITE_JSON = path.join(ROOT, 'src/data/site.json');
const PUBLIC = path.join(ROOT, 'public');
const UPLOADS = path.join(PUBLIC, 'images/uploads');
const BACKUP = path.join(ROOT, '.backup');
const TRASH = path.join(ROOT, '.trash');
const COLLECTIONS = {
  notes: path.join(ROOT, 'src/content/notes'),
  projects: path.join(ROOT, 'src/content/projects'),
};
const PORT = Number(process.env.ADMIN_PORT || 4322);
const HOST = '127.0.0.1';
const SITE_URL = process.env.SITE_URL || 'http://localhost:4321';
const MAX_BODY = 25 * 1024 * 1024;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
};

/* ---------------- helpers ---------------- */
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function send(res, status, body, type = 'application/json; charset=utf-8') {
  const data = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(data);
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw new HttpError(413, '内容太大（上限 25 MB）');
    chunks.push(c);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function readJson(req) {
  try {
    return JSON.parse(await readBody(req));
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, '请求不是合法的 JSON');
  }
}

/** 确保 target 位于 base 目录之内，防止 ../ 越界 */
function inside(base, target) {
  const rel = path.relative(base, target);
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new HttpError(400, '非法路径');
  return target;
}

const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');

async function writeAtomic(file, text) {
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, text, 'utf8');
  await fs.rename(tmp, file);
}

// ADMIN_PUBLISH=1 时，写操作完成后重新构建静态站点，Nginx 会直接读到新的 dist/。
let publishQueue = Promise.resolve();
function publishSite() {
  if (process.env.ADMIN_PUBLISH !== '1') return Promise.resolve();
  const job = publishQueue.then(async () => {
    // 内容层会把条目缓存在 data-store.json。文件被删空时，这次缓存不会清掉，
    // 构建就会把已经删除的笔记/项目再次写进 dist。
    await fs.rm(path.join(ROOT, 'node_modules/.astro/data-store.json'), { force: true });
    await new Promise((resolve, reject) => {
      const child = spawn('npm', ['run', 'build'], { cwd: ROOT, stdio: 'inherit' });
      child.on('error', reject);
      child.on('exit', (code) => {
        if (code === 0) resolve();
        else reject(new HttpError(500, '内容已写入，但网站重新构建失败'));
      });
    });
  });
  publishQueue = job.catch(() => {});
  return job;
}

/* ---------------- site.json ---------------- */
async function backupSite() {
  await fs.mkdir(BACKUP, { recursive: true });
  await fs.copyFile(SITE_JSON, path.join(BACKUP, `site-${stamp()}.json`));
  const files = (await fs.readdir(BACKUP)).filter((f) => f.startsWith('site-')).sort();
  for (const f of files.slice(0, Math.max(0, files.length - 30))) await fs.unlink(path.join(BACKUP, f));
}

function validateSite(d) {
  const need = ['profile', 'photos', 'publications', 'research', 'openSource', 'life'];
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new HttpError(400, '数据必须是一个对象');
  for (const k of need) if (!(k in d)) throw new HttpError(400, `缺少字段：${k}`);
  if (!d.profile?.name?.en) throw new HttpError(400, '姓名（英文）不能为空');
}

/* ---------------- markdown collections ---------------- */
const FILE_RE = /^[a-z0-9一-龥][a-z0-9一-龥._-]*\.mdx?$/i;

function collectionDir(name) {
  const dir = COLLECTIONS[name];
  if (!dir) throw new HttpError(404, `没有这个栏目：${name}`);
  return dir;
}

function fileIn(name, file) {
  if (!FILE_RE.test(file)) throw new HttpError(400, '文件名只能包含字母、数字、中文、- _ .，并以 .md 或 .mdx 结尾');
  return inside(collectionDir(name), path.join(collectionDir(name), file));
}

function frontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  const out = {};
  if (!m) return out;
  for (const line of m[1].split(/\r?\n/)) {
    const mm = /^([A-Za-z]+):\s*(.*)$/.exec(line);
    if (mm) out[mm[1]] = mm[2].replace(/\s+#.*$/, '').replace(/^["']|["']$/g, '').trim();
  }
  return out;
}

async function listCollection(name) {
  const dir = collectionDir(name);
  const files = (await fs.readdir(dir)).filter((f) => /\.mdx?$/.test(f));
  const items = [];
  for (const f of files) {
    const text = await fs.readFile(path.join(dir, f), 'utf8');
    const fm = frontmatter(text);
    items.push({
      file: f,
      slug: f.replace(/\.mdx?$/, ''),
      title: fm.title || f,
      date: fm.date || fm.year || '',
      draft: fm.draft === 'true',
      template: f.startsWith('_'),
    });
  }
  return items.sort((a, b) => Number(a.template) - Number(b.template) || String(b.date).localeCompare(String(a.date)));
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const yaml = (s) => (/[:#\[\]{}"'&*!|>%@`]|^\s|\s$/.test(s) ? JSON.stringify(s) : s);

function template(name, title) {
  const d = new Date();
  if (name === 'notes')
    return `---\ntitle: ${yaml(title)}\ndescription:\ndate: ${today()}\ntags: []\nlang: zh\ndraft: true\n---\n\n正文从这里开始。写完后把 draft 改成 false，线上才会显示。\n`;
  return `---\ntitle: ${yaml(title)}\ntitleZh:\nsummary: One sentence.\nsummaryZh: 一句话简介。\nyear: ${d.getFullYear()}\nperiod: ${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')} — now\nkind: research\nstatus: ongoing\ntags: []\nlinks: []\nfeatured: false\norder: 10\n---\n\n项目的详细介绍（可选）。\n`;
}

/* ---------------- markdown import ---------------- */
// 把外部 .md 文件整理成符合本站 schema 的笔记 / 项目：
// 没有元信息就补上；缺 title / date 等必填项就补齐；tags 写成单个词时改成列表。

function slugFromFilename(filename) {
  const base = path.basename(String(filename)).replace(/\.(md|markdown|mdx)$/i, '');
  return base.toLowerCase().trim().replace(/[^a-z0-9一-龥-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
}

function guessLang(text) {
  const cjk = (text.match(/[一-龥]/g) || []).length;
  const latin = (text.match(/[A-Za-z]+/g) || []).length;
  return cjk > latin * 0.5 ? 'zh' : 'en';
}

function firstParagraph(body) {
  for (const block of body.split(/\n\s*\n/)) {
    const t = block.trim();
    if (t && !/^(#|```|!\[|>|\||-{3,}|\* |- |\d+\. )/.test(t)) return t.replace(/\s+/g, ' ').replace(/[*_`[\]]/g, '').slice(0, 160);
  }
  return '';
}

// 正文里的相对图片路径（./img/a.png）在构建时会被当成需要打包的文件，找不到就会让整站构建失败。
// 这里统一改写成 /images/notes/<文件名>：构建不受影响，把图片放进 public/images/notes/ 即可显示。
function fixRelativeImages(body, missing) {
  return body.replace(/(!\[[^\]]*\]\()(<?)([^)\s>]+)(>?)((?:\s+"[^"]*")?\))/g, (all, pre, _lt, url, _gt, post) => {
    if (/^(https?:|\/|data:|#)/i.test(url)) return all;
    const base = url.split(/[\\/]/).pop().split(/[?#]/)[0];
    if (!base) return all;
    missing.push(base);
    return `${pre}/images/notes/${encodeURI(decodeURIComponentSafe(base))}${post}`;
  });
}
function decodeURIComponentSafe(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

function normaliseMarkdown(name, raw, filename, missing = []) {
  let text = String(raw).replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  let fmLines = [];
  let body = text;
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  if (m) {
    fmLines = m[1].split('\n');
    body = text.slice(m[0].length);
  }
  const has = (k) => fmLines.some((l) => new RegExp(`^${k}:\\s*\\S`).test(l));
  const set = (k, v) => {
    const i = fmLines.findIndex((l) => new RegExp(`^${k}:`).test(l));
    const line = `${k}: ${v}`;
    if (i >= 0) fmLines[i] = line;
    else fmLines.push(line);
  };

  // 标题：优先元信息，其次正文第一个 “# 标题”（同时从正文里去掉，避免重复），最后用文件名
  if (!has('title')) {
    const h1 = /^#\s+(.+?)\s*#*\s*$/m.exec(body);
    let title = '';
    if (h1 && body.slice(0, h1.index).trim() === '') {
      title = h1[1].trim();
      body = body.slice(h1.index + h1[0].length);
    } else {
      title = path.basename(String(filename)).replace(/\.(md|markdown|mdx)$/i, '');
    }
    set('title', yaml(title));
  }
  body = fixRelativeImages(body.replace(/^\n+/, ''), missing);

  // 单个 tags 词（tags: foo 或 tags: foo, bar）改成列表
  const ti = fmLines.findIndex((l) => /^tags:\s*\S/.test(l));
  if (ti >= 0 && !/^tags:\s*\[/.test(fmLines[ti])) {
    const parts = fmLines[ti].replace(/^tags:\s*/, '').split(/[,，]/).map((t) => t.trim()).filter(Boolean);
    fmLines[ti] = `tags: [${parts.map(yaml).join(', ')}]`;
  }

  if (name === 'notes') {
    if (!has('date')) set('date', today());
    if (!has('lang')) set('lang', guessLang(body));
  } else {
    const y = new Date().getFullYear();
    if (!has('summary')) set('summary', yaml(firstParagraph(body) || 'To be written.'));
    if (!has('year')) set('year', String(y));
    if (!has('period')) set('period', yaml(String(y)));
  }

  const fm = fmLines.filter((l, i, a) => !(l.trim() === '' && (i === 0 || i === a.length - 1))).join('\n');
  return `---\n${fm}\n---\n\n${body.trimEnd()}\n`;
}

/* ---------------- uploads ---------------- */
function safeName(name) {
  const ext = (path.extname(name) || '.jpg').toLowerCase();
  if (!MIME[ext] || ext === '.html' || ext === '.js' || ext === '.css' || ext === '.json' || ext === '.svg')
    throw new HttpError(400, '只支持 jpg / png / webp / gif / avif 图片');
  const base = path.basename(name, path.extname(name)).toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'image';
  return `${stamp()}-${base}${ext}`;
}

/* ---------------- static ---------------- */
async function serveFile(res, file) {
  try {
    const data = await fs.readFile(file);
    send(res, 200, data, MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
  } catch {
    send(res, 404, { error: '未找到' });
  }
}

/* ---------------- router ---------------- */
async function handle(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = decodeURIComponent(url.pathname);
  const m = req.method;

  // 只接受本机地址访问（防 DNS 重绑定），并拒绝来自其他网页的写请求
  const host = String(req.headers.host || '');
  if (host !== `${HOST}:${PORT}` && host !== `localhost:${PORT}`) throw new HttpError(403, '只允许通过 localhost 访问');
  if (m !== 'GET') {
    const origin = req.headers.origin;
    if (origin && origin !== `http://${HOST}:${PORT}` && origin !== `http://localhost:${PORT}`)
      throw new HttpError(403, '拒绝跨站请求');
  }

  if (m === 'GET' && (p === '/' || p === '/index.html')) return serveFile(res, path.join(ADMIN, 'index.html'));
  if (m === 'GET' && (p === '/admin.js' || p === '/admin.css')) return serveFile(res, path.join(ADMIN, p.slice(1)));
  if (m === 'GET' && (p.startsWith('/images/') || p === '/favicon.svg')) return serveFile(res, inside(PUBLIC, path.join(PUBLIC, p)));

  if (p === '/api/config' && m === 'GET') return send(res, 200, { siteUrl: SITE_URL });

  if (p === '/api/site') {
    if (m === 'GET') return send(res, 200, JSON.parse(await fs.readFile(SITE_JSON, 'utf8')));
    if (m === 'PUT') {
      const data = await readJson(req);
      validateSite(data);
      await backupSite();
      await writeAtomic(SITE_JSON, JSON.stringify(data, null, 2) + '\n');
      await publishSite();
      return send(res, 200, { ok: true, savedAt: new Date().toISOString() });
    }
  }

  if (p === '/api/upload' && m === 'POST') {
    const { name, data } = await readJson(req);
    if (!name || !data) throw new HttpError(400, '缺少文件');
    const b64 = String(data).replace(/^data:[^;]+;base64,/, '');
    await fs.mkdir(UPLOADS, { recursive: true });
    const file = safeName(String(name));
    await fs.writeFile(path.join(UPLOADS, file), Buffer.from(b64, 'base64'));
    await publishSite();
    return send(res, 200, { src: `/images/uploads/${file}` });
  }

  // 导入外部 Markdown 文件：{ filename, text, overwrite? }
  const im = /^\/api\/import\/([a-z]+)$/.exec(p);
  if (im && m === 'POST') {
    const name = im[1];
    collectionDir(name);
    const { filename, text, overwrite } = await readJson(req);
    if (typeof text !== 'string' || !text.trim()) throw new HttpError(400, '文件是空的');
    if (!/\.(md|markdown|mdx)$/i.test(String(filename || ''))) throw new HttpError(400, '只支持 .md / .markdown / .mdx 文件');
    const slug = slugFromFilename(filename) || `${name === 'notes' ? 'note' : 'project'}-${stamp().toLowerCase()}`;
    const file = `${slug}${/\.mdx$/i.test(filename) ? '.mdx' : '.md'}`;
    const target = fileIn(name, file);
    const exists = await fs.access(target).then(() => true, () => false);
    if (exists && !overwrite) throw new HttpError(409, `已存在同名文件：${file}`);
    const missing = [];
    await writeAtomic(target, normaliseMarkdown(name, text, filename, missing));
    await publishSite();
    return send(res, exists ? 200 : 201, { file, replaced: exists, missingImages: missing });
  }

  const cm = /^\/api\/content\/([a-z]+)(?:\/(.+))?$/.exec(p);
  if (cm) {
    const [, name, file] = cm;
    if (!file) {
      if (m === 'GET') return send(res, 200, await listCollection(name));
      if (m === 'POST') {
        const { slug, title } = await readJson(req);
        const clean = String(slug || '').toLowerCase().trim().replace(/[^a-z0-9一-龥-]+/g, '-').replace(/^-+|-+$/g, '');
        if (!clean) throw new HttpError(400, '请填写网址名（slug）');
        const target = fileIn(name, `${clean}.md`);
        try {
          await fs.access(target);
          throw new HttpError(409, `已存在：${clean}.md`);
        } catch (e) {
          if (e instanceof HttpError) throw e;
        }
        await fs.writeFile(target, template(name, String(title || clean)), 'utf8');
        await publishSite();
        return send(res, 201, { file: `${clean}.md` });
      }
    } else {
      const target = fileIn(name, file);
      if (m === 'GET') return send(res, 200, { file, text: await fs.readFile(target, 'utf8') });
      if (m === 'PUT') {
        const { text } = await readJson(req);
        if (typeof text !== 'string' || !/^---\r?\n[\s\S]*?\r?\n---/.test(text))
          throw new HttpError(400, '文件开头需要 --- 包住的元信息（frontmatter）');
        const fm = frontmatter(text);
        if (!fm.title) throw new HttpError(400, '元信息里缺少 title');
        await writeAtomic(target, text);
        await publishSite();
        return send(res, 200, { ok: true });
      }
      if (m === 'DELETE') {
        const dest = path.join(TRASH, name);
        await fs.mkdir(dest, { recursive: true });
        await fs.rename(target, path.join(dest, `${stamp()}-${file}`));
        await publishSite();
        return send(res, 200, { ok: true });
      }
    }
  }

  throw new HttpError(404, '未找到');
}

const server = http.createServer(async (req, res) => {
  try {
    await handle(req, res);
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (status === 500) console.error(e);
    if (!res.headersSent) send(res, status, { error: e.message || '服务器错误' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`\n  内容后台已启动：http://localhost:${PORT}`);
  console.log(`  网站预览（需另开 npm run dev）：${SITE_URL}\n`);
});
