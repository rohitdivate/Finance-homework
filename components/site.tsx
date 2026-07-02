import Link from "next/link";
import { cn } from "@/lib/utils";

/** Meridian wordmark — a horizon line over a serif wordmark. */
export function Logo({ className, mark = true }: { className?: string; mark?: boolean }) {
  return (
    <Link href="/" className={cn("inline-flex items-center gap-2.5 group", className)} aria-label="Meridian home">
      {mark && (
        <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden className="shrink-0">
          <circle cx="11" cy="11" r="10" stroke="currentColor" strokeWidth="1.4" className="text-accent" />
          <path d="M2 13.5h18" stroke="currentColor" strokeWidth="1.4" className="text-accent" />
          <circle cx="11" cy="13.5" r="2.4" fill="currentColor" className="text-accent" />
        </svg>
      )}
      <span className="font-display text-[1.28rem] leading-none tracking-tight">Meridian</span>
    </Link>
  );
}

export function Container({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-6xl px-5 sm:px-8", className)}>{children}</div>;
}

type ButtonProps = {
  href?: string;
  children: React.ReactNode;
  variant?: "primary" | "ghost" | "outline";
  size?: "md" | "lg";
  className?: string;
} & React.ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({ href, children, variant = "primary", size = "md", className, ...rest }: ButtonProps) {
  const base = cn(
    "inline-flex items-center justify-center gap-2 rounded-[var(--radius)] font-medium transition-[background-color,transform,box-shadow] duration-150 disabled:opacity-50 disabled:pointer-events-none motion-safe:active:scale-[0.98]",
    size === "lg" ? "h-12 px-6 text-[0.98rem]" : "h-10 px-4 text-sm",
    variant === "primary" && "bg-accent text-accent-fg hover:bg-accent-deep shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)]",
    variant === "outline" && "border border-line-strong text-ink hover:bg-surface-2",
    variant === "ghost" && "text-ink-soft hover:text-ink hover:bg-surface-2",
    className,
  );
  if (href) {
    return (
      <Link href={href} className={base}>
        {children}
      </Link>
    );
  }
  return (
    <button className={base} {...rest}>
      {children}
    </button>
  );
}

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("rounded-[var(--radius-lg)] border border-line bg-surface shadow-[var(--shadow-sm)]", className)}>
      {children}
    </div>
  );
}

export function Badge({ children, tone = "neutral", className }: { children: React.ReactNode; tone?: "neutral" | "accent" | "warn"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        tone === "neutral" && "border-line-strong text-ink-soft bg-surface-2",
        tone === "accent" && "border-accent/30 text-accent bg-accent/8",
        tone === "warn" && "border-warn/30 text-warn bg-warn/8",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="font-mono text-xs uppercase tracking-[0.18em] text-muted">{children}</div>
  );
}

export function SiteHeader({ cta = true }: { cta?: boolean }) {
  return (
    <header className="border-b border-line bg-paper/80 backdrop-blur sticky top-0 z-40">
      <Container className="flex h-16 items-center justify-between">
        <Logo />
        <nav className="flex items-center gap-1 sm:gap-2">
          <Button href="/sample" variant="ghost">
            Try a sample
          </Button>
          {cta && (
            <Button href="/apply" variant="primary">
              Begin assessment
            </Button>
          )}
        </nav>
      </Container>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line">
      <Container className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 py-8 text-sm text-muted">
        <div className="flex items-center gap-2">
          <Logo />
          <span className="ml-2">· a fictional fintech, for assessment purposes</span>
        </div>
        <div className="font-mono text-xs">Strategic Finance · Director assessment</div>
      </Container>
    </footer>
  );
}
