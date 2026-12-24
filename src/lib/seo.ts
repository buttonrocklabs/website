// BRL-59: pure helpers behind the per-post head tags, /rss.xml and /sitemap.xml.
// Used by the Pages Functions in functions/, by BlogPost.tsx (tab title) and by
// scripts/seo.test.mjs. No DOM, no Vite APIs: node loads this file directly, so
// the import below keeps its .ts extension.
import { blogMeta } from "../content/blogMeta.ts";
import type { BlogMeta } from "../content/blogMeta.ts";

export const SITE_ORIGIN = "https://buttonrocklabs.com";
export const SITE_NAME = "Button Rock Labs";
// Same sentence as the meta description in index.html.
export const SITE_DESCRIPTION =
  "Button Rock Labs is a Colorado product studio building community platforms, decision tools, and custom business software, where the value we create sets the price.";
export const OG_IMAGE = `${SITE_ORIGIN}/og-image.png?v=3`;
export const STATIC_PATHS = ["/", "/start", "/blog", "/privacy", "/terms"];

export function sortedPosts(posts: BlogMeta[] = blogMeta): BlogMeta[] {
  return [...posts].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.slug.localeCompare(b.slug)));
}

export function findPost(slug: string, posts: BlogMeta[] = blogMeta): BlogMeta | undefined {
  return posts.find((p) => p.slug === slug);
}

export function postUrl(slug: string): string {
  return `${SITE_ORIGIN}/blog/${slug}`;
}

export function pageTitle(title: string): string {
  return `${title} | ${SITE_NAME}`;
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type PostHead = {
  title: string;
  canonical: string;
  /** meta[name=...] content values */
  name: Record<string, string>;
  /** meta[property=...] content values */
  property: Record<string, string>;
  /** Article JSON-LD, serialized and safe to place inside a script element */
  jsonLd: string;
};

export function articleJsonLd(post: BlogMeta): Record<string, unknown> {
  const url = postUrl(post.slug);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    datePublished: post.date,
    author: { "@type": "Person", name: post.author },
    publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_ORIGIN },
    image: OG_IMAGE,
    url,
    mainEntityOfPage: url,
  };
}

export function postHead(post: BlogMeta): PostHead {
  const url = postUrl(post.slug);
  return {
    title: pageTitle(post.title),
    canonical: url,
    name: {
      description: post.excerpt,
      "twitter:title": post.title,
      "twitter:description": post.excerpt,
    },
    property: {
      "og:title": post.title,
      "og:description": post.excerpt,
      "og:type": "article",
      "og:url": url,
    },
    // "<" is escaped so a title can never close the script element.
    jsonLd: JSON.stringify(articleJsonLd(post)).replace(/</g, "\\u003c"),
  };
}

const XML_DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>\n';

function rssDate(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? "" : d.toUTCString();
}

export function buildRss(posts: BlogMeta[] = blogMeta): string {
  const items = sortedPosts(posts)
    .map((post) => {
      const url = escapeXml(postUrl(post.slug));
      return [
        "    <item>",
        `      <title>${escapeXml(post.title)}</title>`,
        `      <link>${url}</link>`,
        `      <guid isPermaLink="true">${url}</guid>`,
        `      <pubDate>${rssDate(post.date)}</pubDate>`,
        `      <description>${escapeXml(post.excerpt)}</description>`,
        "    </item>",
      ].join("\n");
    })
    .join("\n");
  return (
    XML_DECLARATION +
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n' +
    "  <channel>\n" +
    `    <title>${escapeXml(SITE_NAME)}</title>\n` +
    `    <link>${SITE_ORIGIN}/blog</link>\n` +
    `    <description>${escapeXml(SITE_DESCRIPTION)}</description>\n` +
    "    <language>en-us</language>\n" +
    `    <atom:link href="${SITE_ORIGIN}/rss.xml" rel="self" type="application/rss+xml" />\n` +
    (items ? items + "\n" : "") +
    "  </channel>\n" +
    "</rss>\n"
  );
}

export function buildSitemap(posts: BlogMeta[] = blogMeta): string {
  const entries = [
    ...STATIC_PATHS.map((path) => ({ loc: path === "/" ? `${SITE_ORIGIN}/` : SITE_ORIGIN + path, lastmod: "" })),
    ...sortedPosts(posts).map((post) => ({ loc: postUrl(post.slug), lastmod: post.date })),
  ];
  return (
    XML_DECLARATION +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    entries
      .map(
        (e) =>
          `  <url><loc>${escapeXml(e.loc)}</loc>${e.lastmod ? `<lastmod>${escapeXml(e.lastmod)}</lastmod>` : ""}</url>`,
      )
      .join("\n") +
    "\n</urlset>\n"
  );
}
