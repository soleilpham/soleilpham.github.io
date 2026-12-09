/**
 * Typed data layer — imports from app/portfolio/ and re-exports with types.
 * To update website content, edit the corresponding file in app/portfolio/.
 * To add blog posts, see app/blog/index.ts.
 */
import rawProfile     from "./portfolio/profile.json";
import rawHome        from "./portfolio/home.json";
import rawProjects    from "./portfolio/projects.json";
import rawPublication from "./portfolio/publication.json";
import rawResearch    from "./portfolio/research.json";

// ─── Types ─────────────────────────────────────────────────────────────────

export type ProfileLink = {
  label: string;
  sub: string;
  href: string;
  icon: "github" | "linkedin" | "email" | "cv" | "leetcode" | "devpost";
};

export type Profile = {
  displayName: string;
  fullName: string;
  photo: string;
  titles: string[];
  university: string;
  location: string;
  links: ProfileLink[];
};

export type Stat = {
  value: string;
  label: string;
};

export type Project = {
  title: string;
  /** Filter chips on the Projects page, e.g. ["AI/ML", "Hackathon"] */
  categories?: string[];
  /** Start – end, e.g. "Sep 2024 – Present" */
  date?: string;
  /** Shown in "Featured Projects" on the home page */
  featured?: boolean;
  desc: string;
  tags: string[];
  github?: string;
  githubPrivate?: boolean;
  githubBackend?: string;
  githubFrontend?: string;
  live?: string;
  devpost?: string;
  youtube?: string;
  /** itch.io game page */
  itch?: string;
  /** Thumbnail in /public, e.g. "projects/site-scouter.jpg" */
  image?: string;
};

export type Publication = {
  title: string;
  authors: string;
  conference: string;
  /** URL, "TBA" (shown greyed out, unclickable), or omitted (hidden) */
  paper?: string;
  video?: string;
  code?: string;
  /** id of the related research project (links to /research#id) */
  research?: string;
};

export type Media = { src: string; caption?: string };

export type Research = {
  /** Short id used in links, e.g. /research#dabl */
  id: string;
  title: string;
  lab: string;
  advisor?: string;
  role: string;
  date: string;
  summary: string;
  image?: string;
  imageAlt?: string;
  /** "contain" shows the whole thumbnail (no cropping) */
  imageFit?: "cover" | "contain";
  media?: Media[];
  bullets: string[];
  tags: string[];
  /** Filter chips on the Research page */
  categories?: string[];
};

export type BlogPost = {
  slug: string;
  title: string;
  date: string;
  tags: string[];
  summary: string;
  content: string;
  /** Photos shown in the post, files in /public */
  images?: Media[];
  /** Optional cover image for the blog list */
  cover?: string;
};

// ─── Exports ───────────────────────────────────────────────────────────────

export const profile   = rawProfile   as Profile;
export const home      = rawHome      as { greeting: string; bio: string; stats: Stat[] };
export const projects  = rawProjects  as Project[];
export const research  = rawResearch  as Research[];
const rawPub = rawPublication as { comingSoon: boolean; items: Publication[] };
export const publication = {
  ...rawPub,
  // Items titled "NAME" are placeholders — hidden until the title is final
  items: rawPub.items.filter((p) => p.title !== "NAME"),
};
