/* Cloudflare Pages Function: GET /blog/:slug  (BRL-59)
   Serves the same app shell as every other route, with this post's title,
   description, Open Graph and Twitter tags, canonical link and Article JSON-LD
   written into the head, so link previews and crawlers that run no JavaScript
   see the essay instead of the home card. An unknown slug gets the untouched
   shell and the app shows "Post not found".
   The post list comes from src/content/blogMeta.ts (no build step involved). */

import { findPost, postHead } from "../../src/lib/seo.ts";

interface Env {
  ASSETS: { fetch: (input: Request | string) => Promise<Response> };
}

interface RewriterElement {
  setAttribute(name: string, value: string): RewriterElement;
  setInnerContent(content: string, options?: { html?: boolean }): RewriterElement;
  append(content: string, options?: { html?: boolean }): RewriterElement;
}

declare const HTMLRewriter: new () => {
  on(selector: string, handlers: { element?: (el: RewriterElement) => void }): InstanceType<typeof HTMLRewriter>;
  transform(response: Response): Response;
};

const escAttr = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const onRequest = async ({
  request,
  env,
  params,
}: {
  request: Request;
  env: Env;
  params: Record<string, string | string[]>;
}) => {
  if (request.method !== "GET" && request.method !== "HEAD") return env.ASSETS.fetch(request);

  // _redirects does not apply to Function requests, so ask for the shell by its real path.
  const shell = await env.ASSETS.fetch(new URL("/", request.url).toString());
  const slug = typeof params.slug === "string" ? params.slug : "";
  const post = findPost(slug);
  const type = shell.headers.get("Content-Type") || "";
  if (!post || !shell.ok || !type.includes("text/html")) {
    return request.method === "HEAD" ? new Response(null, { status: shell.status, headers: shell.headers }) : shell;
  }

  const head = postHead(post);
  let rewriter = new HTMLRewriter().on("title", {
    element: (el) => {
      el.setInnerContent(head.title);
    },
  });
  for (const [name, content] of Object.entries(head.name)) {
    rewriter = rewriter.on(`meta[name="${name}"]`, {
      element: (el) => {
        el.setAttribute("content", content);
      },
    });
  }
  for (const [property, content] of Object.entries(head.property)) {
    rewriter = rewriter.on(`meta[property="${property}"]`, {
      element: (el) => {
        el.setAttribute("content", content);
      },
    });
  }
  rewriter = rewriter.on("head", {
    element: (el) => {
      el.append(
        `<link rel="canonical" href="${escAttr(head.canonical)}" />\n` +
          `    <script type="application/ld+json">${head.jsonLd}</script>\n  `,
        { html: true },
      );
    },
  });

  const rewritten = rewriter.transform(shell);
  const headers = new Headers(rewritten.headers);
  // The body no longer matches the shell, so its validators must not be reused.
  headers.delete("ETag");
  headers.delete("Content-Length");
  return new Response(request.method === "HEAD" ? null : rewritten.body, { status: 200, headers });
};
