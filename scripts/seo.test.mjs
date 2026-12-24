// BRL-59: per-post SEO plumbing. Needs Node 22.18 or later (it imports .ts directly).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { blogMeta } from "../src/content/blogMeta.ts";
import {
  buildRss,
  buildSitemap,
  findPost,
  postHead,
  articleJsonLd,
  escapeXml,
  SITE_DESCRIPTION,
} from "../src/lib/seo.ts";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

// Same rules as parseFrontmatter and the defaults in src/lib/posts.ts.
function frontmatter(file) {
  const raw = read(`src/content/blog/${file}`);
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  const meta = {};
  for (const line of (match ? match[1] : "").split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    let val = line.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
    meta[line.slice(0, idx).trim()] = val;
  }
  const slug = meta.slug || file.replace(/\.md$/, "");
  return {
    slug,
    title: meta.title || slug,
    date: meta.date || "",
    excerpt: meta.excerpt || "",
    author: meta.author || "Greg Falconer",
  };
}

const bySlug = (a, b) => a.slug.localeCompare(b.slug);

test("blogMeta.ts matches the frontmatter of every post", () => {
  const fromMarkdown = readdirSync(new URL("src/content/blog/", root))
    .filter((f) => f.endsWith(".md"))
    .map(frontmatter)
    .sort(bySlug);
  const fromMeta = blogMeta
    .map(({ slug, title, date, excerpt, author }) => ({ slug, title, date, excerpt, author }))
    .sort(bySlug);
  assert.ok(fromMarkdown.length > 0);
  assert.deepEqual(
    fromMeta,
    fromMarkdown,
    "src/content/blogMeta.ts and src/content/blog/*.md differ; copy the post's frontmatter into blogMeta.ts",
  );
  assert.equal(new Set(blogMeta.map((p) => p.slug)).size, blogMeta.length, "duplicate slug in blogMeta.ts");
  for (const p of blogMeta) {
    assert.match(p.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.match(p.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(p.title && p.excerpt && p.author);
  }
});

const tricky = [
  { slug: "older", title: "Older", date: "2026-04-29", excerpt: "First.", author: "Greg Falconer" },
  {
    slug: "newer",
    title: `A & B: </script> "quoted" <tags>`,
    date: "2026-07-09",
    excerpt: "It's 5 > 4 & 3 < 4",
    author: "Greg Falconer",
  },
];

test("post head values carry the post, with JSON-LD safe inside a script element", () => {
  const head = postHead(tricky[1]);
  assert.equal(head.title, `${tricky[1].title} | Button Rock Labs`);
  assert.equal(head.canonical, "https://buttonrocklabs.com/blog/newer");
  assert.equal(head.name.description, tricky[1].excerpt);
  assert.equal(head.name["twitter:title"], tricky[1].title);
  assert.equal(head.name["twitter:description"], tricky[1].excerpt);
  assert.equal(head.property["og:title"], tricky[1].title);
  assert.equal(head.property["og:description"], tricky[1].excerpt);
  assert.equal(head.property["og:type"], "article");
  assert.equal(head.property["og:url"], head.canonical);
  assert.doesNotMatch(head.jsonLd, /</);
  const data = JSON.parse(head.jsonLd);
  assert.deepEqual(data, articleJsonLd(tricky[1]));
  assert.equal(data["@context"], "https://schema.org");
  assert.equal(data["@type"], "Article");
  assert.equal(data.headline, tricky[1].title);
  assert.equal(data.datePublished, "2026-07-09");
  assert.deepEqual(data.author, { "@type": "Person", name: "Greg Falconer" });
  assert.equal(data.mainEntityOfPage, head.canonical);
  assert.match(data.image, /^https:\/\/buttonrocklabs\.com\/og-image\.png/);
});

test("findPost knows every real post and nothing else", () => {
  for (const p of blogMeta) assert.equal(findPost(p.slug)?.title, p.title);
  assert.equal(findPost("no-such-post"), undefined);
  assert.equal(findPost(""), undefined);
});

test("rss has one escaped item per post, newest first", () => {
  const feed = buildRss(tricky);
  assert.ok(feed.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"'));
  assert.equal(feed.match(/<item>/g).length, 2);
  assert.ok(feed.indexOf("/blog/newer") < feed.indexOf("/blog/older"));
  assert.ok(feed.includes("<title>A &amp; B: &lt;/script&gt; &quot;quoted&quot; &lt;tags&gt;</title>"));
  assert.ok(feed.includes("<description>It&#39;s 5 &gt; 4 &amp; 3 &lt; 4</description>"));
  assert.ok(feed.includes("<link>https://buttonrocklabs.com/blog/newer</link>"));
  assert.ok(feed.includes('<guid isPermaLink="true">https://buttonrocklabs.com/blog/newer</guid>'));
  assert.ok(feed.includes("<pubDate>Thu, 09 Jul 2026 00:00:00 GMT</pubDate>"));
  assert.ok(feed.includes(`<description>${escapeXml(SITE_DESCRIPTION)}</description>`));
  assert.doesNotMatch(feed, /<\/script>/);

  const real = buildRss();
  assert.equal(real.match(/<item>/g).length, blogMeta.length);
  const dates = [...real.matchAll(/<pubDate>([^<]+)<\/pubDate>/g)].map((m) => Date.parse(m[1]));
  assert.deepEqual(dates, [...dates].sort((a, b) => b - a));
});

test("sitemap lists the public routes and every post, escaped", () => {
  const map = buildSitemap([{ ...tricky[0], slug: "a&b" }]);
  assert.ok(map.includes("<loc>https://buttonrocklabs.com/blog/a&amp;b</loc>"));

  const real = buildSitemap();
  const locs = [...real.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(locs.slice(0, 5), [
    "https://buttonrocklabs.com/",
    "https://buttonrocklabs.com/start",
    "https://buttonrocklabs.com/blog",
    "https://buttonrocklabs.com/privacy",
    "https://buttonrocklabs.com/terms",
  ]);
  assert.equal(locs.length, 5 + blogMeta.length);
  for (const p of blogMeta) assert.ok(locs.includes(`https://buttonrocklabs.com/blog/${p.slug}`));
  assert.doesNotMatch(real, /pages\.dev|:slug|\.html/);
});

test("the shell and robots.txt point at the feed and the sitemap", () => {
  const shell = read("index.html");
  assert.match(shell, /<link rel="alternate" type="application\/rss\+xml"[^>]*href="\/rss\.xml"/);
  assert.equal(shell.match(/<title>/g).length, 1);
  assert.ok(shell.includes(`<meta name="description" content="${SITE_DESCRIPTION}" />`));
  // Every tag the Function rewrites exists exactly once in the shell.
  for (const sel of ['name="description"', 'name="twitter:title"', 'name="twitter:description"',
    'property="og:title"', 'property="og:description"', 'property="og:type"', 'property="og:url"']) {
    assert.equal(shell.split(`<meta ${sel}`).length - 1, 1, `${sel} should appear once in index.html`);
  }
  assert.doesNotMatch(shell, /rel="canonical"/);
  assert.match(read("public/robots.txt"), /^Sitemap: https:\/\/buttonrocklabs\.com\/sitemap\.xml$/m);
});
