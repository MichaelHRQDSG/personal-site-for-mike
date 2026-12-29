/**
 * 网站上的个人信息存放在 site.json 中。
 * 可以直接编辑该文件，也可以运行 `npm run admin`，在后台里修改。
 * 这个文件只负责给 JSON 加上类型，并过滤掉空的条目。
 */
import data from './site.json';

export type L = { en: string; zh?: string };
export type Photo = { src: string; full?: string; alt?: string; w: number; h: number; caption?: L };
export type Link = { label: string; href: string };
export type Publication = { title: L; venue: L; year: number; note?: L; href?: string; links?: Link[] };

type Site = {
  profile: {
    name: { en: string; zh: string };
    greeting?: L;
    role?: L;
    portrait?: Photo;
    now?: L;
    email: string;
    github: string;
    bio: L;
    more: L[];
  };
  publications: Publication[];
  research: { intro: L; experience: { period: string; title: L; org: L; detail: L }[] };
  openSource: Link[];
  life: { intro: L; photos: Photo[] };
};

const site = data as Site;
const has = (l?: L) => !!l && !!l.en?.trim();
const okPhoto = (p: Photo) => !!p.src && p.w > 0 && p.h > 0;

export const profile = {
  ...site.profile,
  greeting: has(site.profile.greeting) ? site.profile.greeting : undefined,
  role: has(site.profile.role) ? site.profile.role : undefined,
  portrait: site.profile.portrait && okPhoto(site.profile.portrait) ? site.profile.portrait : undefined,
  now: has(site.profile.now) ? site.profile.now : undefined,
  more: site.profile.more.filter(has),
};
export const publications = site.publications
  .filter((p) => has(p.title))
  .map((p) => ({ ...p, note: has(p.note) ? p.note : undefined, links: (p.links ?? []).filter((l) => l.href) }));
export const research = { ...site.research, experience: site.research.experience.filter((e) => has(e.title)) };
export const openSource = site.openSource.filter((o) => o.href && o.label);
export const life = { ...site.life, photos: site.life.photos.filter(okPhoto) };
