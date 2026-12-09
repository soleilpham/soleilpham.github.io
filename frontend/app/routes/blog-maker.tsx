import type { Route } from "./+types/blog-maker";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import builtSections from "../blog/sections.json";
import type { BlogBlock, BlogPost, BlogSection, RichNode } from "../blog";
import { formatDate, readingMinutes, wordCount } from "../blog";
import { deleteDraft, listDrafts, saveDraft, type Draft } from "../blog/drafts";
import {
  ACTIONS_URL, MEDIA_DIR, POSTS_DIR, REPO, SECTIONS_PATH,
  blobToBase64, commit, listMedia, listPosts, readText, verifyToken, type Account, type Change,
} from "../blog/github";
import { BlogPostView, defaultResolve, type Resolve } from "../components/blog/BlogPostView";
import { parseYouTube } from "../blog/youtube";
import { Editor, newBlock, newKey } from "../components/blog/Editor";
import { SectionsManager } from "../components/blog/SectionsManager";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Blog maker — Soleil Pham" }, { name: "robots", content: "noindex, nofollow" }];
}

const TOKEN_KEY = "blogmaker.key";
const btn = "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50";
const btnPrimary = `${btn} bg-brand-purple text-white hover:opacity-90`;
const btnOutline = `${btn} border border-brand-lavender text-slate-700 bg-white hover:border-brand-purple hover:text-brand-purple`;

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const blankDraft = (section: string): Draft => ({
  id: newKey() + newKey(),
  post: { slug: "", title: "", date: today(), section, tags: [], summary: "", blocks: [newBlock("text")], references: [] },
  files: {},
  savedAt: Date.now(),
});

export default function BlogMaker() {
  const [token, setToken] = useState<string | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [checking, setChecking] = useState(true);
  const [tryOut, setTryOut] = useState(false);

  // Restore a remembered key (this tab, or this device if "remember" was ticked).
  useEffect(() => {
    // Local preview: /blog-maker?try opens the editor directly (publishing stays off).
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has("try")) setTryOut(true);
    const saved = sessionStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(TOKEN_KEY);
    if (!saved) { setChecking(false); return; }
    verifyToken(saved)
      .then((a) => { setToken(saved); setAccount(a); })
      .catch(() => { sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY); })
      .finally(() => setChecking(false));
  }, []);

  const signOut = () => {
    sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY);
    setToken(null); setAccount(null);
  };

  return (
    <div className="min-h-screen bg-[#FFFFFB]">
      <header className="sticky top-0 z-20 border-b border-brand-lavender/40 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1700px] items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex items-center gap-4">
            <Link to="/blog" className="text-sm text-slate-500 hover:text-brand-purple">← Blog</Link>
            <span className="text-lg font-bold text-slate-900">Blog maker</span>
          </div>
          {account && (
            <div className="flex items-center gap-3">
              <img src={account.avatar} alt="" className="h-7 w-7 rounded-full" />
              <span className="hidden sm:inline text-sm text-slate-600">@{account.login}</span>
              <button type="button" className={btnOutline} onClick={signOut}>Sign out</button>
            </div>
          )}
        </div>
      </header>
      {checking ? (
        <p className="p-10 text-center text-slate-500">Checking…</p>
      ) : token && account ? (
        <Workspace token={token} />
      ) : tryOut ? (
        <Workspace token={null} />
      ) : (
        <SignIn onSignedIn={(t, a, remember) => {
          (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, t);
          setToken(t); setAccount(a);
        }} />
      )}
    </div>
  );
}

// ─── Sign in ────────────────────────────────────────────────────────────────

