import type { BlogPost, BlogSection, RichNode } from "./types";
import rawSections from "./sections.json";

export type { BlogPost, BlogBlock, BlogImage, BlogSection, BlogReference, RichNode } from "./types";

// Every post published from /blog-maker is a JSON file in ./posts.
const published = import.meta.glob<BlogPost>("./posts/*.json", { eager: true, import: "default" });


export const sections = rawSections as BlogSection[];

const posts: BlogPost[] = Object.values(published).sort(
  (a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title),
);

/** Plain words in a post (text, quotes, captions), for word counts and reading time. */
export function wordCount(post: BlogPost): number {
  const words: string[] = [];
  const walk = (n?: RichNode) => { if (!n) return; if (n.text) words.push(n.text); n.content?.forEach(walk); };
  for (const b of post.blocks) {
    if (b.type === "text") { walk(b.doc); if (b.text) words.push(b.text); }
    else if (b.type === "quote") words.push(b.text);
    else if (b.type !== "youtube" && b.caption) words.push(b.caption);
  }
  return words.join(" ").split(/\s+/).filter((w) => /\w/.test(w)).length;
}
export const readingMinutes = (post: BlogPost) => Math.max(1, Math.round(wordCount(post) / 225));

export function sectionLabel(id: string) {
  return sections.find((s) => s.id === id)?.label ?? id;
}

/** "2026-12-09" → "December 9, 2026" (parsed as a local date, no timezone shift). */
export function formatDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

export default posts;
