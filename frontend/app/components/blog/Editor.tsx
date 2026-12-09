import { useEffect, useRef, useState } from "react";
import type { BlogBlock, BlogImage, BlogPost, BlogReference, BlogSection, RichNode } from "../../blog";
import type { Draft } from "../../blog/drafts";
import { preparePhoto, slugify } from "../../blog/media";
import { parseYouTube, youTubeThumb } from "../../blog/youtube";
import { RefsContext } from "../../blog/rich";
import { RichTextEditor } from "./RichTextEditor";
import type { Resolve } from "./BlogPostView";

const field = "w-full rounded-lg border border-brand-lavender/70 bg-white px-3 py-2 text-slate-800 placeholder:text-slate-400 focus:border-brand-purple focus:outline-none focus:ring-2 focus:ring-brand-purple/15";
const label = "block text-xs font-bold uppercase tracking-[0.12em] text-slate-500 mb-1.5";
const hint = "mt-1 text-xs text-slate-500";
const smallBtn = "rounded-lg border border-brand-lavender/70 bg-white px-2.5 py-1 text-sm text-slate-700 hover:border-brand-purple hover:text-brand-purple disabled:opacity-40 disabled:pointer-events-none";

export const newKey = () => Math.random().toString(36).slice(2, 9);

type Props = {
  draft: Draft;
  update: (fn: (d: Draft) => Draft) => void;
  sections: BlogSection[];
  onManageSections: () => void;
  knownTags: string[];
  resolve: Resolve;
  onError: (msg: string) => void;
  /** Re-creates the text editors from the draft (after changes they can't see, e.g. removing a reference). */
  remount: () => void;
};

/** Removes citations to `id` from a rich-text document. */
function dropCitation(n: RichNode, id: string): RichNode {
  if (!n.content) return n;
  return { ...n, content: n.content.filter((c) => !(c.type === "citation" && c.attrs?.ref === id)).map((c) => dropCitation(c, id)) };
}