function SignIn({ onSignedIn }: { onSignedIn: (token: string, a: Account, remember: boolean) => void }) {
  const [key, setKey] = useState("");
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try { onSignedIn(key.trim(), await verifyToken(key.trim()), remember); }
    catch (err) { setError((err as Error).message || "Couldn't reach GitHub."); }
    finally { setBusy(false); }
  }

  return (
    <main className="mx-auto max-w-xl px-5 py-14">
      <form onSubmit={submit} className="rounded-2xl border border-brand-lavender/60 bg-white p-6 sm:p-8 shadow-sm">
        <h1 className="text-2xl font-extrabold text-slate-900">Sign in to write</h1>
        <label htmlFor="bm-key" className="mt-5 block text-sm font-semibold text-slate-700 mb-1.5">GitHub access key</label>
        <input id="bm-key" type="password" autoComplete="current-password" required value={key} onChange={(e) => setKey(e.target.value)}
               placeholder="github_pat_…"
               className="w-full rounded-lg border border-brand-lavender/70 px-3 py-2 font-mono text-sm placeholder:text-slate-400 focus:border-brand-purple focus:outline-none focus:ring-2 focus:ring-brand-purple/15" />
        <label className="mt-3 flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="accent-brand-purple" />
          Remember on this device
        </label>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button type="submit" disabled={busy || !key.trim()} className={`${btnPrimary} mt-5 w-full py-2.5`}>{busy ? "Checking with GitHub…" : "Sign in"}</button>

      </form>
    </main>
  );
}

// ─── Workspace ──────────────────────────────────────────────────────────────

type Listed = { path: string; post: BlogPost };

/** Text block is empty if it has no text and no citations. */
const docHasContent = (n?: RichNode): boolean => !!n && (!!n.text?.trim() || n.type === "citation" || (n.content ?? []).some(docHasContent));

/** Drops citation marks whose reference no longer exists. */
function pruneCitations(n: RichNode, ids: Set<string>): RichNode {
  if (!n.content) return n;
  return { ...n, content: n.content.filter((c) => c.type !== "citation" || ids.has(String(c.attrs?.ref))).map((c) => pruneCitations(c, ids)) };
}

const draftHasContent = (d: Draft) =>
  d.post.title.trim() !== "" || d.post.summary.trim() !== "" || !!d.post.cover ||
  d.post.blocks.some((b) => (b.type === "text" ? docHasContent(b.doc) : b.type === "image" ? b.images.length > 0 : b.type === "youtube" ? !!b.url : !!b.text.trim()));

