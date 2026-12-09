import type { Route } from "./+types/publication";
import {
  PageWrapper,
  SectionHeader,
  ComingSoon,
  PublicationCard,
  EqualContributionNote,
  useCardNav,
} from "../components/ui";
import { cn } from "../styles";
import { publication } from "../data";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Publications — Soleil Pham" }];
}

export default function Publication() {
  const nav = useCardNav(publication.items.length);
  return (
    <PageWrapper>
      <SectionHeader label="Publications" title="Research & Publications" />

      {publication.comingSoon ? (
        <ComingSoon
          title="Papers Coming Soon"
          message="Research is in active development across three labs at Purdue. Publications will appear here once ready."
        />
      ) : (
        <>
          <div className={cn.cardGrid}>
            {publication.items.map((pub, i) => (
              <PublicationCard key={pub.title} pub={pub} index={i} nav={nav(i)} />
            ))}
          </div>
          <EqualContributionNote pubs={publication.items} />
        </>
      )}
    </PageWrapper>
  );
}
