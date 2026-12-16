# Working Notes — Renqiang He

个人网站，按一份“工作论文”的样子排版：左栏是索引与元信息，中间是正文，右侧页边放注释。基于 [Astro](https://astro.build) 的纯静态站点，部署到 GitHub Pages。

## 本地运行

需要 Node.js 18.20+ / 20.3+ / 22+。

```powershell
npm install
npm run dev        # http://localhost:4321
npm run build      # 输出到 dist/
npm run preview    # 预览构建结果
```

## 内容放在哪里

| 想改什么 | 文件 |
| --- | --- |
| 姓名、摘要、邮箱、论文、履历、荣誉、生活照片 | `src/data/profile.ts` |
| 博客 / 笔记 | `src/content/notes/*.md`（或 `.mdx`） |
| 项目 | `src/content/projects/*.md` |
| 图片 | `public/images/`（引用时写 `/images/...`） |
| 样式 | `src/styles/global.css` |

文件名以下划线开头（如 `_template.md`）的不会被收录，可以当模板或草稿。

### 写一篇笔记

```powershell
npm run new:note -- "my-first-note" "标题"
```

会在 `src/content/notes/` 生成 `my-first-note.md`，网址是 `/notes/my-first-note/`。新文件默认 `draft: true`：本地 `npm run dev` 能看到，线上构建会隐藏，写完改成 `false`。

支持的写法（示例见 `src/content/notes/colophon.md`）：

- 公式：`$...$` 与 `$$...$$`（KaTeX，构建时渲染）
- 脚注：`[^1]`，宽屏下自动排到页边，与引用行对齐
- 代码块：亮/暗两套高亮，悬停可复制
- 每篇笔记末尾自动生成 “Cite this note” BibTeX

### 加一个项目

```powershell
npm run new:project -- "my-project" "Project title"
```

`featured: true` 的项目出现在首页 “§ 01 Selected work”，其余进入 “§ 04 Projects” 与 `/projects/` 目录。`links` 可放代码、论文、Demo 链接。

## 交互

- `Ctrl K` / `⌘ K` 或 `/`：全站搜索（页面、笔记、项目、操作）
- `T`：亮 / 暗；`L`：中 / 英；`G`：显示排版网格
- 首页 Fig. 1：可探测的点阵语谱图，可在 “真实 / 合成” 间切换（程序生成的示意，非实测数据）
- § 05 履历：悬停时间轴上的色块与下方条目联动

中英文：页面文字都在 `profile.ts` 与各 Markdown 的 `titleZh` / `summaryZh` 字段里成对出现；笔记本身按 `lang` 字段只写一种语言。

## 部署到 GitHub Pages

1. 新建仓库并推送本目录（或替换原 `MichaelHRQDSG.github.io` 仓库的内容）。
2. 仓库 **Settings → Pages → Source** 选择 **GitHub Actions**。
3. 之后每次推送到 `main`，`.github/workflows/deploy.yml` 会自动构建发布。

如果部署到项目仓库（地址形如 `https://<用户名>.github.io/<仓库名>/`），在 `astro.config.mjs` 里加上 `base: '/<仓库名>'`。
