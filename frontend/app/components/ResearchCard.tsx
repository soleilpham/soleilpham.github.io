import type { CardNav } from "./useCardNav";
import { cn } from "../styles";
import type { Research } from "../data";
import { Media } from "./Media";
import { DetailCard } from "./DetailCard";
import { TagMuted } from "./Tags";
import { Flower } from "./Flower";

/** compact: home-page variant — title and date only; full text lives in the popup. */
export function ResearchCard({ item: r, index = 0, nav, compact = false }: { item: Research; index?: number; nav?: CardNav; compact?: boolean }) {
  const meta = (
    <>
      <span className={`block ${cn.mutedText}`}>{r.lab} · {r.date}</span>
      <span className="block text-sm font-semibold text-brand-purple mt-0.5">
        {r.role}{r.advisor ? ` · Advisor: ${r.advisor}` : ""}
      </span>
    </>
  );
  const tags = (
    <span className={cn.itemTags}>
      {r.tags.map((t) => <TagMuted key={t}>{t}</TagMuted>)}
    </span>
  );

  return (
    <DetailCard
      nav={nav}
      label={r.title}
      image={r.image}
      imageAlt={r.imageAlt}
      imageFit={r.imageFit}
      style={{ animationDelay: `${index * 60}ms` }}
      summary={
        <>
          <span className={`block ${cn.cardTitle}`}>{r.title}</span>
          <span className={`block ${cn.mutedText} ${compact ? "" : "mb-2"}`}>{r.lab} · {r.date}</span>
          {!compact && (
            <>
              <span className="block text-sm text-slate-600 leading-relaxed mb-3">{r.summary}</span>
              <span className={cn.itemTags}>
                {r.tags.slice(0, 3).map((t) => <TagMuted key={t}>{t}</TagMuted>)}
              </span>
            </>
          )}
        </>
      }
      details={
        <>
          <h2 className={cn.itemTitle}>{r.title}</h2>
          <div className="mb-4">{meta}</div>
          <p className={`${cn.itemBody} mb-4`}>{r.summary}</p>
          <ul className="space-y-2 mb-5">
            {r.bullets.map((b) => (
              <li key={b} className="flex gap-2 text-base text-slate-600 leading-relaxed">
                <Flower size={13} className="shrink-0 mt-[0.45rem]" />
                <span>{b}</span>
              </li>
            ))}
          </ul>
          {r.media && r.media.length > 0 && (
            <div className="grid gap-4 mb-5">
              {r.media.map((m) => (
                <figure key={m.src}>
                  <Media src={m.src} alt={m.caption ?? ""} className="w-full rounded-xl border border-brand-lavender/40 overflow-hidden" />
                </figure>
              ))}
            </div>
          )}
          {tags}
        </>
      }
    />
  );
}
