import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getNotes } from '../lib/utils';
import { profile } from '../data/profile';

export async function GET(context: APIContext) {
  const notes = (await getNotes()).filter((n) => !n.data.draft);
  return rss({
    title: `${profile.name.en} — Working Notes`,
    description: profile.abstract.en,
    site: context.site!,
    items: notes.map((n) => ({
      title: n.data.title,
      description: n.data.description,
      pubDate: n.data.date,
      link: `/notes/${n.id}/`,
      categories: n.data.tags,
    })),
  });
}
