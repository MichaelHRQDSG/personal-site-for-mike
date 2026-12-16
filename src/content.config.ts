import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// 以下划线开头的文件（例如 _template.md）不会被收录，可放模板或草稿。
const notes = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/notes' }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    lang: z.enum(['zh', 'en']).default('zh'),
    draft: z.boolean().default(false),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    titleZh: z.string().optional(),
    summary: z.string(),
    summaryZh: z.string().optional(),
    // 用于排序与时间轴：开始年份；period 是展示用的完整时间段
    year: z.number(),
    period: z.string(),
    org: z.string().optional(),
    orgZh: z.string().optional(),
    role: z.string().optional(),
    roleZh: z.string().optional(),
    kind: z.enum(['research', 'engineering', 'open-source', 'side']).default('engineering'),
    status: z.enum(['ongoing', 'shipped', 'published', 'archived']).default('shipped'),
    tags: z.array(z.string()).default([]),
    note: z.string().optional(), // 例如 “4 patent filings”
    noteZh: z.string().optional(),
    links: z.array(z.object({ label: z.string(), href: z.string().url() })).default([]),
    featured: z.boolean().default(false),
    order: z.number().default(0),
    draft: z.boolean().default(false),
  }),
});

export const collections = { notes, projects };
