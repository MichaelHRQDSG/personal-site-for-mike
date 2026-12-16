// 用法：npm run new:note -- "my-slug" ["标题"]
//      npm run new:project -- "my-project" ["Project title"]
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [kind, slugArg, titleArg] = process.argv.slice(2);
if (!['note', 'project'].includes(kind) || !slugArg) {
  console.error('Usage: npm run new:note -- <slug> [title]  |  npm run new:project -- <slug> [title]');
  process.exit(1);
}
const slug = slugArg.toLowerCase().trim().replace(/[^a-z0-9\u4e00-\u9fa5-]+/g, '-').replace(/^-+|-+$/g, '');
const today = new Date();
const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
const title = titleArg ?? slug.replace(/-/g, ' ');

const dir = kind === 'note' ? 'src/content/notes' : 'src/content/projects';
const file = join(dir, `${slug}.md`);
if (existsSync(file)) {
  console.error(`Already exists: ${file}`);
  process.exit(1);
}

const body =
  kind === 'note'
    ? `---
title: ${title}
description:
date: ${date}
tags: []
lang: zh
draft: true
---

正文从这里开始。写完后把 draft 改成 false 才会在线上显示。
`
    : `---
title: ${title}
summary: One sentence.
summaryZh: 一句话简介。
year: ${today.getFullYear()}
period: ${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, '0')} — now
kind: research
status: ongoing
tags: []
links: []
featured: false
order: 10
---
`;
writeFileSync(file, body, 'utf8');
console.log(`Created ${file}`);
