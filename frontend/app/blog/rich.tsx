import { Fragment, createContext, useContext, type ReactNode } from "react";
import { Link } from "react-router";
import type { BlogReference, RichNode } from "./types";

/** Text colors the editor offers: the site palette. Anything else is ignored when rendering. */
export const TEXT_COLORS = [
  { name: "Purple", value: "#5B5F97" },
  { name: "Coral", value: "#FF6B6C" },
  { name: "Amber", value: "#FFC145" },
  { name: "Lavender", value: "#B8B8D1" },
] as const;
const ALLOWED_COLORS = new Set(TEXT_COLORS.map((c) => c.value.toLowerCase()));

/** References of the post being rendered, so [n] citations can number and link themselves. */
export const RefsContext = createContext<BlogReference[]>([]);

export function citeNumber(refs: BlogReference[], id: unknown) {
  const i = refs.findIndex((r) => r.id === id);
  return i < 0 ? null : i + 1;
}

/** Renders saved rich text as React elements (never raw HTML). Styling: `.rich` in app.css. */
export function RichText({ doc }: { doc: RichNode }) {
  return <>{renderChildren(doc)}</>;
}

function renderChildren(n: RichNode): ReactNode {
  return n.content?.map((c, i) => <Fragment key={i}>{renderNode(c)}</Fragment>);
}

function renderNode(n: RichNode): ReactNode {
  switch (n.type) {
    case "paragraph": return <p>{renderChildren(n)}</p>;
    case "heading": return n.attrs?.level === 3 ? <h3>{renderChildren(n)}</h3> : <h2>{renderChildren(n)}</h2>;
    case "bulletList": return <ul>{renderChildren(n)}</ul>;
    case "orderedList": return <ol start={typeof n.attrs?.start === "number" && n.attrs.start !== 1 ? n.attrs.start : undefined}>{renderChildren(n)}</ol>;
    case "listItem": return <li>{renderChildren(n)}</li>;
    case "blockquote": return <blockquote>{renderChildren(n)}</blockquote>;
    case "hardBreak": return <br />;
    case "citation": return <Citation id={n.attrs?.ref} />;
    case "text": return renderText(n);
    default: return renderChildren(n);
  }
}

function Citation({ id }: { id: unknown }) {
  const refs = useContext(RefsContext);
  const num = citeNumber(refs, id);
  if (num === null) return null;
  return <sup className="cite"><a href={`#ref-${refs[num - 1].id}`} aria-label={`Reference ${num}`}>[{num}]</a></sup>;
}

export function safeHref(href: unknown): string | null {
  if (typeof href !== "string") return null;
  const h = href.trim();
  if (/^https?:\/\//i.test(h) || /^mailto:/i.test(h) || h.startsWith("/") || h.startsWith("#")) return h;
  return null;
}

function renderText(n: RichNode): ReactNode {
  let out: ReactNode = n.text ?? "";
  for (const m of n.marks ?? []) {
    switch (m.type) {
      case "bold": out = <strong>{out}</strong>; break;
      case "italic": out = <em>{out}</em>; break;
      case "underline": out = <u>{out}</u>; break;
      case "highlight": out = <mark>{out}</mark>; break;
      case "textStyle": {
        const c = String(m.attrs?.color ?? "").toLowerCase();
        if (ALLOWED_COLORS.has(c)) out = <span style={{ color: c }}>{out}</span>;
        break;
      }
      case "link": {
        const href = safeHref(m.attrs?.href);
        if (!href) break;
        out = href.startsWith("/")
          ? <Link to={href}>{out}</Link>
          : <a href={href} target={href.startsWith("#") ? undefined : "_blank"} rel="noopener noreferrer">{out}</a>;
        break;
      }
    }
  }
  return out;
}
