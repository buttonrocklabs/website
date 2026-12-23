import { useEffect } from "react";
import { Link } from "react-router-dom";
import { BlogNav, BlogFooter } from "@/pages/BlogIndex";

export default function NotFound() {
  useEffect(() => {
    window.scrollTo(0, 0);
    const prevTitle = document.title;
    document.title = "Page not found | Button Rock Labs";
    // Pages serves the app shell with a 200 here, so keep bad URLs out of search.
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.appendChild(robots);
    return () => {
      document.title = prevTitle;
      robots.remove();
    };
  }, []);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <BlogNav />
      <main className="flex-1 pt-40 pb-32">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <p className="text-[12px] font-semibold text-primary uppercase tracking-widest mb-4">404</p>
          <h1 className="text-3xl md:text-4xl font-bold mb-6" style={{ fontFamily: "var(--font-display)" }}>
            That page isn't here.
          </h1>
          <p className="text-muted-foreground mb-8">The link may be old, or the address has a typo.</p>
          <Link
            to="/"
            className="inline-flex items-center justify-center h-12 px-6 rounded-full bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 transition-opacity"
          >
            Back to home
          </Link>
        </div>
      </main>
      <BlogFooter />
    </div>
  );
}
