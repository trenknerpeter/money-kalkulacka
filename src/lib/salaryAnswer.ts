import { SALARY_AMOUNTS, salaryPath } from "./answerPages";
import { bindNumbers } from "./nbsp";
import { calcSalary, CZ_2026, formatCzk, type SalaryRules } from "./salary";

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
    "Mzda je pod minimální mzdou, proto zaměstnanec doplácí zdravotní pojištění do minimálního vyměřovacího základu.",
  highTaxBand:
    "Část mzdy přesahuje hranici pro vyšší sazbu daně, z přesahující části se platí vyšší sazba.",
  aboveSocialCap:
    "Roční příjem přesahuje strop pro sociální pojištění, od určitého měsíce se tak sociální pojištění přestane strhávat.",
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

export function salaryAnswer(gross: number, rules: SalaryRules = CZ_2026): SalaryAnswer {
  const r = calcSalary({ gross, signed: true }, rules);
  const netPay = r.payout;
  const netTwoKids = net(gross, rules, 2);
  const marginalNet = net(gross + 1000, rules) - netPay;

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
    notes,
    neighbours: neighbourGrosses(gross).map((x) => ({ gross: x, path: salaryPath(x) })),
    calculatorHref: `/mzda?gross=${gross}`,
    title: copy(`Čistá mzda z ${g} hrubého v roce ${year} — Money Kalkulačka`),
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
        q: "Kolik mi zůstane, když dostanu o 1 000 Kč hrubého přidáno?",
        a: copy(`Z každé další tisícovky hrubého vám při mzdě ${g} zůstane ${formatCzk(marginalNet)} čistého.`),
      },
    ],
  };
}

export function salaryTable(rules: SalaryRules = CZ_2026): SalaryTableRow[] {
  return SALARY_AMOUNTS.map((gross) => ({
    gross,
    path: salaryPath(gross),
    net: net(gross, rules),
    netTwoKids: net(gross, rules, 2),
    employerCost: calcSalary({ gross, signed: true }, rules).employerCost,
  }));
}
