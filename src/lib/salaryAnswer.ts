import { SALARY_AMOUNTS, salaryPath } from "./answerPages";
import { bindNumbers } from "./nbsp";
import { CURRENT_PENSION_RULES } from "./pension";
import { calcSalary, CURRENT_SALARY_RULES, formatCzk, type SalaryRules } from "./salary";
import { SITE_NAME } from "./seo";

export type SalaryNote = "belowMinWage" | "highTaxBand" | "aboveSocialCap";

export type SalaryAnswer = {
  gross: number;
  year: number;
  net: number;
  rows: { label: string; value: number; strong?: boolean }[];
  byKids: { kids: number; net: number }[];
  employerCost: number;
  yearlyNet: number;
  marginalNet: number;
  deductionPct: number;
  /** Average wage (Kč a month) and this gross as a whole percent of it. */
  averageWage: number;
  averageWagePct: number;
  averageWageSentence: string;
  /** What the benefit for one child does at this salary: lowers the tax, or pays a bonus. */
  childBenefitSentence: string;
  notes: SalaryNote[];
  neighbours: { gross: number; path: string }[];
  calculatorHref: string;
  title: string;
  description: string;
  h1: string;
  answerSentence: string;
  assumptions: string;
  faq: { q: string; a: string }[];
};

export type SalaryTableRow = {
  gross: number;
  path: string;
  net: number;
  netTwoKids: number;
  employerCost: number;
};

const KIDS_COUNTS = [0, 1, 2, 3, 4] as const;
const NEIGHBOUR_STEP = 5000;

export const SALARY_ASSUMPTIONS =
  "Platí pro zaměstnance s podepsaným prohlášením poplatníka, bez dětí a bez dalších slev.";

export const SALARY_TABLE_ASSUMPTIONS =
  "Platí pro zaměstnance s podepsaným prohlášením poplatníka, bez dalších slev.";

export const NOTE_TEXT: Record<SalaryNote, string> = {
  belowMinWage:
    "Mzda je pod minimální mzdou (např. při částečném úvazku), proto zaměstnanec doplácí zdravotní pojištění do minimálního vyměřovacího základu.",
  highTaxBand:
    "Část mzdy přesahuje hranici pro vyšší sazbu daně, z přesahující části se platí vyšší sazba.",
  aboveSocialCap:
    "Roční příjem přesahuje strop pro sociální pojištění, od určitého měsíce se tak sociální pojištění přestane strhávat; roční částka uvedená výše s tím nepočítá.",
};

const net = (gross: number, rules: SalaryRules, kids = 0) =>
  calcSalary({ gross, signed: true, kids }, rules).payout;

function neighbourGrosses(gross: number): number[] {
  const set = new Set<number>();
  const i = SALARY_AMOUNTS.indexOf(gross);
  const prev = i > 0 ? SALARY_AMOUNTS[i - 1] : undefined;
  const next = i >= 0 ? SALARY_AMOUNTS[i + 1] : undefined;
  for (const g of [prev, next, gross - NEIGHBOUR_STEP, gross + NEIGHBOUR_STEP]) {
    if (g !== undefined && g !== gross && SALARY_AMOUNTS.includes(g)) set.add(g);
  }
  return [...set].sort((a, b) => a - b);
}

export function salaryAnswer(gross: number, rules: SalaryRules = CURRENT_SALARY_RULES): SalaryAnswer {
  const r = calcSalary({ gross, signed: true }, rules);
  const netPay = r.payout;
  const netTwoKids = net(gross, rules, 2);
  const marginalNet = net(gross + 1000, rules) - netPay;
  const { averageWage } = CURRENT_PENSION_RULES;
  const averageWagePct = Math.round((gross / averageWage) * 100);
  const oneChild = calcSalary({ gross, signed: true, kids: 1 }, rules).childBenefit;

  const notes: SalaryNote[] = [];
  if (r.healthTopUp > 0) notes.push("belowMinWage");
  if (r.taxBase > rules.highTaxThreshold) notes.push("highTaxBand");
  if (r.aboveSocialCap) notes.push("aboveSocialCap");

  const { year } = rules;
  const g = formatCzk(gross);
  const n = formatCzk(netPay);
  const copy = bindNumbers;

  return {
    gross,
    year,
    net: netPay,
    rows: [
      { label: "Hrubá mzda", value: gross },
      { label: "Sociální pojištění", value: -r.social },
      { label: "Zdravotní pojištění", value: -r.health },
      { label: "Daň z příjmů", value: -r.tax },
      { label: "Čistá mzda", value: netPay, strong: true },
    ],
    byKids: KIDS_COUNTS.map((kids) => ({ kids, net: net(gross, rules, kids) })),
    employerCost: r.employerCost,
    yearlyNet: netPay * 12,
    marginalNet,
    deductionPct: Math.round(((gross - netPay) / gross) * 1000) / 10,
    averageWage,
    averageWagePct,
    averageWageSentence: copy(
      `Hrubá mzda ${g} je ${averageWagePct} % průměrné mzdy (${formatCzk(averageWage)}, rok ${CURRENT_PENSION_RULES.year}).`,
    ),
    childBenefitSentence: copy(
      oneChild.bonus > 0
        ? `Daňové zvýhodnění na jedno dítě je při této mzdě vyšší než daň, takže ${formatCzk(oneChild.bonus)} dostanete jako daňový bonus.`
        : `Daňové zvýhodnění na jedno dítě sníží při této mzdě daň o ${formatCzk(oneChild.reducesTax)}.`,
    ),
    notes,
    neighbours: neighbourGrosses(gross).map((x) => ({ gross: x, path: salaryPath(x) })),
    calculatorHref: `/mzda?gross=${gross}`,
    title: copy(`Čistá mzda z ${g} hrubého v roce ${year} — ${SITE_NAME}`),
    description: copy(
      `Hrubá mzda ${g} znamená v roce ${year} čistou mzdu ${n}. Rozpis daně a pojištění, čistá mzda s dětmi a náklady zaměstnavatele ${formatCzk(r.employerCost)}.`,
    ),
    h1: copy(`Čistá mzda z ${g} hrubého (${year})`),
    answerSentence: copy(`Z hrubé mzdy ${g} dostanete v roce ${year} čistého ${n}.`),
    assumptions: SALARY_ASSUMPTIONS,
    faq: [
      {
        q: copy(`Kolik je čistá mzda z ${g} hrubého v roce ${year}?`),
        a: copy(`Bez dětí a s podepsaným prohlášením ${n}. Se dvěma dětmi ${formatCzk(netTwoKids)}.`),
      },
      {
        q: copy(`Kolik stojí zaměstnavatele zaměstnanec s hrubou mzdou ${g}?`),
        a: copy(
          `${formatCzk(r.employerCost)} měsíčně: k hrubé mzdě odvádí ${formatCzk(r.employerSocial)} na sociální a ${formatCzk(r.employerHealth)} na zdravotní pojištění.`,
        ),
      },
      {
        q: copy(`Kolik mi zůstane z další tisícovky, když mám hrubou mzdu ${g}?`),
        a: copy(`Z další tisícovky hrubého vám při mzdě ${g} zůstane ${formatCzk(marginalNet)} čistého.`),
      },
    ],
  };
}

export function salaryTable(rules: SalaryRules = CURRENT_SALARY_RULES): SalaryTableRow[] {
  return SALARY_AMOUNTS.map((gross) => ({
    gross,
    path: salaryPath(gross),
    net: net(gross, rules),
    netTwoKids: net(gross, rules, 2),
    employerCost: calcSalary({ gross, signed: true }, rules).employerCost,
  }));
}
