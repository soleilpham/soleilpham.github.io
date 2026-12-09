import type { Route } from "./+types/projects";
import { PageWrapper, SectionHeader, ProjectCard, useCardNav, FilterBar, useFilteredList, Masonry } from "../components/ui";
import { cn } from "../styles";
import { projects } from "../data";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Projects — Soleil Pham" }];
}

export default function Projects() {
  const f = useFilteredList(projects);
  const nav = useCardNav(f.visible.length);
  return (
    <PageWrapper>
      <SectionHeader label="Projects" title="Things I've Built" />
      <FilterBar {...f} count={f.visible.length} />
      {/* key: remount the grid when filters change so popups/animations reset cleanly */}
      <Masonry key={f.category + f.order}>
        {f.visible.map((p, i) => <ProjectCard key={p.title} project={p} index={i} nav={nav(i)} />)}
      </Masonry>
    </PageWrapper>
  );
}
