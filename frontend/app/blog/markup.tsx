import { Fragment, type ReactNode } from "react";
import { Link } from "react-router";

/**
 * Tiny, safe markdown subset for blog text. Renders React elements only (never raw HTML).
 *   **bold**  *italic*  `code`  [link](https://…)
 *   ## Heading   ### Subheading   - list   1. list   > quote
 * Blank line = new paragraph; single line break is kept.
 */
export function Markup({ text }: { text: string }) {
  const chunks = text.replace(/\r\n?/g, "\n").split(/\n\s*\n/).map((c) => c.replace(/^\n+|\s+$/g, "")).filter(Boolean);
  return <>{chunks.map((c, i) => <Fragment key={i}>{block(c)}</Fragment>)}</>;
}

function block(c: string): ReactNode {
  const lines = c.split("\n");
  if (/^### /.test(c)) return <h4 className="text-lg font-bold text-slate-900 mt-6 mb-2">{inline(c.slice(4))}</h4>;
  if (/^## /.test(c)) return <h3 className="text-xl font-bold text-slate-900 mt-8 mb-3">{inline(c.slice(3))}</h3>;
  if (lines.every((l) => /^\s*[-*] /.test(l)))
    return <ul className="list-disc pl-6 my-4 space-y-1.5 marker:text-brand-purple">{lines.map((l, i) => <li key={i}>{inline(l.replace(/^\s*[-*] /, ""))}</li>)}</ul>;
  if (lines.every((l) => /^\s*\d+[.)] /.test(l)))
    return <ol className="list-decimal pl-6 my-4 space-y-1.5 marker:text-brand-purple">{lines.map((l, i) => <li key={i}>{inline(l.replace(/^\s*\d+[.)] /, ""))}</li>)}</ol>;
  if (lines.every((l) => /^> ?/.test(l)))
    return <blockquote className="my-5 border-l-4 border-brand-lavender pl-4 italic text-slate-600">{withBreaks(lines.map((l) => l.replace(/^> ?/, "")))}</blockquote>;
  return <p className="my-4">{withBreaks(lines)}</p>;
}

function withBreaks(lines: string[]) {
  return lines.map((l, i) => <Fragment key={i}>{i > 0 && <br />}{inline(l)}</Fragment>);
}

const TOKEN = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;

function inline(s: string): ReactNode[] {
  return s.split(TOKEN).filter((p) => p !== "").map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**") && p.length > 4) return <strong key={i} className="font-semibold text-slate-800">{p.slice(2, -2)}</strong>;
    if (p.startsWith("`") && p.endsWith("`") && p.length > 2) return <code key={i} className="rounded bg-slate-100 px-1.5 py-0.5 text-[0.9em]">{p.slice(1, -1)}</code>;
    if (p.startsWith("*") && p.endsWith("*") && p.length > 2) return <em key={i}>{p.slice(1, -1)}</em>;
    const m = p.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (m) {
      const [, label, href] = m;
      const cls = "text-brand-purple font-medium underline decoration-brand-lavender underline-offset-2 hover:text-brand-coral";
      if (/^https?:\/\//i.test(href) || /^mailto:/i.test(href))
        return <a key={i} href={href} target="_blank" rel="noopener noreferrer" className={cls}>{label}</a>;
      if (href.startsWith("/")) return <Link key={i} to={href} className={cls}>{label}</Link>;
      return label; // anything else (e.g. javascript:) is shown as plain text
    }
    return p;
  });
}
