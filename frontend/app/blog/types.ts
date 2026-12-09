/**
 * Blog data model. Posts live in app/blog/posts/<slug>.json and are written by /blog-maker.
 *
 * Media `src` values are either a path inside /public (e.g. "blog/my-post/photo.jpg")
 * or a full https:// URL.
 */
export type BlogImage = { src: string; alt: string };

/** Rich text as saved by the editor (ProseMirror/TipTap JSON). Rendered by blog/rich.tsx. */
export type RichNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichNode[];
  text?: string;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
};

export type BlogBlock = (
  | { type: "text"; doc?: RichNode; /** older markdown text */ text?: string }
  | { type: "image"; images: BlogImage[]; caption?: string }        // 1 photo, or a gallery
  | { type: "youtube"; url: string; caption?: string }
  | { type: "quote"; text: string; cite?: string }
) & { /** editor-only key, removed before publishing */ _k?: string };

export type BlogReference = { id: string; text: string; url?: string };

export type BlogPost = {
  slug: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  /** id of an entry in sections.json */
  section: string;
  tags: string[];
  summary: string;
  cover?: string;
  coverAlt?: string;
  blocks: BlogBlock[];
  /** Numbered in this order; cited in text as [1], [2], … */
  references?: BlogReference[];
  /** Example posts that only exist on the local preview */
  sample?: boolean;
};

export type BlogSection = { id: string; label: string; description?: string };
