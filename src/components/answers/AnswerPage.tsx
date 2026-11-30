import { ArrowRight, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Eyebrow, Panel } from "@/components/Panel";
import { bindNumbers } from "@/lib/nbsp";
import { cn } from "@/lib/utils";

/*
 * Building blocks for the answer pages (/mzda/45000, /duchod/rocnik/1975, …).
 * Plain server-rendered markup: Czech only, no state, no calculator.
 * Hand-written strings pass through bindNumbers so figures never wrap.
 */

const LINK =
  "rounded-sm text-primary-deep underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/** Visible breadcrumb; the same items feed breadcrumbLd. The last item is the current page. */
export function Breadcrumb({ items }: { items: { name: string; path: string }[] }) {
  return (
    <nav aria-label="Drobečková navigace" className="text-sm text-muted-foreground">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={item.path} className="flex items-center gap-1.5">
              {last ? (
                <span aria-current="page" className="text-foreground">
                  {bindNumbers(item.name)}
                </span>
              ) : (
                <>
                  <a href={item.path} className={LINK}>
                    {bindNumbers(item.name)}
                  </a>
                  <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** The ink headline panel: the question as h1, the one-sentence answer, its assumptions, a way into the calculator. */
export function AnswerHero({
  h1,
  sentence,
  note,
  cta,
  eyebrow,
}: {
  h1: string;
  sentence: string;
  note?: string;
  cta: { href: string; label: string };
  eyebrow?: string;
}) {
  return (
    <Panel variant="hero">
      {eyebrow && <Eyebrow onInk>{eyebrow}</Eyebrow>}
      <h1
        className={cn(
          "font-display text-2xl font-semibold tracking-tight sm:text-3xl",
          eyebrow && "mt-3",
        )}
      >
        {bindNumbers(h1)}
      </h1>
      <p className="mt-4 max-w-2xl text-xl font-semibold leading-snug tracking-tight sm:text-2xl">
        {bindNumbers(sentence)}
      </p>
      {note && (
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted">{bindNumbers(note)}</p>
      )}
      {/* Plain <a>: the calculator reads its query string on load. */}
      <a
        href={cta.href}
        className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-ink-foreground px-5 text-sm font-semibold text-ink transition-colors hover:bg-ink-foreground/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink-accent focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
      >
        {cta.label}
        <ArrowRight className="size-4" aria-hidden="true" />
      </a>
    </Panel>
  );
}

export type DataRow = { key: string; cells: ReactNode[]; strong?: boolean | undefined };

/**
 * A card with one table. The first column is a label, the rest are right-aligned figures.
 * The table scrolls inside its own container on narrow screens.
 */
export function DataTable({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: string[];
  rows: DataRow[];
}) {
  return (
    <Panel>
      <div className="-mx-2 overflow-x-auto px-2">
        <table className="tnum w-full text-sm">
          <caption className="mb-4 text-left font-display text-lg font-semibold tracking-tight text-foreground">
            {bindNumbers(caption)}
          </caption>
          <thead>
            <tr className="border-b border-border text-xs text-muted-foreground">
              {head.map((h, i) => (
                <th
                  key={h}
                  scope="col"
                  className={cn(
                    "pb-2 font-medium",
                    i === 0 ? "pr-4 text-left" : "whitespace-nowrap pl-4 text-right",
                  )}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={row.key} className={row.strong ? "font-semibold" : undefined}>
                {row.cells.map((cell, i) =>
                  i === 0 ? (
                    <th
                      key={i}
                      scope="row"
                      className={cn(
                        "py-2 pr-4 text-left",
                        row.strong ? "font-semibold" : "font-normal text-muted-foreground",
                      )}
                    >
                      {cell}
                    </th>
                  ) : (
                    <td key={i} className="whitespace-nowrap py-2 pl-4 text-right">
                      {cell}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

/** FAQ in plain markup. Questions must match the page's faqLd. */
export function FaqList({ faq }: { faq: { q: string; a: string }[] }) {
  return (
    <section className="border-t border-border pt-10 text-sm leading-relaxed text-muted-foreground">
      <h2 className="text-lg font-semibold tracking-tight text-foreground">Časté otázky</h2>
      <dl className="mt-3 space-y-4">
        {faq.map(({ q, a }) => (
          <div key={q}>
            <dt className="font-medium text-foreground">{bindNumbers(q)}</dt>
            <dd className="mt-1">{bindNumbers(a)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** A titled row of pill links to sibling answer pages; the current page is shown but not linked. */
export function LinkRow({
  title,
  links,
  children,
}: {
  title: string;
  links: { label: string; href: string; current?: boolean }[];
  children?: ReactNode;
}) {
  const pill =
    "inline-flex h-9 items-center rounded-full border px-3.5 text-sm tnum whitespace-nowrap transition-colors";
  return (
    <section>
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {links.map((l) => (
          <li key={l.href}>
            {l.current ? (
              <span
                aria-current="page"
                className={cn(
                  pill,
                  "border-transparent bg-accent-soft font-semibold text-primary-deep",
                )}
              >
                {bindNumbers(l.label)}
              </span>
            ) : (
              <a
                href={l.href}
                className={cn(
                  pill,
                  "border-border bg-card text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                )}
              >
                {bindNumbers(l.label)}
              </a>
            )}
          </li>
        ))}
      </ul>
      {children && <div className="mt-4 text-sm">{children}</div>}
    </section>
  );
}

/** An inline text link with an arrow, for "see also" lines between sections. */
export function ArrowLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} className={cn(LINK, "inline-flex items-center gap-1.5 font-semibold")}>
      {bindNumbers(children)}
      <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
    </a>
  );
}
