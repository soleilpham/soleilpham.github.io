import { useMemo, useState } from "react";

export type SortOrder = "default" | "newest" | "oldest";

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

/** "May 2025 – Aug 2025" → numeric keys for its start and end (Present = now). */
function dateKeys(date?: string): { start: number; end: number } {
  if (!date) return { start: -Infinity, end: -Infinity };
  const parts = date.split(/\s*[–-]\s*/);
  const key = (s: string) => {
    if (/present/i.test(s)) return Infinity;
    const m = s.trim().match(/([A-Za-z]{3})[a-z]*\s+(\d{4})/);
    if (m) return Number(m[2]) * 12 + (MONTHS[m[1].toLowerCase()] ?? 0);
    const y = s.match(/(\d{4})/);
    return y ? Number(y[1]) * 12 : -Infinity;
  };
  const start = key(parts[0]);
  const end = parts[1] ? key(parts[1]) : start;
  return { start, end };
}

/**
 * Category + date filtering for a list of items with `categories` and `date`.
 * Default keeps the curated order; newest sorts by most recent activity (ongoing first); oldest by start date.
 */
export function useFilteredList<T extends { categories?: string[]; date?: string }>(items: T[]) {
  const [category, setCategory] = useState<string>("All");
  const [order, setOrder] = useState<SortOrder>("default");

  const categories = useMemo(() => {
    const seen = new Set<string>();
    items.forEach((it) => it.categories?.forEach((c) => seen.add(c)));
    return ["All", ...seen];
  }, [items]);

  const visible = useMemo(() => {
    const list = items.filter((it) => category === "All" || it.categories?.includes(category));
    if (order === "default") return list; // the hand-curated order from the JSON file
    return [...list].sort((a, b) => {
      const ka = dateKeys(a.date), kb = dateKeys(b.date);
      return order === "newest"
        ? kb.end - ka.end || kb.start - ka.start
        : ka.start - kb.start || ka.end - kb.end;
    });
  }, [items, category, order]);

  return { category, setCategory, order, setOrder, categories, visible };
}

export function FilterBar({
  categories, category, setCategory, order, setOrder, count,
}: {
  categories: string[];
  category: string;
  setCategory: (c: string) => void;
  order: SortOrder;
  setOrder: (o: SortOrder) => void;
  count: number;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div role="group" aria-label="Filter by type" className="flex flex-wrap gap-2">
        {categories.map((c) => {
          const active = c === category;
          return (
            <button
              key={c}
              type="button"
              aria-pressed={active}
              onClick={() => setCategory(c)}
              className={
                "text-sm px-3 py-1 rounded-full border transition-colors " +
                (active
                  ? "bg-brand-purple text-white border-brand-purple"
                  : "bg-white text-slate-600 border-brand-lavender/60 hover:border-brand-purple hover:text-brand-purple")
              }
            >
              {c}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-5 text-sm text-slate-500">
        <span aria-live="polite" className="whitespace-nowrap">{count} shown</span>
        <label className="flex items-center gap-2.5 whitespace-nowrap">
          <span>Sort by</span>
          {/* Custom chevron so it sits inset from the edge (the native arrow hugs the border) */}
          <span className="relative inline-flex items-center">
            <select
              value={order}
              onChange={(e) => setOrder(e.target.value as SortOrder)}
              className="appearance-none cursor-pointer rounded-lg border border-brand-lavender/60 bg-white pl-3 pr-10 py-1.5 text-slate-700 focus:border-brand-purple focus:outline-none"
            >
              <option value="default">Default</option>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
            <svg aria-hidden="true" viewBox="0 0 20 20" className="pointer-events-none absolute right-3.5 h-4 w-4 text-slate-500">
              <path d="M5.5 7.5 10 12l4.5-4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </label>
      </div>
    </div>
  );
}
