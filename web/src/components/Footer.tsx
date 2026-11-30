import { site } from "@/lib/site";

export default function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-6 py-8">
        <p className="font-mono text-xs text-muted">
          © {new Date().getFullYear()} {site.author}
        </p>
        <a
          href={site.repo}
          target="_blank"
          rel="noreferrer noopener"
          className="font-mono text-xs text-muted transition-colors hover:text-foreground"
        >
          Python + TypeScript · Source on GitHub
        </a>
      </div>
    </footer>
  );
}
