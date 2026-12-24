/* Cloudflare Pages Function: GET /rss.xml  (BRL-59)
   One item per blog post, newest first, built from src/content/blogMeta.ts. */

import { buildRss } from "../src/lib/seo.ts";

export const onRequestGet = async () =>
  new Response(buildRss(), {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
