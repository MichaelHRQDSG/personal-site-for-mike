# Renqiang He · 和任强

个人网站：一栏、一种字体、少量照片。基于 [Astro](https://astro.build) 的纯静态站点，部署到 GitHub Pages。

## 本地运行

需要 Node.js 18.20+ / 20.3+ / 22+。

```powershell
npm install
npm run dev        # http://localhost:4321
npm run build      # 输出到 dist/
npm run preview    # 预览构建结果
```

## 内容后台

```powershell
npm run dev      # 终端 1：网站，http://localhost:4321
npm run admin    # 终端 2：后台，http://localhost:4322
```

在后台里可以：

- **网站信息**（个人简介——含问候语、首页照片、近况；论文、研究页、开源、生活页）：表单编辑，保存后写入 `src/data/site.json`；中英文并排填写，列表项可增删、上下移动；照片可直接上传。
- **笔记 / 项目**：新建、编辑 Markdown 原文、插入图片、删除；对应 `src/content/notes/` 和 `src/content/projects/`。
- **上传 .md**：点“上传 .md”或把文件拖到列表上，可一次选多个，也可以连同文中引用的图片一起选。
  - 没有元信息（frontmatter）的会自动补上：标题取第一行 `# 标题`（没有就用文件名），日期取当天，语言按正文判断；`tags: a, b` 会改成列表。
  - 一起选中的图片会上传，并替换正文里对应的相对路径；没一起上传的相对图片会改指 `/images/notes/文件名`，把图片放进 `public/images/notes/` 即可显示（否则相对路径会让整站构建失败）。
  - 网址名取自文件名；同名文件会先询问是否覆盖。

保存即写入本地文件；开着 `npm run dev` 时刷新网站就能看到。线上更新需要提交并推送（GitHub Actions 会重新构建）。

- 上传的图片存到 `public/images/uploads/`。
- 每次保存 `site.json` 前，旧版本备份到 `.backup/`（保留最近 30 份）；删除的笔记 / 项目移到 `.trash/`。两者都不进 git。
- 后台只监听本机 `127.0.0.1`，没有登录，不会随网站部署；不要把它暴露到公网。

## 内容放在哪里

| 想改什么 | 文件 |
| --- | --- |
| 问候语、身份、首页照片、近况、简介（含 “More” 展开部分）、邮箱 | `src/data/site.json` 里的 `profile` |
| 研究页（简介、论文、经历、开源） | `src/data/site.json` 里的 `publications`、`research`、`openSource` |
| 生活页照片与说明 | `src/data/site.json` 里的 `life`；给笔记加 `life` 标签会同时出现在生活页 |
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
- 脚注：`[^1]`，排在文末
- 代码块：亮/暗两套高亮

### 加一个项目

```powershell
npm run new:project -- "my-project" "Project title"
```

`featured: true` 的项目出现在首页的 Projects 列表，全部项目都在 `/projects/`。`links` 可放代码、论文、Demo 链接。

## 其他

- 右上角是页面入口：首页、笔记、项目、研究、生活，以及中英文切换；首页简介点 “More” 展开。亮/暗色跟随系统设置。
- 首页照片在后台“个人简介 → 首页照片”里上传更换；也可以手动改 `site.json` 的 `profile.portrait`（`src` 显示图、`full` 点开后的大图、`w`/`h` 像素尺寸，建议 4:5 竖图）。
- 问候语里用 `*星号*` 包住的字会显示成强调色斜体，例如 `Hi, I'm *Renqiang*.`；“近况”留空就不显示。
- 中英文成对写在 `site.json` 与项目的 `titleZh` / `summaryZh` 里；笔记按 `lang` 字段只写一种语言。

## 部署到 GitHub Pages

1. 新建仓库并推送本目录（或替换原 `MichaelHRQDSG.github.io` 仓库的内容）。
2. 仓库 **Settings → Pages → Source** 选择 **GitHub Actions**。
3. 之后每次推送到 `main`，`.github/workflows/deploy.yml` 会自动构建发布。

如果部署到项目仓库（地址形如 `https://<用户名>.github.io/<仓库名>/`），在 `astro.config.mjs` 里加上 `base: '/<仓库名>'`。
