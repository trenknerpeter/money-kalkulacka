import { ArrowLink, LinkRow } from "@/components/answers/AnswerPage";
import {
  BIRTH_YEAR_TABLE_PATH,
  BIRTH_YEARS,
  birthYearPath,
  SALARY_AMOUNTS,
  SALARY_TABLE_PATH,
  salaryPath,
  YOUNGER_PATH,
} from "@/lib/answerPages";
import { YOUNGER_LABEL } from "@/lib/pensionAnswer";
import { CURRENT_SALARY_RULES, formatCzk } from "@/lib/salary";

/*
 * Link blocks under the two calculators' articles, so crawlers and readers can reach
 * the answer pages. Czech-only static markup. The lists are filtered from answerPages.ts,
 * so a link can never point at an amount or year that has no page.
 */

const EXTRA_AMOUNTS = [120_000, 150_000, 200_000];

const hubAmounts = () =>
  SALARY_AMOUNTS.filter(
    (g) =>
      (g >= 20_000 && g <= 100_000 && g % 5_000 === 0) ||
      g === CURRENT_SALARY_RULES.minWage ||
      EXTRA_AMOUNTS.includes(g),
  );

// Same treatment as SeoArticle: muted small text, top spacing; headings in foreground colour.
const WRAP = "mt-10 space-y-5 text-sm leading-relaxed text-muted-foreground [&_h2]:text-foreground";

export function SalaryHubLinks() {
  return (
    <div className={WRAP}>
      <LinkRow
        title="Čistá mzda podle hrubé"
        links={hubAmounts().map((g) => ({ label: formatCzk(g), href: salaryPath(g) }))}
      />
      <ArrowLink href={SALARY_TABLE_PATH}>Celá tabulka čisté mzdy</ArrowLink>
    </div>
  );
}

export function BirthYearHubLinks() {
  return (
    <div className={WRAP}>
      <LinkRow
        title="Odchod do důchodu podle ročníku"
        links={[
          ...BIRTH_YEARS.map((y) => ({ label: String(y), href: birthYearPath(y) })),
          { label: YOUNGER_LABEL, href: YOUNGER_PATH },
        ]}
      />
      <ArrowLink href={BIRTH_YEAR_TABLE_PATH}>Tabulka zákonného důchodového věku</ArrowLink>
    </div>
  );
}
