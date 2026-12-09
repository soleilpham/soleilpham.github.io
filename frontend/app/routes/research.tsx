import type { Route } from "./+types/research";
import { PageWrapper, SectionHeader, ResearchCard, useCardNav, FilterBar, useFilteredList, Masonry } from "../components/ui";
import { cn } from "../styles";
import { useLocation } from "react-router";
import { research } from "../data";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Research — Soleil Pham" }];
}

export default function ResearchPage() {
  // /research#dabl opens that project's popup directly
  const { hash } = useLocation();
  const f = useFilteredList(research);
  const linked = f.visible.findIndex((r) => `#${r.id}` === hash);
  const nav = useCardNav(f.visible.length, linked >= 0 ? linked : null);
  return (
    <PageWrapper>
      <SectionHeader label="Research" title="What I'm Working On" />
      <p className={`${cn.bodyText} max-w-2xl -mt-4 mb-8`}>
        I'm interested in intelligent physical systems, from wearables to robots, that learn from
        limited sensor data to adapt the support they give as people's needs and physical abilities change.
      </p>
      <FilterBar {...f} count={f.visible.length} />
      <Masonry key={f.category + f.order}>
        {f.visible.map((r, i) => <ResearchCard key={r.title} item={r} index={i} nav={nav(i)} />)}
      </Masonry>
    </PageWrapper>
  );
}