function timeAgo(t: number) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Gives every block an editor key (posts loaded from GitHub don't have them). */
const withKeys = (post: BlogPost): BlogPost => ({ ...post, blocks: post.blocks.map((b) => ({ ...b, _k: b._k ?? newKey() })) });

function Workspace({ token }: { token: string | null }) {
  const [posts, setPosts] = useState<Listed[] | null>(null);
  const [sections, setSections] = useState<BlogSection[]>(builtSections as BlogSection[]);
  const [sectionsDirty, setSectionsDirty] = useState(false);
  const [managing, setManaging] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  /** Other saved drafts (summaries for the sidebar). */
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [editorKey, setEditorKey] = useState(0); // bump to remount rich-text editors with new content
  const [status, setStatus] = useState<{ kind: "ok" | "error" | "info"; text: React.ReactNode } | null>(null);
  const [busy, setBusy] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    if (!token) { setPosts([]); setStatus({ kind: "info", text: "Trying out the editor: everything works except publishing. Drafts are saved on this device." }); return; }
    try {
      const [list, secText] = await Promise.all([listPosts(token), readText(token, SECTIONS_PATH).catch(() => null)]);
      setPosts(list.flatMap(({ path, json }) => { try { return [{ path, post: JSON.parse(json) as BlogPost }]; } catch { return []; } })
                   .sort((a, b) => b.post.date.localeCompare(a.post.date)));
      if (secText) setSections(JSON.parse(secText));
    } catch (e) {
      setStatus({ kind: "error", text: `Couldn't load your posts: ${(e as Error).message}` });
      setPosts([]);
    }
  }, [token]);

  useEffect(() => { refresh(); }, [refresh]);

  const firstSection = () => sections[0]?.id ?? "life";
  const replaceDraft = (d: Draft) => { setDraft(d); setEditorKey((k) => k + 1); };

  // Restore the in-progress draft. If browser storage is unavailable, start blank instead of hanging.
  useEffect(() => {
    const timeout = new Promise<Draft[]>((r) => setTimeout(() => r([]), 1500));
    Promise.race([listDrafts(), timeout])
      .then((all) => {
        setDrafts(all);
        const d = all[0]; // reopen the most recent draft
        setDraft((cur) => cur ?? (d ? { ...d, post: withKeys(d.post) } : blankDraft(firstSection())));
      })
      .catch(() => setDraft((cur) => cur ?? blankDraft(firstSection())));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Autosave (debounced) so nothing is lost if the tab closes.
  const first = useRef(true);
  useEffect(() => {
    if (!draft) return;
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => {
      if (!draftHasContent(draft)) return; // don't keep empty drafts
      const d = { ...draft, savedAt: Date.now() };
      saveDraft(d).then(() => { setSavedAt(Date.now()); setDrafts((ds) => [d, ...ds.filter((x) => x.id !== d.id)]); }).catch(() => {});
    }, 700);
    return () => clearTimeout(t);
  }, [draft]);

  // Object URLs so pending (not yet uploaded) images show in the editor and preview.
  const urls = useRef(new Map<string, string>());
  const [, force] = useState(0);
  useEffect(() => {
    if (!draft) return;
    const ids = new Set(Object.keys(draft.files));
    let changed = false;
    for (const id of ids) if (!urls.current.has(id)) { urls.current.set(id, URL.createObjectURL(draft.files[id].blob)); changed = true; }
    for (const [id, u] of urls.current) if (!ids.has(id)) { URL.revokeObjectURL(u); urls.current.delete(id); changed = true; }
    if (changed) force((n) => n + 1);
  }, [draft?.files]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { for (const u of urls.current.values()) URL.revokeObjectURL(u); }, []);

  const resolve: Resolve = useCallback(
    (src) => (src.startsWith("pending:") ? urls.current.get(src.slice(8)) ?? "" : defaultResolve(src)),
    [],
  );

  // ⌘S / Ctrl+S saves the draft right away (instead of the browser's "Save page").
  const draftRef = useRef(draft);
  draftRef.current = draft;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        const d = draftRef.current;
        if (d && draftHasContent(d)) {
          const nd = { ...d, savedAt: Date.now() };
          saveDraft(nd).then(() => { setSavedAt(Date.now()); setDrafts((ds) => [nd, ...ds.filter((x) => x.id !== nd.id)]); }).catch(() => {});
        }
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const knownTags = useMemo(() => [...new Set((posts ?? []).flatMap((p) => p.post.tags))].sort(), [posts]);
  const update = useCallback((fn: (d: Draft) => Draft) => setDraft((d) => (d ? fn(d) : d)), []);

  if (!draft) return <p className="p-10 text-center text-slate-500">Loading…</p>;
  const p = draft.post;
  /** Saves the current draft (if it has anything) before switching to another. */
  function stash() {
    if (draft && draftHasContent(draft)) {
      const d = { ...draft, savedAt: Date.now() };
      saveDraft(d).catch(() => {});
      setDrafts((ds) => [d, ...ds.filter((x) => x.id !== d.id)]);
    }
    setSavedAt(null);
  }

  function startNew() {
    stash(); replaceDraft(blankDraft(firstSection())); setStatus(null);
  }

  function openDraft(d: Draft) {
    if (d.id === draft?.id) return;
    stash(); replaceDraft({ ...d, post: withKeys(d.post) }); setStatus(null);
  }

  async function removeDraft(d: Draft) {
    if (!confirm(`Delete the draft "${d.post.title || "Untitled"}"? This can't be undone.`)) return;
    await deleteDraft(d.id).catch(() => {});
    const rest = drafts.filter((x) => x.id !== d.id);
    setDrafts(rest);
    if (d.id === draft?.id) replaceDraft(rest[0] ? { ...rest[0], post: withKeys(rest[0].post) } : blankDraft(firstSection()));
    setStatus({ kind: "info", text: "Draft deleted." });
  }

  function edit(l: Listed) {
    stash();
    // Reuse an existing draft of this post if there is one.
    const existing = drafts.find((d) => d.editingPath === l.path);
    replaceDraft(existing ? { ...existing, post: withKeys(existing.post) }
      : { id: newKey() + newKey(), post: withKeys(structuredClone(l.post)), files: {}, editingPath: l.path, slugTouched: true, savedAt: Date.now() });
    setStatus({ kind: "info", text: <>Editing <strong>{l.post.title}</strong>. Publish to save your changes.</> });
  }

  async function remove(l: Listed) {
    if (!token) return;
    if (!confirm(`Delete "${l.post.title}" from your website? This removes the post and its uploaded images.`)) return;
    setBusy(true); setStatus({ kind: "info", text: "Deleting…" });
    try {
      const media = await listMedia(token, l.post.slug);
      const changes: Change[] = [{ path: l.path, delete: true }, ...media.map((path) => ({ path, delete: true as const }))];
      const r = await commit(token, changes, `Blog: delete "${l.post.title}"`);
      setPosts((ps) => (ps ?? []).filter((x) => x.path !== l.path));
      for (const d of drafts.filter((x) => x.editingPath === l.path)) deleteDraft(d.id).catch(() => {});
      setDrafts((ds) => ds.filter((x) => x.editingPath !== l.path));
      if (draft?.editingPath === l.path) replaceDraft(blankDraft(firstSection()));
      setStatus({ kind: "ok", text: <>Deleted. The live site updates in about 2 minutes.{!r.mirrored && " (main wasn't updated because it has other changes.)"}</> });
    } catch (e) { setStatus({ kind: "error", text: `Delete failed: ${(e as Error).message}` }); }
    finally { setBusy(false); }
  }

  async function saveSections(next: BlogSection[]) {
    setSections(next); setManaging(false);
    if (!token) { setSectionsDirty(true); setStatus({ kind: "info", text: "Sections updated in this preview (sign in to save them to the site)." }); return; }
    setBusy(true); setStatus({ kind: "info", text: "Saving sections…" });
    try {
      await commit(token, [{ path: SECTIONS_PATH, text: JSON.stringify(next, null, 2) + "\n" }], "Blog: update sections");
      setSectionsDirty(false);
      setStatus({ kind: "ok", text: "Sections saved. The live site updates in about 2 minutes." });
    } catch (e) { setSectionsDirty(true); setStatus({ kind: "error", text: `Couldn't save sections: ${(e as Error).message}. They'll be saved with your next publish.` }); }
    finally { setBusy(false); }
  }

  const problems = [...(token ? [] : ["Sign in to publish."]), ...validate(draft, posts ?? [], sections)];

  async function publish() {
    if (problems.length || !token) return;
    setBusy(true); setStatus({ kind: "info", text: "Uploading…" });
    try {
      const post = structuredClone(draft!.post);
      const changes: Change[] = [];
      const stamp = Date.now().toString(36);
      const uploaded = new Map<string, string>();
      const swap = async (src: string) => {
        if (!src.startsWith("pending:")) return src;
        const id = src.slice(8);
        if (uploaded.has(id)) return uploaded.get(id)!;
        const f = draft!.files[id];
        if (!f) throw new Error("An image in this draft is missing. Remove it and add it again.");
        const name = `${stamp}-${id.slice(0, 4)}-${f.name}`;
        changes.push({ path: `${MEDIA_DIR}/${post.slug}/${name}`, base64: await blobToBase64(f.blob) });
        const out = `blog/${post.slug}/${name}`;
        uploaded.set(id, out);
        return out;
      };
      if (post.cover) post.cover = await swap(post.cover);
      post.references = (post.references ?? []).map((r) => ({ id: r.id, text: r.text.trim(), ...(r.url?.trim() ? { url: r.url.trim() } : {}) }));
      const refIds = new Set(post.references.map((r) => r.id));
      const blocks: BlogBlock[] = [];
      for (const { _k, ...b } of post.blocks) {
        if (b.type === "text") { if (docHasContent(b.doc)) blocks.push({ type: "text", doc: pruneCitations(b.doc!, refIds) }); continue; }
        if (b.type === "quote") { if (b.text.trim()) blocks.push(b); continue; }
        if (b.type === "youtube") { if (b.url) blocks.push(b); continue; }
        if (b.type === "image") {
          if (!b.images.length) continue;
          const images = [];
          for (const im of b.images) images.push({ ...im, src: await swap(im.src) });
          blocks.push({ ...b, images });
        }
      }
      post.blocks = blocks;
      if (!post.references.length) delete post.references;
      delete post.sample;
      post.summary = post.summary.trim(); post.title = post.title.trim();

      const path = `${POSTS_DIR}/${post.slug}.json`;
      changes.push({ path, text: JSON.stringify(post, null, 2) + "\n" });
      if (draft!.editingPath && draft!.editingPath !== path) changes.push({ path: draft!.editingPath, delete: true });
      if (sectionsDirty) changes.push({ path: SECTIONS_PATH, text: JSON.stringify(sections, null, 2) + "\n" });

      const verb = draft!.editingPath ? "update" : "publish";
      const r = await commit(token, changes, `Blog: ${verb} "${post.title}"`);
      await deleteDraft(draft!.id).catch(() => {});
      setDrafts((ds) => ds.filter((x) => x.id !== draft!.id));
      setSectionsDirty(false);
      setPosts((ps) => [{ path, post }, ...(ps ?? []).filter((x) => x.path !== path && x.path !== draft!.editingPath)]
        .sort((a, b) => b.post.date.localeCompare(a.post.date)));
      replaceDraft({ id: newKey() + newKey(), post: withKeys(post), files: {}, editingPath: path, slugTouched: true, savedAt: Date.now() });
      first.current = true; // don't immediately re-save the just-published post as a draft
      const live = `https://${REPO.owner}.github.io/blog/${post.slug}`;
      setStatus({
        kind: "ok",
        text: <>
          {verb === "publish" ? "Published!" : "Updated!"} It goes live in about 2 minutes at{" "}
          <a href={live} target="_blank" rel="noopener noreferrer" className="underline">{live.replace("https://", "")}</a>{" "}
          (<a href={ACTIONS_URL} target="_blank" rel="noopener noreferrer" className="underline">deploy progress</a>).
          {!r.mirrored && " Note: main wasn't updated because it has other changes."}
        </>,
      });
    } catch (e) {
      setStatus({ kind: "error", text: `Publish failed: ${(e as Error).message}. Your draft is still saved.` });
    } finally { setBusy(false); }
  }

  const statusCls = { ok: "bg-emerald-50 text-emerald-800 border-emerald-200", error: "bg-red-50 text-red-700 border-red-200", info: "bg-slate-50 text-slate-700 border-slate-200" };
  const local = !!token && typeof location !== "undefined" && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const usedSections = new Set([...(posts ?? []).map((l) => l.post.section), p.section]);

  return (
    <div className="mx-auto max-w-[1400px] px-5 sm:px-8 py-6">
      {local && (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">
          You're on the local preview. Publishing from here still writes to your real website.
        </p>
      )}
      {status && <div role="status" className={`mb-4 rounded-lg border px-4 py-2.5 text-sm ${statusCls[status.kind]}`}>{status.text}</div>}

      <div className="grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
        {/* Posts */}
        <aside className="space-y-3 lg:sticky lg:top-20 lg:self-start">
          <button type="button" className={`${btnPrimary} w-full`} onClick={startNew}>＋ New post</button>
          <button type="button" className={`${btnOutline} w-full`} onClick={() => setManaging(true)}>Edit sections</button>
          <h2 className="pt-3 text-xs font-bold uppercase tracking-widest text-slate-500">Drafts</h2>
          {(() => {
            const shown = [draft, ...drafts.filter((d) => d.id !== draft.id)].filter((d) => d.id === draft.id || draftHasContent(d));
            return (
              <ul className="space-y-2">
                {shown.map((d) => {
                  const current = d.id === draft.id;
                  return (
                    <li key={d.id} className={`rounded-xl border bg-white p-3 ${current ? "border-brand-purple ring-2 ring-brand-purple/15" : "border-brand-lavender/60"}`}>
                      <button type="button" onClick={() => openDraft(d)} className="block w-full text-left" aria-current={current || undefined}>
                        <span className="block font-semibold text-slate-800 leading-snug line-clamp-2">{d.post.title || "Untitled"}</span>
                        <span className="block text-xs text-slate-500">
                          {current ? "Open now" : `Saved ${timeAgo(d.savedAt)}`}{d.editingPath ? " · edits a published post" : ""}
                        </span>
                      </button>
                      <div className="mt-2 flex text-sm">
                        {!current && <button type="button" className="text-brand-purple hover:underline" onClick={() => openDraft(d)}>Open</button>}
                        <button type="button" className="ml-auto text-slate-400 hover:text-brand-coral" onClick={() => removeDraft(d)}>Delete</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            );
          })()}
          <h2 className="pt-3 text-xs font-bold uppercase tracking-widest text-slate-500">Published</h2>
          {posts === null ? <p className="text-sm text-slate-500">Loading…</p>
            : posts.length === 0 ? <p className="text-sm text-slate-500">No posts yet.</p>
            : (
              <ul className="space-y-2">
                {posts.map((l) => (
                  <li key={l.path} className={`rounded-xl border bg-white p-3 ${draft.editingPath === l.path ? "border-brand-purple" : "border-brand-lavender/60"}`}>
                    <p className="font-semibold text-slate-800 leading-snug">{l.post.title}</p>
                    <p className="text-xs text-slate-500">{formatDate(l.post.date)}</p>
                    <div className="mt-2 flex gap-3 text-sm">
                      <button type="button" className="text-brand-purple hover:underline" onClick={() => edit(l)}>Edit</button>
                      <a className="text-slate-500 hover:underline" href={`/blog/${l.post.slug}`} target="_blank" rel="noopener noreferrer">View</a>
                      <button type="button" disabled={busy} className="ml-auto text-slate-400 hover:text-brand-coral" onClick={() => remove(l)}>Delete</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
        </aside>

        <section aria-label="Editor" className="mx-auto w-full max-w-3xl">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold uppercase tracking-widest text-slate-500">{draft.editingPath ? "Editing post" : "New post"}</h2>
            <span className="text-xs text-slate-400">
              {wordCount(p)} words · {readingMinutes(p)} min read{savedAt ? " · Draft saved on this device" : ""}
            </span>
          </div>
          <Editor key={editorKey} draft={draft} update={update} sections={sections} knownTags={knownTags} resolve={resolve}
                  onManageSections={() => setManaging(true)} remount={() => setEditorKey((k) => k + 1)}
                  onError={(m) => setStatus({ kind: "error", text: m })} />

          <div className="sticky bottom-0 z-20 mt-10 -mx-2 rounded-t-2xl border-t border-brand-lavender/40 bg-[#FFFFFB]/95 px-2 py-4 backdrop-blur">
            {problems.length > 0 && (
              <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-500">{problems.map((m) => <li key={m}>• {m}</li>)}</ul>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btnPrimary} disabled={busy || problems.length > 0} onClick={publish}>
                {busy ? "Working…" : draft.editingPath ? "Publish changes" : "Publish"}
              </button>
              <button type="button" className={btnOutline} onClick={() => setPreviewing(true)}>Preview</button>
              <button type="button" className={`${btnOutline} ml-auto hover:!border-brand-coral hover:!text-brand-coral`} disabled={busy}
                      onClick={() => removeDraft(draft)}>
                Delete draft
              </button>
            </div>
          </div>
        </section>
      </div>

      {previewing && (
        <div role="dialog" aria-modal="true" aria-label="Preview" className="fixed inset-0 z-50 overflow-y-auto bg-brand-cream">
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-brand-lavender/40 bg-white/90 px-6 py-3 backdrop-blur">
            <span className="text-sm font-semibold text-slate-600">Preview: this is how the post will look</span>
            <button type="button" autoFocus className={btnPrimary} onClick={() => setPreviewing(false)}>Back to editing</button>
          </div>
          <div className="px-5 py-12"><BlogPostView post={p} resolve={resolve} links={false} /></div>
        </div>
      )}

      {managing && (
        <SectionsManager sections={sections} used={usedSections} onCancel={() => setManaging(false)} onSave={saveSections} busy={busy} />
      )}
    </div>
  );
}

function validate(d: Draft, posts: Listed[], sections: BlogSection[]): string[] {
  const p = d.post, out: string[] = [];
  if (!p.title.trim()) out.push("Add a title.");
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug)) out.push("The link needs letters or numbers.");
  else if (posts.some((x) => x.post.slug === p.slug && x.path !== d.editingPath)) out.push(`Another post already uses /blog/${p.slug}.`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date)) out.push("Pick a date.");
  if (!sections.some((s) => s.id === p.section)) out.push("Pick a section.");
  const hasContent = p.blocks.some((b) =>
    (b.type === "text" && docHasContent(b.doc)) || (b.type === "image" && b.images.length) || (b.type === "youtube" && b.url) ||
    (b.type === "quote" && b.text.trim()));
  if (!hasContent) out.push("Add some content.");
  if (p.blocks.some((b) => b.type === "image" && b.images.some((im) => !im.alt.trim()))) out.push("Describe every image (alt text).");
  if (p.blocks.some((b) => b.type === "youtube" && b.url && !parseYouTube(b.url))) out.push("Fix the YouTube link.");
  if ((p.references ?? []).some((r) => !r.text.trim())) out.push("Fill in or remove empty references.");
  return out;
}
