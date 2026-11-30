import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { StatTile } from "@/components/Panel";
import {
  AnswerHero,
  ArrowLink,
  Breadcrumb,
  DataTable,
  FaqList,
  LinkRow,
} from "@/components/answers/AnswerPage";
import { parseSalaryParam, SALARY_TABLE_PATH, salaryPath } from "@/lib/answerPages";
import { bindNumbers } from "@/lib/nbsp";
import { formatCzk } from "@/lib/salary";
import { NOTE_TEXT, salaryAnswer, type SalaryAnswer } from "@/lib/salaryAnswer";
import { breadcrumbLd, canonical, faqLd } from "@/lib/seo";

// The trailing underscore keeps this route out of /mzda, which stays the calculator.
export const Route = createFileRoute("/mzda_/$gross")({
  loader: ({ params }) => {
    const p = parseSalaryParam(params.gross);
    if (p.kind === "redirect") {
      throw redirect({ href: `/mzda?gross=${p.gross}`, statusCode: 302 });
    }
    if (p.kind === "notFound") throw notFound();
    return salaryAnswer(p.gross);
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const a = loaderData;
    const path = salaryPath(a.gross);
    return {
      meta: [
        { title: a.title },
        { name: "description", content: a.description },
        { property: "og:title", content: a.title },
        { property: "og:description", content: a.description },
        { property: "og:type", content: "article" },
        canonical(path).meta,
      ],
      scripts: [faqLd(a.faq), breadcrumbLd(crumbs(a))],
      links: [canonical(path).link],
    };
  },
  component: SalaryAnswerPage,
});

function crumbs(a: SalaryAnswer) {
  return [
    { name: "Kalkulačka čisté mzdy", path: "/mzda" },
    { name: formatCzk(a.gross), path: salaryPath(a.gross) },
  ];
}

const KIDS_LABEL = ["Bez dětí", "1 dítě", "2 děti", "3 děti", "4 děti"];

const pct = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1 });

function SalaryAnswerPage() {
  const a = Route.useLoaderData();

  const similar = [...a.neighbours, { gross: a.gross, path: salaryPath(a.gross) }]
    .sort((x, y) => x.gross - y.gross)
    .map((n) => ({ label: formatCzk(n.gross), href: n.path, current: n.gross === a.gross }));

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <Breadcrumb items={crumbs(a)} />

      <AnswerHero
        eyebrow="Čistá mzda"
        h1={a.h1}
        sentence={a.answerSentence}
        note={a.assumptions}
        cta={{ href: a.calculatorHref, label: "Upravit v kalkulačce" }}
      />

      <DataTable
        caption="Rozpis"
        head={["Položka", "Měsíčně"]}
        rows={a.rows.map((r) => ({
          key: r.label,
          cells: [r.label, formatCzk(r.value)],
          strong: r.strong,
        }))}
      />

      <DataTable
        caption="Čistá mzda s dětmi"
        head={["Počet dětí", "Čistá mzda"]}
        rows={a.byKids.map((k) => ({
          key: String(k.kids),
          cells: [KIDS_LABEL[k.kids] ?? `${k.kids} dětí`, formatCzk(k.net)],
        }))}
      />
      <p className="-mt-4 text-sm leading-relaxed text-muted-foreground">{a.childBenefitSentence}</p>

      <div className="grid gap-4 sm:grid-cols-2">
        <StatTile label="Náklady zaměstnavatele" value={formatCzk(a.employerCost)} />
        <StatTile label="Čistého za rok" value={formatCzk(a.yearlyNet)} />
        <StatTile label="Z další tisícovky hrubého zůstane" value={formatCzk(a.marginalNet)} />
        <StatTile
          label="Odvody a daň z hrubé mzdy"
          value={bindNumbers(`${pct.format(a.deductionPct)} %`)}
        />
      </div>

      <p className="text-sm leading-relaxed text-muted-foreground">{a.averageWageSentence}</p>

      {a.notes.length > 0 && (
        <ul className="space-y-2 text-sm leading-relaxed text-muted-foreground">
          {a.notes.map((n) => (
            <li key={n}>{bindNumbers(NOTE_TEXT[n])}</li>
          ))}
        </ul>
      )}

      <LinkRow title="Podobné mzdy" links={similar}>
        <ArrowLink href={SALARY_TABLE_PATH}>Všechny mzdy v tabulce</ArrowLink>
      </LinkRow>

      <p className="text-sm">
        <ArrowLink href="/duchod">Spočítejte si, jaký důchod z takové mzdy vyjde</ArrowLink>
      </p>

      <FaqList faq={a.faq} />
    </div>
  );
}
