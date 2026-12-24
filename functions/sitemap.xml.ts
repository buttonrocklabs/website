/* Cloudflare Pages Function: GET /sitemap.xml  (BRL-59)
   The public routes plus every blog post, built from src/content/blogMeta.ts. */

import { buildSitemap } from "../src/lib/seo.ts";

export const onRequestGet = async () =>
  new Response(buildSitemap(), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
