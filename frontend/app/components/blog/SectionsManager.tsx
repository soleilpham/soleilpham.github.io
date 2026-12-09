import { useState } from "react";
import type { BlogSection } from "../../blog";
import { slugify } from "../../blog/media";

const field = "w-full rounded-lg border border-brand-lavender/70 bg-white px-3 py-2 text-slate-800 placeholder:text-slate-400 focus:border-brand-purple focus:outline-none";
const small = "rounded-lg border border-brand-lavender/70 bg-white px-2.5 py-1 text-sm text-slate-700 hover:border-brand-purple hover:text-brand-purple disabled:opacity-40 disabled:pointer-events-none";

type Row = BlogSection & { isNew?: boolean };

/**
 * Rename, describe, reorder, add and delete blog sections.
 * A section's id (used in post links like /blog?section=…) never changes on rename,
 * so existing posts stay in their section. Sections that posts use can't be deleted.
 */
export function SectionsManager({ sections, used, onSave, onCancel, busy }: {
  sections: BlogSection[]; used: Set<string>; onSave: (s: BlogSection[]) => void; onCancel: () => void; busy: boolean;
}) {
  const [rows, setRows] = useState<Row[]>(() => sections.map((s) => ({ ...s })));
  const set = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i: number, d: -1 | 1) => setRows((r) => { const n = [...r]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; });

  const labels = rows.map((r) => r.label.trim().toLowerCase());
  const problem =
    rows.length === 0 ? "Keep at least one section." :
    labels.some((l) => !l) ? "Every section needs a name." :
    new Set(labels).size !== labels.length ? "Two sections have the same name." : "";

  function save() {
    const taken = new Set(rows.filter((r) => !r.isNew).map((r) => r.id));
    const out: BlogSection[] = rows.map((r) => {
      let id = r.id;
      if (r.isNew) {
        const base = slugify(r.label) || "section";
        id = base; let n = 2;
        while (taken.has(id)) id = `${base}-${n++}`;
        taken.add(id);
      }
      const d = r.description?.trim();
      return { id, label: r.label.trim(), ...(d ? { description: d } : {}) };
    });
    onSave(out);
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="sm-title" className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4"
         onKeyDown={(e) => e.key === "Escape" && onCancel()}>
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <h2 id="sm-title" className="text-xl font-extrabold text-slate-900">Edit sections</h2>
        <p className="mt-1 text-sm text-slate-500">Sections are the tabs on your blog page. Renaming keeps posts in place.</p>

        <ol className="mt-5 space-y-3">
          {rows.map((r, i) => {
            const inUse = !r.isNew && used.has(r.id);
            return (
              <li key={r.isNew ? `new-${i}` : r.id} className="flex items-start gap-2 rounded-xl border border-brand-lavender/50 p-3">
                <div className="flex flex-col gap-1">
                  <button type="button" className={small} aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                  <button type="button" className={small} aria-label="Move down" disabled={i === rows.length - 1} onClick={() => move(i, 1)}>↓</button>
                </div>
                <div className="flex-1 space-y-2">
                  <input className={`${field} font-semibold`} value={r.label} placeholder="Section name" aria-label="Section name"
                         autoFocus={r.isNew} onChange={(e) => set(i, { label: e.target.value })} />
                  <input className={`${field} text-sm`} value={r.description ?? ""} placeholder="Short description (optional)" aria-label="Description"
                         onChange={(e) => set(i, { description: e.target.value })} />
                </div>
                <button type="button" className={`${small} hover:!text-brand-coral`} disabled={inUse}
                        title={inUse ? "Posts use this section. Move them to another section first." : "Delete section"}
                        aria-label={`Delete ${r.label || "section"}`}
                        onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}>✕</button>
              </li>
            );
          })}
        </ol>
        <button type="button" className={`${small} mt-3`} onClick={() => setRows((r) => [...r, { id: "", label: "", isNew: true }])}>＋ Add section</button>

        {problem && <p className="mt-4 text-sm text-brand-coral">{problem}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="rounded-xl border border-brand-lavender px-4 py-2 text-sm font-semibold text-slate-700" onClick={onCancel}>Cancel</button>
          <button type="button" disabled={!!problem || busy} onClick={save}
                  className="rounded-xl bg-brand-purple px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Save sections</button>
        </div>
      </div>
    </div>
  );
}
