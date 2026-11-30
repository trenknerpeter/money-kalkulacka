import {
  allAnswerPaths,
  BIRTH_YEAR_TABLE_PATH,
  BIRTH_YEARS,
  FLAT_FROM,
  SALARY_AMOUNTS,
  SALARY_TABLE_PATH,
} from "./answerPages";
import { CURRENT_SALARY_RULES, formatCzk } from "./salary";
import { SITE_NAME, SITE_URL } from "./seo";

/*
 * public/sitemap.xml and public/llms.txt are generated from the same lists as the
 * routes (answerPages.ts) and guarded by staticFiles.test.ts. Regenerate with
 * `npm run gen:static`.
 */

/** The calculator pages and the home page; answer pages come from allAnswerPaths(). */
export const STATIC_PATHS: string[] = [
  "/",
  "/mzda",
  "/invest",
  "/mortgage",
  "/duchod",
  "/plan",
  "/dashboard",
];

const url = (path: string) => `${SITE_URL}${path}`;

export function buildSitemap(): string {
  const urls = [...STATIC_PATHS, ...allAnswerPaths()].map(
    (p) => `  <url><loc>${url(p)}</loc></url>`,
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");
}

export function buildLlmsTxt(): string {
  const year = CURRENT_SALARY_RULES.year;
  const grossFirst = formatCzk(SALARY_AMOUNTS[0] ?? 0);
  const grossLast = formatCzk(SALARY_AMOUNTS[SALARY_AMOUNTS.length - 1] ?? 0);
  const yearFirst = BIRTH_YEARS[0];
  const yearLast = BIRTH_YEARS[BIRTH_YEARS.length - 1];
  return `${[
    `# ${SITE_NAME}`,
    "",
    `> Bezplatné české finanční kalkulačky bez registrace: čistá mzda z hrubé, investice, hypotéka, odchod do důchodu a cesta k finanční nezávislosti. Pravidla daní a pojištění platí pro rok ${year}.`,
    "",
    `> Free Czech personal-finance calculators, no sign-up: net salary from gross, investing, mortgage, retirement and the path to financial independence. Tax and insurance rules are those of ${year}.`,
    "",
    "## Kalkulačky",
    "",
    `- [Čistá mzda](${url("/mzda")}): čistá mzda z hrubé, daně, sociální a zdravotní pojištění, slevy a děti`,
    `- [Investice](${url("/invest")}): projekce investic, vklady a výnosy v čase`,
    `- [Hypotéka](${url("/mortgage")}): splátka hypotéky a dopad změny sazby`,
    `- [Důchod](${url("/duchod")}): zákonný důchodový věk a odhad důchodu`,
    `- [Cesta k finanční nezávislosti](${url("/plan")}): plán spoření a investování do cílového věku`,
    "",
    "## Odpovědi",
    "",
    `- [Tabulka čisté mzdy](${url(SALARY_TABLE_PATH)}): hrubá a čistá mzda od ${grossFirst} do ${grossLast}`,
    `- [Odchod do důchodu podle ročníku](${url(BIRTH_YEAR_TABLE_PATH)}): zákonný důchodový věk podle roku narození`,
    "",
    `- ${url("/mzda/<hrubá mzda>")}: čistá mzda pro konkrétní hrubou mzdu, od ${grossFirst} do ${grossLast}`,
    `- ${url(`${BIRTH_YEAR_TABLE_PATH}/<rok>`)}: odchod do důchodu pro ročníky ${yearFirst} až ${yearLast}; ročníky ${FLAT_FROM} a mladší jsou na jedné stránce`,
    "",
    `Pravidla platí pro rok ${year}. Stránky s čistou mzdou počítají se zaměstnancem, který podepsal prohlášení poplatníka, bez dětí a bez dalších slev.`,
  ].join("\n")}\n`;
}
