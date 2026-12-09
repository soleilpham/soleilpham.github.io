import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

export default [
  layout("routes/_layout.tsx", [
    index("routes/home.tsx"),
    route("research",    "routes/research.tsx"),
    route("projects",    "routes/projects.tsx"),
    route("publication", "routes/publication.tsx"),
    route("cv",          "routes/cv.tsx"),
    route("blog",        "routes/blog.tsx"),
    route("blog/:slug",  "routes/blog.$slug.tsx"),
  ]),
  // Full-width editor, outside the profile layout. Not linked from the site.
  route("blog-maker", "routes/blog-maker.tsx"),
] satisfies RouteConfig;