export function Editor({ draft, update, sections, onManageSections, knownTags, resolve, onError, remount }: Props) {
  const p = draft.post;
  const refs = p.references ?? [];
  const setPost = (patch: Partial<BlogPost>) => update((d) => ({ ...d, post: { ...d.post, ...patch } }));
  const setBlocks = (fn: (b: BlogBlock[]) => BlogBlock[]) => update((d) => ({ ...d, post: { ...d.post, blocks: fn(d.post.blocks) } }));
  const setBlock = (k: string, fn: (b: BlogBlock) => BlogBlock) => setBlocks((bs) => bs.map((x) => (x._k === k ? fn(x) : x)));
  const setRefs = (fn: (r: BlogReference[]) => BlogReference[]) => update((d) => ({ ...d, post: { ...d.post, references: fn(d.post.references ?? []) } }));
  const addRef = () => { const id = newKey(); setRefs((r) => [...r, { id, text: "" }]); return id; };

  const insertAt = (i: number, b: BlogBlock) => setBlocks((bs) => [...bs.slice(0, i), b, ...bs.slice(i)]);

  /** Images pasted/dropped into a text block land in a new Images block right after it. */
  async function imagesAfter(k: string, files: File[]) {
    const images: BlogImage[] = [];
    for (const f of files) { const src = await addPhoto(f); if (src) images.push({ src, alt: "" }); }
    if (!images.length) return;
    setBlocks((bs) => { const i = bs.findIndex((x) => x._k === k); const nb: BlogBlock = { _k: newKey(), type: "image", images }; return [...bs.slice(0, i + 1), nb, ...bs.slice(i + 1)]; });
  }

  function removeRef(id: string) {
    update((d) => ({
      ...d,
      post: {
        ...d.post,
        references: (d.post.references ?? []).filter((r) => r.id !== id),
        blocks: d.post.blocks.map((b) => (b.type === "text" && b.doc ? { ...b, doc: dropCitation(b.doc, id) } : b)),
      },
    }));
    remount();
  }

  /** Stores a chosen photo in the draft and returns its pending: src. */
  async function addPhoto(file: File): Promise<string | null> {
    try {
      const { blob, ext } = await preparePhoto(file);
      const id = crypto.randomUUID().slice(0, 8);
      const base = slugify(file.name.replace(/\.[^.]+$/, ""), 40) || "photo";
      update((d) => ({ ...d, files: { ...d.files, [id]: { blob, name: `${base}.${ext}`, kind: "image" } } }));
      return `pending:${id}`;
    } catch (e) { onError((e as Error).message); return null; }
  }

  return (
    <RefsContext.Provider value={refs}>
      <div className="space-y-8">
        {/* ── Post settings ── */}
        <div className="grid gap-4 rounded-2xl border border-brand-lavender/50 bg-white p-4 sm:grid-cols-3">
          <div>
            <div className="flex items-baseline justify-between">
              <label className={label} htmlFor="bm-section">Section</label>
              <button type="button" onClick={onManageSections} className="text-xs font-semibold text-brand-purple hover:underline">Edit sections</button>
            </div>
            <select id="bm-section" className={field} value={p.section} onChange={(e) => setPost({ section: e.target.value })}>
              {!sections.some((s) => s.id === p.section) && <option value={p.section}>{p.section || "Choose…"}</option>}
              {sections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </div>
          <div>
            <label className={label} htmlFor="bm-date">Date</label>
            <input id="bm-date" type="date" className={field} value={p.date} onChange={(e) => setPost({ date: e.target.value })} />
          </div>
          <SlugField draft={draft} update={update} />
        </div>

        {/* ── Title + summary, styled like the post ── */}
        <div>
          <AutoTextarea ariaLabel="Title" value={p.title} placeholder="Post title"
                        className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.1] text-slate-900"
                        onChange={(title) => update((d) => ({ ...d, post: { ...d.post, title, slug: d.slugTouched ? d.post.slug : slugify(title) } }))} />
          <AutoTextarea ariaLabel="Summary" value={p.summary} placeholder="A one or two sentence summary, shown on the blog page" maxLength={240}
                        className="mt-3 text-xl text-slate-500 leading-relaxed"
                        onChange={(summary) => setPost({ summary })} />
        </div>

        <TagInput tags={p.tags} known={knownTags} onChange={(tags) => setPost({ tags })} />

        <div>
          <span className={label}>Cover image</span>
          {p.cover ? (
            <div className="flex items-start gap-4">
              <img src={resolve(p.cover)} alt="" className="h-28 w-44 rounded-xl object-cover bg-slate-100" />
              <div className="flex-1 space-y-2">
                <input className={field} placeholder="Describe the cover image" value={p.coverAlt ?? ""} onChange={(e) => setPost({ coverAlt: e.target.value })} />
                <button type="button" className={smallBtn} onClick={() => setPost({ cover: undefined, coverAlt: undefined })}>Remove cover</button>
              </div>
            </div>
          ) : (
            <FilePick accept="image/*,.heic,.heif" label="＋ Choose a cover image" big
                      onFiles={async (fs) => { const src = await addPhoto(fs[0]); if (src) setPost({ cover: src }); }} />
          )}
          <p className={hint}>Optional. Without one, the blog page uses your first image or YouTube video.</p>
        </div>

        {/* ── Content ── */}
        <div className="space-y-5">
          {p.blocks.map((b, i) => (
            <div key={b._k}>
            {i > 0 && <Inserter onAdd={(t) => insertAt(i, newBlock(t))} />}
            <div className="group relative rounded-2xl border border-transparent bg-white p-4 shadow-sm ring-1 ring-brand-lavender/40 focus-within:ring-2 focus-within:ring-brand-purple/40">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-slate-400">{BLOCK_LABEL[b.type]}</span>
                <div className="flex gap-1 opacity-60 group-hover:opacity-100 group-focus-within:opacity-100">
                  <button type="button" className={smallBtn} aria-label="Move up" disabled={i === 0}
                          onClick={() => setBlocks((bs) => { const n = [...bs]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; return n; })}>↑</button>
                  <button type="button" className={smallBtn} aria-label="Move down" disabled={i === p.blocks.length - 1}
                          onClick={() => setBlocks((bs) => { const n = [...bs]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; return n; })}>↓</button>
                  <button type="button" className={`${smallBtn} hover:!text-brand-coral hover:!border-brand-coral`} aria-label="Remove block"
                          onClick={() => setBlocks((bs) => bs.filter((x) => x._k !== b._k))}>✕</button>
                </div>
              </div>
              {b.type === "text" ? (
                <RichTextEditor doc={b.doc} refs={refs} addRef={addRef} onImages={(fs) => imagesAfter(b._k!, fs)}
                                onChange={(doc) => setBlock(b._k!, (x) => ({ ...x, doc }) as BlogBlock)} />
              ) : (
                <BlockEditor block={b} onChange={(nb) => setBlock(b._k!, () => nb)} addPhoto={addPhoto} resolve={resolve}
                             onCover={(im) => { setPost({ cover: im.src, coverAlt: im.alt }); }} cover={p.cover} />
              )}
            </div>
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-brand-lavender/60 p-4">
            <span className="mr-1 text-sm text-slate-500">Add</span>
            {(Object.keys(BLOCK_LABEL) as BlogBlock["type"][]).map((t) => (
              <button key={t} type="button" className={smallBtn} onClick={() => setBlocks((bs) => [...bs, newBlock(t)])}>{BLOCK_ICON[t]} {BLOCK_LABEL[t]}</button>
            ))}
          </div>
        </div>

        {/* ── References ── */}
        <section aria-labelledby="bm-refs">
          <h3 id="bm-refs" className={label}>References</h3>
          {refs.length === 0 ? (
            <p className="text-sm text-slate-500">None yet. Use the <b>[1]</b> button in the text toolbar to cite something, or add one here.</p>
          ) : (
            <ol className="space-y-3">
              {refs.map((r, i) => (
                <li key={r.id} className="flex items-start gap-3 rounded-xl bg-white p-3 ring-1 ring-brand-lavender/40">
                  <span className="pt-2 font-semibold text-brand-purple tabular-nums">[{i + 1}]</span>
                  <div className="flex-1 space-y-2">
                    <textarea rows={2} className={field} value={r.text} placeholder="Author, “Title,” Publication, Year."
                              onChange={(e) => setRefs((rs) => rs.map((x) => (x.id === r.id ? { ...x, text: e.target.value } : x)))} />
                    <input className={field} value={r.url ?? ""} placeholder="Link (optional), e.g. https://doi.org/…"
                           onChange={(e) => setRefs((rs) => rs.map((x) => (x.id === r.id ? { ...x, url: e.target.value || undefined } : x)))} />
                  </div>
                  <div className="flex flex-col gap-1">
                    <button type="button" className={smallBtn} aria-label="Move up" disabled={i === 0}
                            onClick={() => setRefs((rs) => { const n = [...rs]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; return n; })}>↑</button>
                    <button type="button" className={`${smallBtn} hover:!text-brand-coral`} aria-label="Remove reference"
                            onClick={() => removeRef(r.id)}>✕</button>
                  </div>
                </li>
              ))}
            </ol>
          )}
          <button type="button" className={`${smallBtn} mt-3`} onClick={addRef}>＋ Add reference</button>
          <p className={hint}>Citations number themselves in this order. Removing a reference also removes its [n] marks from the text.</p>
        </section>
      </div>
    </RefsContext.Provider>
  );
}

const BLOCK_LABEL: Record<BlogBlock["type"], string> = { text: "Text", image: "Images", youtube: "YouTube", quote: "Pull quote" };
const BLOCK_ICON: Record<BlogBlock["type"], string> = { text: "¶", image: "🖼", youtube: "▶", quote: "❝" };

export function newBlock(t: BlogBlock["type"]): BlogBlock {
  const _k = newKey();
  switch (t) {
    case "text": return { _k, type: "text", doc: { type: "doc", content: [{ type: "paragraph" }] } };
    case "image": return { _k, type: "image", images: [] };
    case "youtube": return { _k, type: "youtube", url: "" };
    case "quote": return { _k, type: "quote", text: "" };
  }
}

function SlugField({ draft, update }: { draft: Draft; update: (fn: (d: Draft) => Draft) => void }) {
  const [editing, setEditing] = useState(false);
  const slug = draft.post.slug;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label className={label} htmlFor="bm-slug">Link</label>
        {draft.slugTouched ? (
          <button type="button" className="text-xs font-semibold text-brand-purple hover:underline"
                  onClick={() => { setEditing(false); update((d) => ({ ...d, slugTouched: false, post: { ...d.post, slug: slugify(d.post.title) } })); }}>
            Match title
          </button>
        ) : (
          <button type="button" className="text-xs font-semibold text-brand-purple hover:underline" onClick={() => setEditing(true)}>Customize</button>
        )}
      </div>
      {editing || draft.slugTouched ? (
        <input id="bm-slug" className={`${field} font-mono text-sm`} value={slug}
               onChange={(e) => {
                 // Same rules as the auto link, but keep a trailing dash while typing.
                 const v = e.target.value.replace(/[đĐ]/g, "d").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
                   .replace(/['’‘`]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "").slice(0, 80);
                 update((d) => ({ ...d, slugTouched: true, post: { ...d.post, slug: v } }));
               }}
               onBlur={() => update((d) => ({ ...d, post: { ...d.post, slug: slugify(d.post.slug) } }))} />
      ) : (
        <p id="bm-slug" className="truncate rounded-lg bg-slate-50 px-3 py-2 font-mono text-sm text-slate-700" title={`/blog/${slug}`}>
          /blog/{slug || <span className="text-slate-400">made-from-the-title</span>}
        </p>
      )}
    </div>
  );
}

function AutoTextarea({ value, onChange, placeholder, className, ariaLabel, maxLength }: {
  value: string; onChange: (v: string) => void; placeholder: string; className: string; ariaLabel: string; maxLength?: number;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const t = ref.current; if (t) { t.style.height = "auto"; t.style.height = `${t.scrollHeight}px`; } }, [value]);
  return (
    <textarea ref={ref} rows={1} aria-label={ariaLabel} value={value} placeholder={placeholder} maxLength={maxLength}
              onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))}
              className={`block w-full resize-none overflow-hidden bg-transparent placeholder:text-slate-400 focus:outline-none ${className}`} />
  );
}

