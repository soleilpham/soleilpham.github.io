import type { Route } from "./+types/blog";
import { Link, useSearchParams } from "react-router";
import { FlowerCluster } from "../components/ui";
import { coverFor, sectionColor, SectionPill } from "../components/blog/BlogPostView";
import posts, { formatDate, sections, type BlogPost } from "../blog";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Blog — Soleil Pham" }];
}

export default function Blog() {
  const [params, setParams] = useSearchParams();
  const section = params.get("section");
  const tag = params.get("tag");

  const usedSections = sections.filter((s) => posts.some((p) => p.section === s.id));
  const visible = posts.filter((p) => (!section || p.section === section) && (!tag || p.tags.includes(tag)));
  const current = sections.find((s) => s.id === section);
  const filtered = !!(section || tag);
  const [featured, ...rest] = visible;
  const allTags = [...new Set(posts.flatMap((p) => p.tags))].sort();

  const set = (k: "section" | "tag", v: string | null) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    setParams(next, { preventScrollReset: true });
  };

  return (
    <div className="pb-10">
      {/* Hero */}
      <header className="relative mx-auto max-w-4xl pt-6 pb-10 text-center">
        <div className="flex justify-center"><FlowerCluster /></div>
        <h1 className="mt-4 text-5xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-slate-900 leading-[1.02]">
          {current ? current.label : tag ? <>#{tag}</> : <>Notes &amp; <span className="text-brand-purple">stories</span></>}
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-slate-500 leading-relaxed">
          {current?.description ?? (tag ? `Posts tagged #${tag}` : "Research, projects, and life, in words, photos, and videos.")}
        </p>
      </header>

      {posts.length === 0 ? (
        <p className="text-center text-slate-500">No posts yet. Check back soon!</p>
      ) : (
        <>
          {/* Section tabs */}
          <nav aria-label="Sections" className="mb-10 flex flex-wrap justify-center gap-2">
            <Tab active={!section} onClick={() => set("section", null)}>All</Tab>
            {usedSections.map((s) => (
              <Tab key={s.id} active={section === s.id} onClick={() => set("section", s.id)}>{s.label}</Tab>
            ))}
            {tag && (
              <button type="button" onClick={() => set("tag", null)}
                      className="rounded-full border border-dashed border-brand-purple px-4 py-1.5 text-sm text-brand-purple hover:bg-brand-purple/5">
                #{tag} ✕
              </button>
            )}
          </nav>

          {visible.length === 0 ? (
            <p className="text-center text-slate-500">No posts here yet.</p>
          ) : (
            <>
              {featured && !filtered && <Featured post={featured} />}
              <div className={`grid gap-x-8 gap-y-12 sm:grid-cols-2 xl:grid-cols-3 ${!filtered ? "mt-16" : ""}`}>
                {(filtered ? visible : rest).map((p, i) => <PostCard key={p.slug} post={p} index={i} />)}
              </div>
            </>
          )}

          {allTags.length > 0 && (
            <section aria-label="Browse by tag" className="mx-auto mt-20 max-w-3xl text-center">
              <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Browse by tag</h2>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {allTags.map((t) => (
                  <button key={t} type="button" onClick={() => { set("tag", t); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                          className={`rounded-full px-3 py-1 text-sm transition-colors ${tag === t ? "bg-brand-purple text-white" : "bg-white border border-brand-lavender/70 text-slate-600 hover:border-brand-purple hover:text-brand-purple"}`}>
                    #{t}
                  </button>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function Tab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick}
            className={`inline-flex items-center rounded-full px-4 py-1.5 text-sm font-semibold transition-all ${
              active ? "bg-slate-900 text-white shadow-md" : "bg-white text-slate-600 border border-brand-lavender/70 hover:border-slate-400"}`}>
      {children}
    </button>
  );
}

function Cover({ post, className }: { post: BlogPost; className: string }) {
  const c = coverFor(post);
  return c ? (
    <img src={c.src} alt={c.alt} loading="lazy" className={`${className} object-cover bg-slate-100 transition-transform duration-700 group-hover:scale-[1.04]`} />
  ) : (
    <div aria-hidden="true" className={`${className} grid place-items-center`}
         style={{ background: `linear-gradient(135deg, ${sectionColor(post.section)}33, #FFFFFB 70%)` }}>
      <FlowerCluster />
    </div>
  );
}

function SampleBadge() {
  return <span className="mr-2 align-middle text-[0.65rem] font-bold uppercase tracking-wider rounded bg-amber-100 text-amber-800 px-1.5 py-0.5">Sample</span>;
}

function Featured({ post }: { post: BlogPost }) {
  return (
    <Link to={`/blog/${post.slug}`} className="group grid items-center gap-8 lg:grid-cols-[1.4fr_1fr] animate-fade-up">
      <div className="overflow-hidden rounded-3xl shadow-[0_30px_80px_-40px_rgba(91,95,151,0.55)]">
        <Cover post={post} className="aspect-[16/10] w-full" />
      </div>
      <div>
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-brand-amber/30 px-2.5 py-0.5 text-[0.7rem] font-bold uppercase tracking-wider text-slate-800">Latest</span>
          <SectionPill id={post.section} link={false} />
        </div>
        <h2 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 leading-tight group-hover:text-brand-purple transition-colors text-balance">
          {post.sample && <SampleBadge />}{post.title}
        </h2>
        {post.summary && <p className="mt-4 text-lg text-slate-500 leading-relaxed">{post.summary}</p>}
        <p className="mt-5 text-sm text-slate-400">{formatDate(post.date)}</p>
        <span className="mt-6 inline-flex items-center gap-2 font-semibold text-brand-purple">
          Read the post <span className="transition-transform group-hover:translate-x-1">→</span>
        </span>
      </div>
    </Link>
  );
}

function PostCard({ post, index }: { post: BlogPost; index: number }) {
  return (
    <Link to={`/blog/${post.slug}`} className="group block animate-fade-up" style={{ animationDelay: `${index * 50}ms` }}>
      <div className="overflow-hidden rounded-2xl">
        <Cover post={post} className="aspect-[4/3] w-full" />
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <SectionPill id={post.section} link={false} />
        <span className="text-xs text-slate-400">{formatDate(post.date)}</span>
      </div>
      <h3 className="mt-2 text-xl font-bold text-slate-900 leading-snug group-hover:text-brand-purple transition-colors text-balance">
        {post.sample && <SampleBadge />}{post.title}
      </h3>
      {post.summary && <p className="mt-2 text-slate-500 leading-relaxed line-clamp-2">{post.summary}</p>}
    </Link>
  );
}
