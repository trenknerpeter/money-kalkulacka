import { createFileRoute } from "@tanstack/react-router";
import { Breadcrumb, DataTable } from "@/components/answers/AnswerPage";
import { SALARY_AMOUNTS, SALARY_TABLE_PATH } from "@/lib/answerPages";
import { bindNumbers } from "@/lib/nbsp";
import { CURRENT_SALARY_RULES, formatCzk } from "@/lib/salary";
import { SALARY_TABLE_ASSUMPTIONS, salaryTable } from "@/lib/salaryAnswer";
import { breadcrumbLd, canonical, SITE_NAME } from "@/lib/seo";

const CRUMBS = [
  { name: "Kalkulačka čisté mzdy", path: "/mzda" },
  { name: "Tabulka čisté mzdy", path: SALARY_TABLE_PATH },
];

// The trailing underscore keeps this route out of /mzda, which stays the calculator.
export const Route = createFileRoute("/mzda_/tabulka")({
  loader: () => {
    const rows = salaryTable();
    const year = CURRENT_SALARY_RULES.year;
    const first = formatCzk(SALARY_AMOUNTS[0] ?? 0);
    const last = formatCzk(SALARY_AMOUNTS[SALARY_AMOUNTS.length - 1] ?? 0);
    return {
      rows,
      title: bindNumbers(`Tabulka čisté mzdy ${year}: hrubá a čistá mzda — ${SITE_NAME}`),
      description: bindNumbers(
        `Čistá mzda pro hrubé mzdy od ${first} do ${last} v roce ${year}: bez dětí, se dvěma dětmi a náklady zaměstnavatele.`,
      ),
      h1: bindNumbers(`Tabulka čisté mzdy ${year}`),
    };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { title, description } = loaderData;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        canonical(SALARY_TABLE_PATH).meta,
      ],
      scripts: [breadcrumbLd(CRUMBS)],
      links: [canonical(SALARY_TABLE_PATH).link],
    };
  },
  component: SalaryTablePage,
});

function SalaryTablePage() {
  const { rows, h1 } = Route.useLoaderData();
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <Breadcrumb items={CRUMBS} />
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{h1}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {bindNumbers(SALARY_TABLE_ASSUMPTIONS)}
        </p>
      </div>
      <DataTable
        caption="Hrubá a čistá mzda"
        head={["Hrubá mzda", "Čistá mzda", "Čistá mzda se 2 dětmi", "Náklady zaměstnavatele"]}
        rows={rows.map((r) => ({
          key: String(r.gross),
          cells: [
            <a
              key="gross"
              href={r.path}
              className="whitespace-nowrap text-primary-deep underline-offset-4 hover:underline"
            >
              {formatCzk(r.gross)}
            </a>,
            formatCzk(r.net),
            formatCzk(r.netTwoKids),
            formatCzk(r.employerCost),
          ],
        }))}
      />
    </div>
  );
}
