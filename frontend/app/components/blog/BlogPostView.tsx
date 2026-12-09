import { Link } from "react-router";
import { publicUrl } from "../../utils";
import { formatDate, readingMinutes, sectionLabel, type BlogBlock, type BlogPost } from "../../blog";
import { Markup } from "../../blog/markup";
import { RefsContext, RichText, safeHref } from "../../blog/rich";
import { parseYouTube, youTubeEmbed, youTubeThumb } from "../../blog/youtube";

/** Resolves a stored media src to a URL (overridden by the blog maker for not-yet-uploaded files). */
export type Resolve = (src: string) => string;
export const defaultResolve: Resolve = (src) => (/^https?:\/\//i.test(src) ? src : publicUrl(src));

/** Cover for list cards: explicit cover → first photo → first YouTube thumbnail. */
export function coverFor(post: BlogPost, resolve: Resolve = defaultResolve): { src: string; alt: string } | null {
  if (post.cover) return { src: resolve(post.cover), alt: post.coverAlt ?? "" };
  for (const b of post.blocks) {
    if (b.type === "image" && b.images[0]) return { src: resolve(b.images[0].src), alt: b.images[0].alt };
    if (b.type === "youtube") { const y = parseYouTube(b.url); if (y) return { src: youTubeThumb(y.id), alt: "" }; }
  }
  return null;
}

/** All sections share the brand purple (coral stays an accent color). */
export function sectionColor(_id: string) {
  return "#5B5F97";
}

export function SectionPill({ id, link = true }: { id: string; link?: boolean }) {
  const inner = (
    <span className="inline-flex items-center text-xs font-bold uppercase tracking-[0.16em]" style={{ color: sectionColor(id) }}>
      {sectionLabel(id)}
    </span>
  );
  return link ? <Link to={`/blog?section=${encodeURIComponent(id)}`} className="hover:opacity-75">{inner}</Link> : inner;
}

export function TagLink({ tag, link = true }: { tag: string; link?: boolean }) {
  const cls = "inline-block text-sm px-3 py-1 rounded-full border border-brand-lavender/70 text-slate-600 bg-white";
  return link ? <Link to={`/blog?tag=${encodeURIComponent(tag)}`} className={`${cls} hover:border-brand-purple hover:text-brand-purple`}>#{tag}</Link>
              : <span className={cls}>#{tag}</span>;
}

/** Full post: editorial header, wide cover, centered reading column; photos/videos break out wider. */
export function BlogPostView({ post, resolve = defaultResolve, links = true }: { post: BlogPost; resolve?: Resolve; links?: boolean }) {
  const refs = post.references ?? [];
  return (
    <RefsContext.Provider value={refs}>
      <article>
        {post.sample && (
          <p className="mx-auto mb-6 max-w-2xl rounded-lg bg-amber-50 border border-amber-200 px-4 py-2 text-sm text-amber-800">
            Sample post: only shown on your local preview, never on the live site.
          </p>
        )}
        <header className="mx-auto max-w-3xl text-center">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            {post.section && <SectionPill id={post.section} link={links} />}
            {post.date && <span className="text-sm text-slate-500">{formatDate(post.date)}</span>}
            <span className="text-sm text-slate-500">{readingMinutes(post)} min read</span>
          </div>
          <h1 className="mt-4 text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-[1.08] text-balance">
            {post.title || "Untitled post"}
          </h1>
          {post.summary && <p className="mx-auto mt-5 max-w-2xl text-xl text-slate-500 leading-relaxed text-pretty">{post.summary}</p>}
          {post.tags.length > 0 && (
            <div className="mt-6 flex flex-wrap justify-center gap-2">{post.tags.map((t) => <TagLink key={t} tag={t} link={links} />)}</div>
          )}
        </header>

        {post.cover && (
          <img src={resolve(post.cover)} alt={post.coverAlt ?? ""}
               className="mx-auto mt-10 w-full max-w-5xl rounded-3xl object-cover max-h-[36rem] shadow-[0_20px_60px_-30px_rgba(91,95,151,0.5)]" />
        )}

        <div className="mt-10">
          {post.blocks.map((b, i) => <Block key={b._k ?? i} block={b} resolve={resolve} />)}
        </div>

        {refs.length > 0 && (
          <section aria-labelledby="refs-h" className="mx-auto mt-14 max-w-2xl border-t border-brand-lavender/50 pt-8">
            <h2 id="refs-h" className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">References</h2>
            <ol className="mt-4 space-y-2.5 text-[0.95rem] text-slate-600 leading-relaxed">
              {refs.map((r, i) => {
                const href = safeHref(r.url);
                return (
                  <li key={r.id} id={`ref-${r.id}`} className="flex gap-3 scroll-mt-24 target:bg-amber-50 rounded">
                    <span className="shrink-0 font-semibold text-brand-purple tabular-nums">[{i + 1}]</span>
                    <span>
                      {r.text || <em className="text-slate-400">Empty reference</em>}
                      {href && <> <a href={href} target="_blank" rel="noopener noreferrer" className="break-all text-brand-purple underline decoration-brand-lavender underline-offset-2 hover:text-brand-coral">{href.replace(/^https?:\/\//, "")}</a></>}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        )}
      </article>
    </RefsContext.Provider>
  );
}

const captionCls = "mt-3 text-sm text-slate-500 text-center";

function Block({ block: b, resolve }: { block: BlogBlock; resolve: Resolve }) {
  switch (b.type) {
    case "text":
      return (
        <div className="rich mx-auto max-w-2xl my-6">
          {b.doc ? <RichText doc={b.doc} /> : b.text ? <Markup text={b.text} /> : null}
        </div>
      );
    case "quote":
      return (
        <blockquote className="mx-auto my-12 max-w-3xl text-center">
          <span aria-hidden="true" className="block text-6xl leading-none text-brand-amber">“</span>
          <p className="-mt-2 text-2xl sm:text-3xl font-semibold text-slate-800 leading-snug whitespace-pre-line text-balance">{b.text}</p>
          {b.cite && <footer className="mt-4 text-sm font-semibold uppercase tracking-[0.14em] text-brand-purple">{b.cite}</footer>}
        </blockquote>
      );
    case "image": {
      if (b.images.length === 0) return null;
      const one = b.images.length === 1;
      return (
        <figure className={`mx-auto my-10 ${one ? "max-w-3xl" : "max-w-4xl"}`}>
          <div className={one ? "" : "grid grid-cols-2 gap-3"}>
            {b.images.map((im, i) => {
              // Odd-sized galleries: the first photo spans both columns.
              const wide = !one && b.images.length % 2 === 1 && i === 0;
              return (
                <a key={i} href={resolve(im.src)} target="_blank" rel="noopener noreferrer" className={`group block overflow-hidden rounded-2xl ${wide ? "col-span-2" : ""}`}>
                  <img src={resolve(im.src)} alt={im.alt} loading="lazy"
                       className={`w-full bg-slate-100 transition-transform duration-500 group-hover:scale-[1.02] ${one ? "" : wide ? "aspect-[2/1] object-cover" : "aspect-[4/3] object-cover"}`} />
                </a>
              );
            })}
          </div>
          {b.caption && <figcaption className={captionCls}>{b.caption}</figcaption>}
        </figure>
      );
    }
    case "youtube": {
      const y = parseYouTube(b.url);
      if (!y) return <p className="mx-auto my-6 max-w-2xl text-sm text-brand-coral">This YouTube link couldn't be read.</p>;
      return (
        <figure className={`mx-auto my-10 ${y.short ? "max-w-sm" : "max-w-4xl"}`}>
          <div className={`overflow-hidden rounded-2xl bg-black shadow-[0_20px_60px_-30px_rgba(0,0,0,0.5)] ${y.short ? "aspect-[9/16]" : "aspect-video"}`}>
            <iframe
              src={youTubeEmbed(y.id, y.start)}
              title={b.caption || "YouTube video"}
              loading="lazy"
              className="h-full w-full"
              allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
          {b.caption && <figcaption className={captionCls}>{b.caption}</figcaption>}
        </figure>
      );
    }
  }
}
