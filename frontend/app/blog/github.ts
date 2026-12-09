/**
 * Minimal GitHub client for /blog-maker. Talks to api.github.com directly from the browser;
 * the access key is only ever sent to GitHub.
 *
 * Publishing = one commit on the `deploy` branch (which triggers the Pages deploy),
 * then `main` is fast-forwarded to the same commit so both branches stay identical.
 */
export const REPO = { owner: "soleilpham", name: "soleilpham.github.io", branch: "deploy", mirror: "main" } as const;
export const POSTS_DIR = "frontend/app/blog/posts";
export const SECTIONS_PATH = "frontend/app/blog/sections.json";
export const MEDIA_DIR = "frontend/public/blog"; // served at /blog/...
export const ACTIONS_URL = `https://github.com/${REPO.owner}/${REPO.name}/actions`;
export const NEW_TOKEN_URL = "https://github.com/settings/personal-access-tokens/new";

const API = "https://api.github.com";
const R = `/repos/${REPO.owner}/${REPO.name}`;

export class GitHubError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function gh<T = any>(token: string, path: string, init: RequestInit & { raw?: boolean } = {}): Promise<T> {
  const res = await fetch(API + path, {
    ...init,
    headers: {
      Accept: init.raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      Authorization: `Bearer ${token}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    let msg = res.statusText;
    try { msg = (await res.json()).message ?? msg; } catch {}
    throw new GitHubError(res.status, msg);
  }
  if (res.status === 204) return null as T;
  return (init.raw ? res.text() : res.json()) as Promise<T>;
}

export type Account = { login: string; avatar: string };

/** Checks the key belongs to the site owner and can see the website repository. */
export async function verifyToken(token: string): Promise<Account> {
  let user: any;
  try { user = await gh(token, "/user"); }
  catch (e) {
    if (e instanceof GitHubError && e.status === 401) throw new Error("GitHub didn't accept this key. It may be mistyped or expired.");
    throw e;
  }
  if (String(user.login).toLowerCase() !== REPO.owner) {
    throw new Error(`This key belongs to @${user.login}. Only @${REPO.owner} can use the blog maker.`);
  }
  try { await gh(token, R); }
  catch { throw new Error(`This key can't access ${REPO.name}. Give it access to that repository.`); }
  return { login: user.login, avatar: user.avatar_url };
}

type DirEntry = { name: string; path: string; type: "file" | "dir" };

async function listDir(token: string, path: string): Promise<DirEntry[]> {
  try { return await gh<DirEntry[]>(token, `${R}/contents/${path}?ref=${REPO.branch}`); }
  catch (e) { if (e instanceof GitHubError && e.status === 404) return []; throw e; }
}

export async function readText(token: string, path: string): Promise<string> {
  return gh<string>(token, `${R}/contents/${path}?ref=${REPO.branch}`, { raw: true });
}

/** All published posts, read live from GitHub (so the list is current even before the site redeploys). */
export async function listPosts(token: string): Promise<{ path: string; json: string }[]> {
  const files = (await listDir(token, POSTS_DIR)).filter((f) => f.type === "file" && f.name.endsWith(".json"));
  return Promise.all(files.map(async (f) => ({ path: f.path, json: await readText(token, f.path) })));
}

/** Uploaded media files for a post (used when deleting it). */
export async function listMedia(token: string, slug: string): Promise<string[]> {
  return (await listDir(token, `${MEDIA_DIR}/${slug}`)).filter((f) => f.type === "file").map((f) => f.path);
}

export type Change =
  | { path: string; text: string }
  | { path: string; base64: string }
  | { path: string; delete: true };

/** Writes every change as a single commit on `deploy`, then mirrors it to `main`. */
export async function commit(token: string, changes: Change[], message: string): Promise<{ sha: string; mirrored: boolean }> {
  const ref = await gh(token, `${R}/git/ref/heads/${REPO.branch}`);
  const parent: string = ref.object.sha;
  const base = await gh(token, `${R}/git/commits/${parent}`);

  const tree = [];
  for (const c of changes) {
    if ("delete" in c) { tree.push({ path: c.path, mode: "100644", type: "blob", sha: null }); continue; }
    const blob = await gh(token, `${R}/git/blobs`, {
      method: "POST",
      body: JSON.stringify("base64" in c ? { content: c.base64, encoding: "base64" } : { content: c.text, encoding: "utf-8" }),
    });
    tree.push({ path: c.path, mode: "100644", type: "blob", sha: blob.sha });
  }
  const newTree = await gh(token, `${R}/git/trees`, { method: "POST", body: JSON.stringify({ base_tree: base.tree.sha, tree }) });
  const created = await gh(token, `${R}/git/commits`, {
    method: "POST",
    body: JSON.stringify({ message, tree: newTree.sha, parents: [parent] }),
  });
  await gh(token, `${R}/git/refs/heads/${REPO.branch}`, { method: "PATCH", body: JSON.stringify({ sha: created.sha, force: false }) });

  let mirrored = true;
  try {
    await gh(token, `${R}/git/refs/heads/${REPO.mirror}`, { method: "PATCH", body: JSON.stringify({ sha: created.sha, force: false }) });
  } catch { mirrored = false; } // main has commits deploy doesn't: leave it alone
  return { sha: created.sha, mirrored };
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",", 2)[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}
