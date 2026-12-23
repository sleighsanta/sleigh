import Link from "next/link";
import { Mark } from "@/components/site/Mark";
import { ShareButton } from "@/components/frame/ShareButton";
import { TYPE_MS, TypedAsk } from "@/components/frame/TypedAsk";

/*
 * Every page is one glass panel over the night scene: a top bar (name + section chip left, Share and "New gift" right), the
 * mark, the page's question, an input line that types the visitor's request by itself, the answer in gold, then the tool or
 * the content. `wide` is for tables and two-column tools.
 */
export function Panel({
  eyebrow,
  title,
  ask,
  lede,
  wide = false,
  share = true,
  actions,
  children,
}: {
  eyebrow: string;
  title: React.ReactNode;
  ask?: string;
  lede?: React.ReactNode;
  wide?: boolean;
  /** false on pages whose address can hold a secret (the claim page). */
  share?: boolean;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="kd-stage">
      <article className={`kd-panel ${wide ? "wide" : ""}`} aria-label={eyebrow} data-hero>
        <div className="kd-bar">
          <span className="kd-name">SLEIGH</span>
          <span className="kd-chip">{eyebrow}</span>
          <span className="ml-auto flex items-center gap-2">
            {share ? (
              <span className="hidden sm:inline-flex">
                <ShareButton />
              </span>
            ) : null}
            <Link href="/#journey" className="kd-new" data-testid="panel-new">
              New gift
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M8 3v10M3 8h10" />
              </svg>
            </Link>
          </span>
        </div>
        <div className="kd-head">
          <Mark size={46} />
          <h1 className="kd-q">{title}</h1>
          {ask ? <TypedAsk text={ask} /> : null}
          {lede ? (
            <p className="kd-answer" style={{ ["--ad" as string]: `${(ask?.length ?? 0) * TYPE_MS + 300}ms` }}>
              {lede}
            </p>
          ) : null}
          {actions ? <div className="flex flex-wrap justify-center gap-3">{actions}</div> : null}
        </div>
        {children ? <div className="kd-body">{children}</div> : null}
      </article>
    </div>
  );
}

/** A titled part inside a panel: the gold heading, then the content. */
export function Block({ id, title, eyebrow, children, className = "" }: { id?: string; title: React.ReactNode; eyebrow?: string; tone?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={`kd-block ${className}`} aria-label={eyebrow}>
      <h2 className="kd-h2">{title}</h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
