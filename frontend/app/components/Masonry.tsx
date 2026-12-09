import { Children, useEffect, useState } from "react";

/** Columns: 1 on phones, 2 from md (768px), 3 from xl (1280px) — same breakpoints as before. */
function currentCount() {
  if (typeof window === "undefined" || !window.matchMedia) return 1;
  return window.matchMedia("(min-width: 1280px)").matches ? 3
    : window.matchMedia("(min-width: 768px)").matches ? 2 : 1;
}

function useColumnCount() {
  // Read the real width on first render so cards are not re-mounted (and re-animated) after load.
  const [n, setN] = useState(currentCount);
  useEffect(() => {
    const md = window.matchMedia("(min-width: 768px)");
    const xl = window.matchMedia("(min-width: 1280px)");
    const update = () => setN(xl.matches ? 3 : md.matches ? 2 : 1);
    update();
    md.addEventListener("change", update);
    xl.addEventListener("change", update);
    return () => { md.removeEventListener("change", update); xl.removeEventListener("change", update); };
  }, []);
  return n;
}

/**
 * Masonry grid that keeps reading order left → right, row by row
 * (item i goes to column i % n), so sorted lists read correctly.
 */
export function Masonry({ children }: { children: React.ReactNode }) {
  const n = useColumnCount();
  const items = Children.toArray(children);
  const cols: React.ReactNode[][] = Array.from({ length: n }, () => []);
  items.forEach((child, i) => cols[i % n].push(child));
  return (
    <div className="flex gap-4 items-start">
      {cols.map((col, i) => (
        <div key={i} className="flex-1 min-w-0">{col}</div>
      ))}
    </div>
  );
}
