import Link from "next/link";
import { site } from "@/lib/site";
import { GitHubIcon } from "./icons";
import ThemeToggle from "./ThemeToggle";

export default function Nav() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-md">
      <nav aria-label="Main" className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-6 py-4">
        <Link href="/" className="font-mono text-sm font-medium tracking-tight transition-colors hover:text-accent">
          Number Theory Calculator
        </Link>

        <div className="flex items-center gap-1">
          <a
            href={site.repo}
            target="_blank"
            rel="noreferrer noopener"
            aria-label="Source code on GitHub"
            className="rounded-md p-2 text-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <GitHubIcon className="size-4" />
          </a>
          <ThemeToggle />
        </div>
      </nav>
    </header>
  );
}
