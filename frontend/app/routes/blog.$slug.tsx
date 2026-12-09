import type { Route } from "./+types/blog.$slug";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useParams } from "react-router";
import { BlogPostView, coverFor, SectionPill } from "../components/blog/BlogPostView";
import posts from "../blog";

export function meta({ params }: Route.MetaArgs) {
  const post = posts.find((p) => p.slug === params.slug);
  return post
    ? [{ title: `${post.title} — Soleil Pham` }, { name: "description", content: post.summary }]
    : [{ title: "Post not found — Soleil Pham" }];
}

export default function BlogPostPage() {
  const { slug } = useParams();
  const i = posts.findIndex((p) => p.slug === slug);
  const post = posts[i];

  if (!post) {
    return (
      <div className="py-20 text-center">
        <p className="text-slate-500 mb-4">Post not found.</p>
        <Link to="/blog" className="font-semibold text-brand-purple">← All posts</Link>
      </div>
    );
  }

  const newer = posts[i - 1];
  const older = posts[i + 1];

  return (
    <div className="pb-10">
      <ReadingProgress />
      <div className="mx-auto max-w-5xl mb-8">
        <Link to="/blog" className="text-sm font-semibold text-slate-500 hover:text-brand-purple">← All posts</Link>
      </div>
      <BlogPostView post={post} />
      {(newer || older) && (
        <nav aria-label="More posts" className="mx-auto mt-20 grid max-w-5xl gap-8 border-t border-brand-lavender/50 pt-10 sm:grid-cols-2">
          {[older && { p: older, label: "Older" }, newer && { p: newer, label: "Newer" }].filter(Boolean).map((x) => {
            const { p, label } = x as { p: typeof post; label: string };
            const c = coverFor(p);
            return (
              <Link key={p.slug} to={`/blog/${p.slug}`} className="group flex items-center gap-4">
                {c && <img src={c.src} alt="" className="h-20 w-28 shrink-0 rounded-xl object-cover" />}
                <span>
                  <span className="block text-xs font-bold uppercase tracking-[0.14em] text-slate-400">{label}</span>
                  <span className="mt-1 block font-bold text-slate-800 leading-snug group-hover:text-brand-purple">{p.title}</span>
                  <span className="mt-1 block"><SectionPill id={p.section} link={false} /></span>
                </span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}

/** Thin bar pinned under the header showing how far through the post you are. */
function ReadingProgress() {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const on = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      setPct(max > 0 ? Math.min(100, (scrollY / max) * 100) : 0);
    };
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  // Rendered into <body>: the animated page wrapper would otherwise stop `position: fixed` from pinning it.
  return createPortal(
    <div aria-hidden="true" className="fixed left-0 top-14 z-[60] h-[3px] bg-brand-purple transition-[width] duration-150" style={{ width: `${pct}%` }} />,
    document.body,
  );
}
