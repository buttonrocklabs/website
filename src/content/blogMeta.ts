// BRL-59: the post list the Cloudflare Pages Functions can read.
// src/lib/posts.ts loads the markdown through Vite's import.meta.glob, which a
// Function cannot use, so this file repeats each post's frontmatter by hand.
// scripts/seo.test.mjs fails when it and src/content/blog/*.md differ.
// A new post gets an entry here, copied from its frontmatter.

export type BlogMeta = {
  slug: string;
  title: string;
  date: string;
  excerpt: string;
  author: string;
};

export const blogMeta: BlogMeta[] = [
  {
    slug: "not-every-prompt-deserves-the-same-brain",
    title: "Not every prompt deserves the same brain",
    date: "2026-07-09",
    excerpt:
      "Building is cheap now, but intelligence is metered. The new waste is aiming your most expensive brain at work a cheaper one does better. Here is how we triage work by complexity, match the model to the job, and stop paying surgeon prices for box-carrying.",
    author: "Greg Falconer",
  },
  {
    slug: "the-discipline-of-vibe-coding",
    title: "The discipline of vibe coding: when 'any road' stops being free",
    date: "2026-05-26",
    excerpt:
      "Vibe coding collapses the cost of trying things. It does nothing for the cost of not knowing what you're trying to do. Here is the fine print, and the discipline that makes it pay off.",
    author: "Greg Falconer",
  },
  {
    slug: "the-prototype-is-the-product",
    title: "The prototype is the product",
    date: "2026-04-29",
    excerpt:
      "The software development process used to be the bottleneck between an idea and a useful product. Not anymore. Here's what that means for anyone trying to turn what's in their head into something real, and the new bottlenecks waiting on the other side.",
    author: "Greg Falconer",
  },
];
