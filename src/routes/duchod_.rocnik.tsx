import { createFileRoute } from "@tanstack/react-router";
import { Breadcrumb, DataTable } from "@/components/answers/AnswerPage";
import { BIRTH_YEAR_TABLE_PATH, BIRTH_YEARS } from "@/lib/answerPages";
import { bindNumbers } from "@/lib/nbsp";
import { birthYearTable, PENSION_BASIS, WOMEN_FROM, WOMEN_TO } from "@/lib/pensionAnswer";
import { breadcrumbLd, canonical, SITE_NAME } from "@/lib/seo";

const H1 = "Odchod do důchodu podle ročníku narození";
const TITLE = `${H1} — ${SITE_NAME}`;
const DESCRIPTION = `Zákonný důchodový věk a rok odchodu do důchodu pro každý ročník narození od ročníku ${BIRTH_YEARS[0]}.`;
const WOMEN_NOTE = `U ročníků ${WOMEN_FROM}–${WOMEN_TO} platí uvedený věk pro muže a bezdětné ženy; ženám s dětmi se snižuje podle počtu vychovaných dětí (viz stránka ročníku).`;

const CRUMBS = [
  { name: "Důchodová kalkulačka", path: "/duchod" },
  { name: "Podle ročníku", path: BIRTH_YEAR_TABLE_PATH },
];

// The trailing underscore keeps this route out of /duchod, which stays the calculator.
export const Route = createFileRoute("/duchod_/rocnik")({
  loader: () => ({ rows: birthYearTable() }),
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "article" },
      canonical(BIRTH_YEAR_TABLE_PATH).meta,
    ],
    scripts: [breadcrumbLd(CRUMBS)],
    links: [canonical(BIRTH_YEAR_TABLE_PATH).link],
  }),
  component: BirthYearTablePage,
});

function BirthYearTablePage() {
  const { rows } = Route.useLoaderData();
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <Breadcrumb items={CRUMBS} />
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{H1}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{bindNumbers(WOMEN_NOTE)}</p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{bindNumbers(PENSION_BASIS)}</p>
      </div>
      <DataTable
        caption="Zákonný důchodový věk podle ročníku"
        head={["Ročník", "Zákonný důchodový věk", "Rok odchodu"]}
        rows={rows.map((r) => ({
          key: r.path,
          cells: [
            <a
              key="year"
              href={r.path}
              className="whitespace-nowrap text-primary-deep underline-offset-4 hover:underline"
            >
              {r.label}
            </a>,
            bindNumbers(r.age),
            r.reachText,
          ],
        }))}
      />
    </div>
  );
}
