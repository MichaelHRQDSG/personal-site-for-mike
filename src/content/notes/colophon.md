---
title: 写在前面：这本笔记如何排版
description: 关于这个站点的结构、写作方式，以及一份可以照抄的 Markdown 示例。
date: 2026-12-16
tags: [meta, writing]
lang: zh
---

这里会放一些研究笔记、读论文的摘录、工程上的踩坑记录，偶尔也有山里的见闻。整个站点按一份“工作论文”的样子排版：左栏是索引，中间是正文，右侧页边留给注释。[^margin]

[^margin]: 在宽屏上，Markdown 的脚注会自动移到页边，和引用它的那一行对齐；在手机上则回到文末。写作时只需要用普通的 `[^1]` 语法。

## 写一篇新笔记

在 `src/content/notes/` 下新建一个 `.md` 或 `.mdx` 文件即可，文件名就是网址。也可以运行：

```bash
npm run new:note -- "my-first-note"
```

文件开头的元信息（frontmatter）包括标题、日期、标签和语言：

```yaml
---
title: 一个标题
description: 一句话摘要，会出现在列表和分享卡片里
date: 2026-12-16
tags: [speech, reading]
lang: zh   # 或 en
draft: false
---
```

## 公式

行内公式用单个美元符号，例如检测器的输出 $p(\text{synthetic}\mid x)$；独立公式用两个：

$$
\mathcal{L}_{\text{DPO}} = -\,\mathbb{E}_{(x, y_w, y_l)}\left[\log \sigma\!\left(\beta \log \frac{\pi_\theta(y_w\mid x)}{\pi_{\text{ref}}(y_w\mid x)} - \beta \log \frac{\pi_\theta(y_l\mid x)}{\pi_{\text{ref}}(y_l\mid x)}\right)\right]
$$

这是 DPO 的目标函数。[^dpo] 公式由 KaTeX 在构建时渲染，页面上不需要额外的脚本。

[^dpo]: Rafailov et al., *Direct Preference Optimization: Your Language Model is Secretly a Reward Model*, NeurIPS 2023.

## 代码

代码块会按亮色/暗色主题分别高亮：

```python
import torch

def log_ratio(policy_logp: torch.Tensor, ref_logp: torch.Tensor) -> torch.Tensor:
    """Per-sequence log-probability ratio used by DPO."""
    return policy_logp.sum(-1) - ref_logp.sum(-1)
```

## 引文与表格

> 引用会以较轻的灰色、带一条细竖线的样子出现。

| 模块 | 作用 | 备注 |
| --- | --- | --- |
| 理解 | 意图识别 | RLHF / DPO |
| 检索 | 私域知识 | RAG |
| 推理 | 拆解与规划 | ReAct |

## 图片

把图片放进 `public/images/notes/`，然后这样引用：

```md
![图注文字](/images/notes/example.jpg)
```

## 快捷键

按 <kbd>Ctrl</kbd> + <kbd>K</kbd>（Mac 上是 <kbd>⌘</kbd> + <kbd>K</kbd>）可以随时搜索整个站点；<kbd>T</kbd> 切换亮暗，<kbd>L</kbd> 切换中英文，<kbd>G</kbd> 显示排版网格。
