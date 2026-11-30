import { CURRENT_SALARY_RULES } from "./salary";

const POSITIVE_INT = /^[1-9]\d*$/;

function range(from: number, to: number, step: number): number[] {
  const out: number[] = [];
  for (let n = from; n <= to; n += step) out.push(n);
  return out;
}

// ---- Salary pages ----

export const SALARY_AMOUNTS: readonly number[] = [
  ...range(20_000, 100_000, 1_000),
  CURRENT_SALARY_RULES.minWage,
  ...range(105_000, 200_000, 5_000),
].sort((a, b) => a - b);

const SALARY_REDIRECT_MAX = 300_000;

export const SALARY_TABLE_PATH = "/mzda/tabulka";

export function salaryPath(gross: number): string {
  return `/mzda/${gross}`;
}

export type SalaryParam =
  | { kind: "page"; gross: number }
  | { kind: "redirect"; gross: number }
  | { kind: "notFound" };

export function parseSalaryParam(raw: string): SalaryParam {
  if (!POSITIVE_INT.test(raw)) return { kind: "notFound" };
  const gross = Number(raw);
  if (SALARY_AMOUNTS.includes(gross)) return { kind: "page", gross };
  if (gross <= SALARY_REDIRECT_MAX) return { kind: "redirect", gross };
  return { kind: "notFound" };
}

// ---- Birth-year pages ----

export const BIRTH_YEARS: readonly number[] = range(1961, 1988, 1);
export const FLAT_FROM = 1989;
export const FLAT_TO = 2005;
export const YOUNGER_SLUG = "1989-a-mladsi";
export const BIRTH_YEAR_TABLE_PATH = "/duchod/rocnik";
export const YOUNGER_PATH = `${BIRTH_YEAR_TABLE_PATH}/${YOUNGER_SLUG}`;

export function birthYearPath(year: number): string {
  return year >= FLAT_FROM ? YOUNGER_PATH : `${BIRTH_YEAR_TABLE_PATH}/${year}`;
}

export type BirthYearParam =
  | { kind: "page"; year: number }
  | { kind: "younger" }
  | { kind: "redirect" }
  | { kind: "notFound" };

export function parseBirthYearParam(raw: string): BirthYearParam {
  if (raw === YOUNGER_SLUG) return { kind: "younger" };
  if (!POSITIVE_INT.test(raw)) return { kind: "notFound" };
  const year = Number(raw);
  if (BIRTH_YEARS.includes(year)) return { kind: "page", year };
  if (year >= FLAT_FROM && year <= FLAT_TO) return { kind: "redirect" };
  return { kind: "notFound" };
}

export function allAnswerPaths(): string[] {
  return [
    SALARY_TABLE_PATH,
    ...SALARY_AMOUNTS.map(salaryPath),
    BIRTH_YEAR_TABLE_PATH,
    ...BIRTH_YEARS.map(birthYearPath),
    YOUNGER_PATH,
  ];
}