function BlockEditor({ block: b, onChange, addPhoto, resolve, onCover, cover }: {
  block: BlogBlock; onChange: (b: BlogBlock) => void; addPhoto: (f: File) => Promise<string | null>; resolve: Resolve;
  onCover: (im: BlogImage) => void; cover?: string;
}) {
  const [link, setLink] = useState("");
  switch (b.type) {
    case "text": return null;
    case "quote":
      return (
        <div className="space-y-2 text-center">
          <AutoTextarea ariaLabel="Quote" value={b.text} placeholder="A line worth highlighting…"
                        className="text-2xl font-semibold text-slate-800 text-center" onChange={(text) => onChange({ ...b, text })} />
          <input className={`${field} mx-auto max-w-sm text-center`} value={b.cite ?? ""} placeholder="Who said it (optional)" onChange={(e) => onChange({ ...b, cite: e.target.value || undefined })} />
        </div>
      );
    case "youtube": {
      const y = b.url ? parseYouTube(b.url) : null;
      return (
        <div className="space-y-2">
          <input className={field} value={b.url} placeholder="Paste a YouTube link (watch, youtu.be, or Shorts)"
                 onChange={(e) => onChange({ ...b, url: e.target.value.trim() })} />
          {b.url && (y
            ? <div className="flex items-center gap-3 text-sm text-emerald-700"><img src={youTubeThumb(y.id)} alt="" className="h-16 rounded-lg" />✓ Video found{y.start ? `, starts at ${y.start}s` : ""}{y.short ? " (Short)" : ""}</div>
            : <p className="text-sm text-brand-coral">That doesn't look like a YouTube video link.</p>)}
          <input className={field} value={b.caption ?? ""} placeholder="Caption (optional)" onChange={(e) => onChange({ ...b, caption: e.target.value || undefined })} />
        </div>
      );
    }
    case "image": {
      const setImg = (i: number, im: BlogImage | null) =>
        onChange({ ...b, images: im ? b.images.map((x, j) => (j === i ? im : x)) : b.images.filter((_, j) => j !== i) });
      return (
        <div className="space-y-3">
          {b.images.map((im, i) => (
            <div key={i} className="flex items-center gap-3">
              <img src={resolve(im.src)} alt="" className="h-16 w-24 shrink-0 rounded-lg object-cover bg-slate-100" />
              <input className={field} value={im.alt} placeholder="Describe this image (for screen readers)"
                     onChange={(e) => setImg(i, { ...im, alt: e.target.value })} />
              <div className="flex shrink-0 gap-1">
                <button type="button" className={smallBtn} aria-label="Move image earlier" disabled={i === 0}
                        onClick={() => onChange({ ...b, images: swap(b.images, i, i - 1) })}>←</button>
                <button type="button" className={smallBtn} aria-label="Move image later" disabled={i === b.images.length - 1}
                        onClick={() => onChange({ ...b, images: swap(b.images, i, i + 1) })}>→</button>
                <button type="button" className={`${smallBtn} whitespace-nowrap`} disabled={cover === im.src} onClick={() => onCover(im)}>
                  {cover === im.src ? "Cover ✓" : "Set as cover"}
                </button>
                <button type="button" className={smallBtn} aria-label="Remove image" onClick={() => setImg(i, null)}>✕</button>
              </div>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-2">
            <FilePick accept="image/*,.heic,.heif" multiple big={b.images.length === 0} label={b.images.length ? "＋ Add more" : "＋ Choose images or GIFs"}
                      onFiles={async (fs) => {
                        const added: BlogImage[] = [];
                        for (const f of fs) { const src = await addPhoto(f); if (src) added.push({ src, alt: "" }); }
                        onChange({ ...b, images: [...b.images, ...added] });
                      }} />
            <input className={`${field} !w-auto min-w-48 flex-1 !py-1.5 text-sm`} value={link} placeholder="or paste an image link (https://…) and press Enter"
                   onChange={(e) => setLink(e.target.value)}
                   onKeyDown={(e) => {
                     if (e.key === "Enter" && /^https:\/\/\S+$/i.test(link.trim())) {
                       e.preventDefault(); onChange({ ...b, images: [...b.images, { src: link.trim(), alt: "" }] }); setLink("");
                     }
                   }} />
          </div>
          <input className={field} value={b.caption ?? ""} placeholder="Caption (optional)" onChange={(e) => onChange({ ...b, caption: e.target.value || undefined })} />
          <p className={hint}>JPG, PNG, WebP, iPhone HEIC (converted to JPG) or GIF. 2+ images become a gallery. Location data is removed before upload.</p>
        </div>
      );
    }
  }
}

function FilePick({ accept, label: text, multiple, big, onFiles }: { accept: string; label: string; multiple?: boolean; big?: boolean; onFiles: (f: File[]) => void | Promise<void> }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  return (
    <>
      <input ref={ref} type="file" accept={accept} multiple={multiple} className="sr-only" tabIndex={-1}
             onChange={async (e) => {
               const fs = Array.from(e.target.files ?? []); e.target.value = "";
               if (!fs.length) return;
               setBusy(true); try { await onFiles(fs); } finally { setBusy(false); }
             }} />
      <button type="button" disabled={busy} onClick={() => ref.current?.click()}
              onDragOver={(e) => { if (big) { e.preventDefault(); setOver(true); } }}
              onDragLeave={() => setOver(false)}
              onDrop={async (e) => {
                if (!big) return;
                e.preventDefault(); setOver(false);
                const fs = Array.from(e.dataTransfer.files).slice(0, multiple ? undefined : 1);
                if (!fs.length) return;
                setBusy(true); try { await onFiles(fs); } finally { setBusy(false); }
              }}
              className={big ? `w-full rounded-xl border-2 border-dashed px-4 py-6 text-sm font-semibold text-brand-purple hover:border-brand-purple disabled:opacity-60 ${over ? "border-brand-purple bg-brand-purple/5" : "border-brand-lavender bg-brand-cream"}`
                             : smallBtn}>
        {busy ? "Processing…" : big ? <>{text} <span className="font-normal text-slate-500">or drag them here</span></> : text}
      </button>
    </>
  );
}

function TagInput({ tags, known, onChange }: { tags: string[]; known: string[]; onChange: (t: string[]) => void }) {
  const [text, setText] = useState("");
  const add = (raw: string) => {
    const t = slugify(raw, 30);
    if (t && !tags.includes(t)) onChange([...tags, t]);
    setText("");
  };
  const suggestions = known.filter((k) => !tags.includes(k) && (!text || k.includes(slugify(text)))).slice(0, 8);
  return (
    <div>
      <label className={label} htmlFor="bm-tags">Tags</label>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-brand-lavender/70 bg-white px-2.5 py-2 focus-within:border-brand-purple focus-within:ring-2 focus-within:ring-brand-purple/15">
        {tags.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-full bg-brand-purple/10 pl-3 pr-1 py-1 text-sm font-medium text-brand-purple">
            #{t}
            <button type="button" aria-label={`Remove tag ${t}`} className="grid h-5 w-5 place-items-center rounded-full text-brand-purple/70 hover:bg-white hover:text-brand-coral"
                    onClick={() => onChange(tags.filter((x) => x !== t))}>✕</button>
          </span>
        ))}
        <input id="bm-tags" className="min-w-40 flex-1 bg-transparent px-1 py-1 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none" value={text}
               placeholder={tags.length ? "Add another tag" : "Type a tag, then press Enter"}
               onChange={(e) => setText(e.target.value)}
               onKeyDown={(e) => {
                 if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(text); }
                 else if (e.key === "Backspace" && !text && tags.length) onChange(tags.slice(0, -1));
               }}
               onBlur={() => text && add(text)} />
        {text.trim() && <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => add(text)} className="rounded-lg bg-brand-purple px-3 py-1 text-sm font-semibold text-white">Add</button>}
      </div>
      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-500">Used before:</span>
          {suggestions.map((k) => (
            <button key={k} type="button" onClick={() => add(k)} className="rounded-full border border-brand-lavender/70 bg-white px-2.5 py-0.5 text-sm text-slate-700 hover:border-brand-purple hover:text-brand-purple">#{k}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function swap<T>(arr: T[], i: number, j: number): T[] { const n = [...arr]; [n[i], n[j]] = [n[j], n[i]]; return n; }

/** Thin "＋" between blocks; opens the same Add menu in place. */
function Inserter({ onAdd }: { onAdd: (t: BlogBlock["type"]) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="group/ins relative -my-2.5 flex h-5 items-center justify-center">
      {open ? (
        <div className="z-10 flex flex-wrap items-center gap-1.5 rounded-xl border border-brand-lavender/60 bg-white p-1.5 shadow-md">
          {(Object.keys(BLOCK_LABEL) as BlogBlock["type"][]).map((t) => (
            <button key={t} type="button" className={smallBtn} onClick={() => { onAdd(t); setOpen(false); }}>{BLOCK_ICON[t]} {BLOCK_LABEL[t]}</button>
          ))}
          <button type="button" className="px-2 text-sm text-slate-500" onClick={() => setOpen(false)}>Cancel</button>
        </div>
      ) : (
        <button type="button" aria-label="Insert a block here" onClick={() => setOpen(true)}
                className="grid h-6 w-6 place-items-center rounded-full border border-brand-lavender bg-white text-sm text-brand-purple opacity-0 shadow-sm transition-opacity hover:border-brand-purple focus:opacity-100 group-hover/ins:opacity-100">＋</button>
      )}
    </div>
  );
}
