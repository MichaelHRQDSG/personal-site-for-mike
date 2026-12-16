import { getCollection, type CollectionEntry } from 'astro:content';

export const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** 2026.12.16 */
export function fmtDate(d: Date) {
  return `${d.getUTCFullYear()}.${pad(d.getUTCMonth() + 1)}.${pad(d.getUTCDate())}`;
}

/** 中文按字、英文按词估算阅读分钟数 */
export function readingMinutes(body = '') {
  const text = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/<[^>]+>/g, ' ');
  const cjk = (text.match(/[\u3400-\u9fff\uf900-\ufaff]/g) || []).length;
  const words = (text.replace(/[\u3400-\u9fff\uf900-\ufaff]/g, ' ').match(/[A-Za-z0-9’'-]+/g) || []).length;
  return Math.max(1, Math.round(cjk / 450 + words / 230));
}

const visible = <T extends { data: { draft: boolean } }>(e: T) => import.meta.env.DEV || !e.data.draft;

export async function getNotes() {
  const notes = (await getCollection('notes')).filter(visible);
  return notes.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export async function getProjects() {
  const ps = (await getCollection('projects')).filter(visible);
  return ps.sort((a, b) => b.data.year - a.data.year || a.data.order - b.data.order);
}

export type Note = CollectionEntry<'notes'>;
export type Project = CollectionEntry<'projects'>;

/** '2024.07' -> 小数年份 2024.5 */
export function ym(s: string | null) {
  if (!s) {
    const now = new Date();
    return now.getFullYear() + now.getMonth() / 12;
  }
  const [y, m = '1'] = s.split('.');
  return Number(y) + (Number(m) - 1) / 12;
}
