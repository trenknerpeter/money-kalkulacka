# Answer Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish server-rendered Czech answer pages for specific gross salaries and birth years, make them discoverable (hub links, sitemap, `llms.txt`), and get visits counted again.

**Architecture:** Pure "page model" builders in `src/lib` turn engine output (`calcSalary`, `statutoryAgeMonths`) into every string and number a page shows; thin TanStack routes load a model and render it. One list module is the single source for routes, internal links, the sitemap and `llms.txt`. `public/sitemap.xml` and `public/llms.txt` are generated files guarded by a test.

**Tech Stack:** TanStack Start 1.168 (SSR on Cloudflare Workers via nitro), React 19, Tailwind, vitest (node environment, `src/**/*.test.ts` only).

**Spec:** `docs/superpowers/specs/2026-11-30-answer-pages-design.md`

## Global Constraints

- Every figure on a page comes from `calcSalary` / `statutoryAgeMonths` at render time. No figure is typed into copy.
- Per-page text is fixed Czech sentence templates filled from engine results. No AI-written or hand-written per-page prose.
- No product or provider is named anywhere (ADR 0001).
- Answer pages are Czech only: do not call `useT`/`t()` for their own content; do not embed a calculator; do not import `useScenario`.
- Use "zákonný důchodový věk", never a bare "důchodový věk" (`CONTEXT.md`).
- No module-level `Date` in any route file (`src/routes/noModuleLevelDate.test.ts`). The current year is read inside a loader.
- The year in titles and copy is read from `CZ_2026.year` / `CZ_PENSION_2026.year`, never written as a literal. URLs carry no year.
- Canonical origin is `SITE_URL` from `src/lib/seo.ts`.
- Hand-written copy with figures goes through `bindNumbers` (`src/lib/nbsp.ts`); money through `formatCzk` (`src/lib/salary.ts`).
- `npm run build` and `npm run build:ios` must both pass. No new dependencies.
- Lovable is connected: never rewrite pushed history.
- Work on a new branch `feat/answer-pages` cut from `origin/main` after `git fetch`.

## Review Focus

1. **Odd amount URLs** (`/mzda/045000`, `/mzda/45000.5`, `/mzda/-5`, `/mzda/abc`, `/mzda/0`, `/mzda/300001`): expect 404, never a page or a crash. Pinned in Task 1.
2. **A returning Visitor with a saved salary** opens `/mzda/45000`: the page must still say 45 000 Kč. Pinned in Task 4 (source check that the route does not import `useScenario`).
3. **Birth years whose zákonný důchodový věk is already reached or is reached this year** (1961 in 2026): expect past-tense wording, no "zbývá 0 let", no early-retirement item. Pinned in Task 3.
4. **Salaries at the thresholds** (20 000 below the minimum wage; 150 000 above the 23 % band; 200 000 above the yearly social cap): expect the matching note and no other. Pinned in Task 2.
5. **Generated files drifting from the list** (someone adds an amount, forgets the sitemap): expect a failing test. Pinned in Task 6.

---

## File Structure

| File | Responsibility |
|---|---|
| `src/lib/answerPages.ts` (new) | The lists, URL builders and URL-param parsers |
| `src/lib/salaryAnswer.ts` (new) | Page model for one salary page and the table rows |
| `src/lib/pensionAnswer.ts` (new) | Page models for birth-year pages, the "1989 and later" page and the table rows |
| `src/lib/seo.ts` (modify) | Add `breadcrumbLd` |
| `src/lib/staticFiles.ts` (new) | `buildSitemap()`, `buildLlmsTxt()` |
| `src/components/answers/AnswerPage.tsx` (new) | Shared layout pieces: breadcrumb, answer hero, data table, FAQ, link row |
| `src/components/answers/HubLinks.tsx` (new) | `SalaryHubLinks`, `BirthYearHubLinks` |
| `src/routes/mzda_.$gross.tsx`, `mzda_.tabulka.tsx` (new) | Salary page, salary table |
| `src/routes/duchod_.rocnik.tsx`, `duchod_.rocnik_.$year.tsx` (new) | Birth-year table, birth-year page |
| `src/routes/mzda.tsx`, `duchod.tsx` (modify) | Render hub link blocks under `SeoArticle` |
| `public/sitemap.xml`, `public/llms.txt` | Generated; never edited by hand |

The trailing underscore (`mzda_.`) is TanStack's "do not nest under `mzda.tsx`" convention, so the calculator stays a leaf route. After adding route files, run `npm run build` once and confirm in `src/routeTree.gen.ts` that the new routes' parent is the root route.

---

### Task 1: Lists, URLs and parsers

**Files:**
- Create: `src/lib/answerPages.ts`
- Test: `src/lib/answerPages.test.ts`

**Interfaces:**
- Produces:
  - `SALARY_AMOUNTS: readonly number[]` — sorted ascending: 20 000–100 000 step 1 000, `CZ_2026.minWage` (22 400), 105 000–200 000 step 5 000
  - `salaryPath(gross: number): string` → `/mzda/45000`
  - `SALARY_TABLE_PATH = "/mzda/tabulka"`
  - `parseSalaryParam(raw: string): { kind: "page"; gross: number } | { kind: "redirect"; gross: number } | { kind: "notFound" }`
  - `BIRTH_YEARS: readonly number[]` — 1961…1988
  - `FLAT_FROM = 1989`, `FLAT_TO = 2005`, `YOUNGER_SLUG = "1989-a-mladsi"`
  - `birthYearPath(year: number): string` → `/duchod/rocnik/1975`; years ≥ `FLAT_FROM` return `YOUNGER_PATH`
  - `YOUNGER_PATH = "/duchod/rocnik/1989-a-mladsi"`, `BIRTH_YEAR_TABLE_PATH = "/duchod/rocnik"`
  - `parseBirthYearParam(raw: string): { kind: "page"; year: number } | { kind: "younger" } | { kind: "redirect" } | { kind: "notFound" }`
  - `allAnswerPaths(): string[]` — table pages, every salary page, every birth-year page, the younger page

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from "vitest";
import * as a from "./answerPages";

describe("salary list", () => {
  it("has the agreed amounts, sorted, no duplicates", () => {
    expect(a.SALARY_AMOUNTS).toHaveLength(102);
    expect(a.SALARY_AMOUNTS[0]).toBe(20000);
    expect(a.SALARY_AMOUNTS.at(-1)).toBe(200000);
    expect(a.SALARY_AMOUNTS).toContain(22400);
    expect(a.SALARY_AMOUNTS).toContain(100000);
    expect(a.SALARY_AMOUNTS).not.toContain(101000);
    expect([...a.SALARY_AMOUNTS].sort((x, y) => x - y)).toEqual([...new Set(a.SALARY_AMOUNTS)]);
  });
});

describe("parseSalaryParam", () => {
  it.each(["45000", "22400", "200000"])("%s is a page", (raw) =>
    expect(a.parseSalaryParam(raw)).toEqual({ kind: "page", gross: Number(raw) }));
  it.each(["45500", "1", "300000", "101000"])("%s redirects to the calculator", (raw) =>
    expect(a.parseSalaryParam(raw)).toEqual({ kind: "redirect", gross: Number(raw) }));
  it.each(["045000", "45000.5", "-5", "abc", "0", "300001", "", "45 000", "4e4"])(
    "%s is not found", (raw) => expect(a.parseSalaryParam(raw)).toEqual({ kind: "notFound" }));
});

describe("parseBirthYearParam", () => {
  it("pages 1961–1988", () => {
    expect(a.parseBirthYearParam("1961")).toEqual({ kind: "page", year: 1961 });
    expect(a.parseBirthYearParam("1988")).toEqual({ kind: "page", year: 1988 });
  });
  it("younger slug and redirects", () => {
    expect(a.parseBirthYearParam("1989-a-mladsi")).toEqual({ kind: "younger" });
    expect(a.parseBirthYearParam("1989")).toEqual({ kind: "redirect" });
    expect(a.parseBirthYearParam("2005")).toEqual({ kind: "redirect" });
  });
  it.each(["1960", "2006", "75", "abc", "01975", ""])("%s is not found", (raw) =>
    expect(a.parseBirthYearParam(raw)).toEqual({ kind: "notFound" }));
});

it("allAnswerPaths is unique and complete", () => {
  const paths = a.allAnswerPaths();
  expect(new Set(paths).size).toBe(paths.length);
  expect(paths).toHaveLength(102 + 1 + 28 + 1 + 1);
});
```

- [ ] **Step 2:** Run `npx vitest run src/lib/answerPages.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement `src/lib/answerPages.ts`.** Parsers accept only `/^[1-9]\d*$/` for numbers. Salary redirect range is 1–300 000 inclusive. Import `CZ_2026` with a relative path (`./salary`).
- [ ] **Step 4:** Run the test. Expected: PASS.
- [ ] **Step 5:** `git add src/lib/answerPages.ts src/lib/answerPages.test.ts && git commit -m "feat(answers): lists, URLs and param parsers for answer pages"`

---

### Task 2: Salary page model

**Files:**
- Create: `src/lib/salaryAnswer.ts`
- Test: `src/lib/salaryAnswer.test.ts`

**Interfaces:**
- Consumes: `SALARY_AMOUNTS`, `salaryPath` (Task 1); `calcSalary`, `CZ_2026`, `formatCzk`, `SalaryRules`.
- Produces:

```ts
export type SalaryAnswer = {
  gross: number;
  year: number;
  net: number;                         // calcSalary(...).payout
  rows: { label: string; value: number; strong?: boolean }[]; // Czech labels, signed values
  byKids: { kids: number; net: number }[];                    // kids 0..4
  employerCost: number;
  yearlyNet: number;                   // 12 × net
  marginalNet: number;                 // net(gross + 1000) − net(gross)
  deductionPct: number;                // (gross − net) / gross × 100, one decimal
  notes: ("belowMinWage" | "highTaxBand" | "aboveSocialCap")[];
  neighbours: { gross: number; path: string }[]; // prev & next on the list, plus ±5 000 when listed; ascending; excludes self
  calculatorHref: string;              // `/mzda?gross=${gross}`
  title: string;
  description: string;
  h1: string;
  answerSentence: string;
  assumptions: string;
  faq: { q: string; a: string }[];     // 3 items
};
export function salaryAnswer(gross: number, rules?: SalaryRules): SalaryAnswer;
export type SalaryTableRow = { gross: number; path: string; net: number; netTwoKids: number; employerCost: number };
export function salaryTable(rules?: SalaryRules): SalaryTableRow[];
export const NOTE_TEXT: Record<SalaryAnswer["notes"][number], string>;
```

Fixed copy (figures formatted with `formatCzk`, year from `rules.year`):
- `title`: `Čistá mzda z {gross} hrubého v roce {year} — Money Kalkulačka`
- `h1`: `Čistá mzda z {gross} hrubého ({year})`
- `answerSentence`: `Z hrubé mzdy {gross} dostanete v roce {year} čistého {net}.`
- `description`: `Hrubá mzda {gross} znamená v roce {year} čistou mzdu {net}. Rozpis daně a pojištění, čistá mzda s dětmi a náklady zaměstnavatele {employerCost}.`
- `assumptions`: `Platí pro zaměstnance s podepsaným prohlášením poplatníka, bez dětí a bez dalších slev.`
- `faq[0]`: q `Kolik je čistá mzda z {gross} hrubého v roce {year}?` a `Bez dětí a s podepsaným prohlášením {net}. Se dvěma dětmi {netTwoKids}.`
- `faq[1]`: q `Kolik stojí zaměstnavatele zaměstnanec s hrubou mzdou {gross}?` a `{employerCost} měsíčně: k hrubé mzdě odvádí {employerSocial} na sociální a {employerHealth} na zdravotní pojištění.`
- `faq[2]`: q `Kolik mi zůstane, když dostanu o 1 000 Kč hrubého přidáno?` a `Z každé další tisícovky hrubého vám při mzdě {gross} zůstane {marginalNet} čistého.`
- `rows` labels, in order: `Hrubá mzda`, `Sociální pojištění`, `Zdravotní pojištění`, `Daň z příjmů` (final `tax`), `Čistá mzda` (strong).
- Notes: `belowMinWage` when `healthTopUp > 0`; `highTaxBand` when `taxBase > rules.highTaxThreshold`; `aboveSocialCap` when `aboveSocialCap`. `NOTE_TEXT` wording is the implementer's, one sentence each, figures from `rules`.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from "vitest";
import { SALARY_AMOUNTS } from "./answerPages";
import { calcSalary, CZ_2026 } from "./salary";
import { salaryAnswer, salaryTable } from "./salaryAnswer";

describe("salaryAnswer", () => {
  it("45 000 Kč matches the engine and the hand-checked figures", () => {
    const m = salaryAnswer(45000);
    expect(m.net).toBe(35600);
    expect(m.employerCost).toBe(60210);
    expect(m.yearlyNet).toBe(427200);
    expect(m.marginalNet).toBe(734);
    expect(m.deductionPct).toBe(20.9);
    expect(m.rows.map((r) => r.value)).toEqual([45000, -3195, -2025, -4180, 35600]);
    expect(m.byKids.map((k) => k.kids)).toEqual([0, 1, 2, 3, 4]);
    expect(m.calculatorHref).toBe("/mzda?gross=45000");
    expect(m.notes).toEqual([]);
  });
  it("50 000 Kč agrees with the published example", () => {
    const m = salaryAnswer(50000);
    expect(m.net).toBe(39270);
    expect(m.byKids[2]!.net).toBe(42397);
    expect(m.employerCost).toBe(66900);
  });
  it.each(SALARY_AMOUNTS)("%i equals calcSalary for every kids count", (gross) => {
    const m = salaryAnswer(gross);
    expect(m.net).toBe(calcSalary({ gross, signed: true }).payout);
    for (const { kids, net } of m.byKids)
      expect(net).toBe(calcSalary({ gross, signed: true, kids }).payout);
  });
  it("notes appear only at their thresholds", () => {
    expect(salaryAnswer(20000).notes).toEqual(["belowMinWage"]);
    expect(salaryAnswer(22400).notes).toEqual([]);
    expect(salaryAnswer(145000).notes).toEqual([]);
    expect(salaryAnswer(150000).notes).toEqual(["highTaxBand"]);
    expect(salaryAnswer(200000).notes).toEqual(["highTaxBand", "aboveSocialCap"]);
  });
  it("neighbours are listed amounts, ascending, without self", () => {
    expect(salaryAnswer(45000).neighbours.map((n) => n.gross)).toEqual([40000, 44000, 46000, 50000]);
    expect(salaryAnswer(20000).neighbours.map((n) => n.gross)).toEqual([21000, 25000]);
    expect(salaryAnswer(200000).neighbours.map((n) => n.gross)).toEqual([195000]);
  });
  it("copy carries the year from the rules and the figures", () => {
    const m = salaryAnswer(45000);
    expect(m.title).toContain(String(CZ_2026.year));
    expect(m.description).toContain("35 600 Kč");
    expect(m.faq).toHaveLength(3);
  });
  it("titles and descriptions are unique across the list", () => {
    const all = SALARY_AMOUNTS.map((g) => salaryAnswer(g));
    expect(new Set(all.map((m) => m.title)).size).toBe(all.length);
    expect(new Set(all.map((m) => m.description)).size).toBe(all.length);
  });
  it("yearly rollover: another rules object changes the year in copy", () => {
    expect(salaryAnswer(45000, { ...CZ_2026, year: 2027 }).h1).toContain("2027");
  });
});

it("salaryTable has one row per listed amount", () => {
  const rows = salaryTable();
  expect(rows.map((r) => r.gross)).toEqual([...SALARY_AMOUNTS]);
  expect(rows.find((r) => r.gross === 50000)).toMatchObject({ net: 39270, netTwoKids: 42397, employerCost: 66900 });
});
```

Note for the `"35 600 Kč"` assertion: `formatCzk` emits no-break spaces (U+00A0); write the expected string with the same characters `formatCzk(35600)` returns, i.e. assert `toContain(formatCzk(35600))`.

- [ ] **Step 2:** Run `npx vitest run src/lib/salaryAnswer.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement `salaryAnswer` and `salaryTable`.** All inputs to `calcSalary` are `{ gross, signed: true, kids }` with everything else default.
- [ ] **Step 4:** Run the test. Expected: PASS.
- [ ] **Step 5:** `git commit -am "feat(answers): salary answer page model"` (add the two new files first).

---

### Task 3: Pension page models

**Files:**
- Create: `src/lib/pensionAnswer.ts`
- Test: `src/lib/pensionAnswer.test.ts`

**Interfaces:**
- Consumes: `BIRTH_YEARS`, `FLAT_FROM`, `FLAT_TO`, `birthYearPath` (Task 1); `statutoryAgeMonths`, `CZ_PENSION_2026`.
- Produces:

```ts
/** Calendar years in which someone born in `birthYear` reaches an age of `months`; from === to when the age is whole years. */
export function reachYears(birthYear: number, months: number): { from: number; to: number };
export function ageText(months: number): string; // "65 let a 10 měsíců", "67 let", "65 let a 1 měsíc", "64 let a 2 měsíce"

export type BirthYearAnswer = {
  birthYear: number;
  ageMonths: number;                   // men / women without children
  age: string;
  reach: { from: number; to: number };
  status: "ahead" | "thisYear" | "reached"; // vs currentYear: ahead when from > currentYear; reached when to < currentYear; else thisYear
  yearsLeft: number | null;            // from − currentYear when ahead, else null
  womenByChildren: { label: string; age: string; reach: { from: number; to: number } }[] | null; // 1961–1972 only; labels "bez dětí", "1 dítě", "2 děti", "3–4 děti", "5 a více dětí"
  early: { age: string; reach: { from: number; to: number } } | null; // ageMonths − 36; null unless status is "ahead"
  neighbours: { label: string; path: string }[]; // previous and next birth year; 1988's next is the younger page
  title: string; description: string; h1: string; answerSentence: string;
  faq: { q: string; a: string }[];     // 2–3 items
};
export function birthYearAnswer(birthYear: number, currentYear: number): BirthYearAnswer;

export type YoungerAnswer = {
  ageMonths: number; age: string;      // 67 let
  years: { birthYear: number; reachYear: number; yearsLeft: number }[]; // FLAT_FROM..FLAT_TO
  title: string; description: string; h1: string; answerSentence: string;
  faq: { q: string; a: string }[];
};
export function youngerAnswer(currentYear: number): YoungerAnswer;

export type BirthYearTableRow = { label: string; path: string; age: string; reach: { from: number; to: number } };
export function birthYearTable(): BirthYearTableRow[]; // 28 rows + one "1989 a mladší" row
```

`reachYears` rule: born in month `b` (1–12), the age is reached in year `birthYear + floor((b − 1 + months) / 12)`; `from` is `b = 1`, `to` is `b = 12`.

Fixed copy:
- `h1`: `Odchod do důchodu: ročník {year}` — younger page: `Odchod do důchodu: ročník 1989 a mladší`
- `title`: `Odchod do důchodu ročník {year}: zákonný důchodový věk — Money Kalkulačka`
- `answerSentence` when the range is one year: `Zákonný důchodový věk ročníku {year} je {age}. Dosáhnete ho v roce {from}.` When two: `…Dosáhnete ho v roce {from} nebo {to}, podle měsíce narození.` For `reached`: `…Dosáhli jste ho v roce {from}` (with `nebo {to}` when two). For `thisYear`: `…Dosahujete ho v roce {from}` (with `nebo {to}, podle měsíce narození` when two). For 1961–1972 the first sentence says `u mužů a bezdětných žen`.
- `description`: must contain the age text and the reach year(s).
- FAQ wording is the implementer's within the Global Constraints; every answer is built from the model's own fields. The early-retirement FAQ item exists only when `early` is non-null and says the pension is then permanently lower and depends on the insured years.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from "vitest";
import { BIRTH_YEARS, YOUNGER_PATH } from "./answerPages";
import { statutoryAgeMonths } from "./pension";
import { ageText, birthYearAnswer, birthYearTable, reachYears, youngerAnswer } from "./pensionAnswer";

describe("reachYears", () => {
  it("whole-year ages land in one year", () => expect(reachYears(1990, 67 * 12)).toEqual({ from: 2057, to: 2057 }));
  it("65 y 10 m for 1975 spans 2040–2041", () => expect(reachYears(1975, 65 * 12 + 10)).toEqual({ from: 2040, to: 2041 }));
  it("65 y 1 m for 1966 spans 2031–2032", () => expect(reachYears(1966, 65 * 12 + 1)).toEqual({ from: 2031, to: 2032 }));
});

describe("ageText", () => {
  it.each([[804, "67 let"], [790, "65 let a 10 měsíců"], [781, "65 let a 1 měsíc"], [770, "64 let a 2 měsíce"]])(
    "%i → %s", (m, s) => expect(ageText(m)).toBe(s));
});

describe("birthYearAnswer", () => {
  it.each(BIRTH_YEARS)("%i uses the engine's age", (y) =>
    expect(birthYearAnswer(y, 2026).ageMonths).toBe(statutoryAgeMonths(y, false, 0)));
  it("1975 seen from 2026", () => {
    const m = birthYearAnswer(1975, 2026);
    expect(m.age).toBe("65 let a 10 měsíců");
    expect(m.reach).toEqual({ from: 2040, to: 2041 });
    expect(m.status).toBe("ahead");
    expect(m.yearsLeft).toBe(14);
    expect(m.womenByChildren).toBeNull();
    expect(m.early).toEqual({ age: "62 let a 10 měsíců", reach: { from: 2037, to: 2038 } });
    expect(m.answerSentence).toContain("2040 nebo 2041");
  });
  it("1965 has the women-by-children table from the engine", () => {
    const m = birthYearAnswer(1965, 2026);
    expect(m.womenByChildren).toHaveLength(5);
    expect(m.womenByChildren![2]!.age).toBe(ageText(statutoryAgeMonths(1965, true, 2)));
  });
  it("already reached: past tense, nothing left, no early retirement", () => {
    const m = birthYearAnswer(1961, 2030);
    expect(m.status).toBe("reached");
    expect(m.yearsLeft).toBeNull();
    expect(m.early).toBeNull();
    expect(m.answerSentence).toContain("Dosáhli jste");
    expect(m.faq.some((f) => /předčasn/i.test(f.q))).toBe(false);
  });
  it("reached this year: no 'zbývá 0 let'", () => {
    const first = birthYearAnswer(1975, 2040);
    expect(first.status).toBe("thisYear");
    expect(first.yearsLeft).toBeNull();
    expect(first.early).toBeNull();
    expect(first.answerSentence).toContain("Dosahujete");
    expect(birthYearAnswer(1961, 2026).status).toBe("thisYear");
  });
  it("1988 links on to the younger page", () =>
    expect(birthYearAnswer(1988, 2026).neighbours.at(-1)!.path).toBe(YOUNGER_PATH));
  it("titles and descriptions are unique", () => {
    const all = BIRTH_YEARS.map((y) => birthYearAnswer(y, 2026));
    expect(new Set(all.map((m) => m.title)).size).toBe(all.length);
    expect(new Set(all.map((m) => m.description)).size).toBe(all.length);
  });
  it("never uses a bare 'důchodový věk'", () => {
    const text = JSON.stringify([...BIRTH_YEARS.map((y) => birthYearAnswer(y, 2026)), youngerAnswer(2026)]);
    expect(text.replace(/zákonn\S* důchodov\S* věk\S*/gi, "")).not.toMatch(/důchodov\S* věk/i);
  });
});

it("youngerAnswer covers 1989–2005 at 67", () => {
  const m = youngerAnswer(2026);
  expect(m.age).toBe("67 let");
  expect(m.years).toHaveLength(17);
  expect(m.years[0]).toEqual({ birthYear: 1989, reachYear: 2056, yearsLeft: 30 });
});

it("birthYearTable has 29 rows ending with the younger page", () => {
  const rows = birthYearTable();
  expect(rows).toHaveLength(29);
  expect(rows.at(-1)!.path).toBe(YOUNGER_PATH);
});
```

- [ ] **Step 2:** Run `npx vitest run src/lib/pensionAnswer.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement the module.** `currentYear` is always a parameter; the module never reads the clock.
- [ ] **Step 4:** Run the test. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(answers): pension birth-year page models`.

---

### Task 4: Salary routes and shared page components

**Files:**
- Create: `src/components/answers/AnswerPage.tsx`, `src/routes/mzda_.$gross.tsx`, `src/routes/mzda_.tabulka.tsx`
- Modify: `src/lib/seo.ts` (add `breadcrumbLd`)
- Test: `src/lib/seo.test.ts` (new), `src/routes/answerRoutes.test.ts` (new)

**Interfaces:**
- Consumes: `parseSalaryParam`, `salaryPath`, `SALARY_TABLE_PATH` (Task 1); `salaryAnswer`, `salaryTable`, `NOTE_TEXT` (Task 2); `canonical`, `faqLd` (existing).
- Produces:
  - `breadcrumbLd(items: { name: string; path: string }[])` in `src/lib/seo.ts` — schema.org `BreadcrumbList`, absolute URLs from `SITE_URL`, positions from 1.
  - From `AnswerPage.tsx`: `Breadcrumb({ items })`, `AnswerHero({ h1, sentence, note, cta: { href, label } })`, `DataTable({ caption, head, rows })`, `FaqList({ faq })`, `LinkRow({ title, links: { label, href, current? }[] })`. Plain server-rendered markup, existing tokens (`Panel` variants `hero` and `card`, `tnum` for figures). No hooks other than what `Panel` needs.

Route behaviour:
- `/mzda/$gross`: the `loader` calls `parseSalaryParam(params.gross)`. `page` → return `salaryAnswer(gross)`. `redirect` → `throw redirect({ href: "/mzda?gross=" + gross, statusCode: 302 })`. `notFound` → `throw notFound()`.
- `head` from loader data: `title`, `description`, `og:title`, `og:description`, `canonical(salaryPath(gross))` (both `.meta` and `.link`), `faqLd(faq)`, `breadcrumbLd([{ name: "Kalkulačka čisté mzdy", path: "/mzda" }, { name: formatCzk(gross), path }])`.
- Page order: breadcrumb, hero (h1, answer sentence, assumptions, button `Upravit v kalkulačce` → `calculatorHref`), `Rozpis` table, `Čistá mzda s dětmi` table, four stat tiles (`Náklady zaměstnavatele`, `Čistého za rok`, `Z další tisícovky hrubého zůstane`, `Odvody a daň z hrubé mzdy`), notes, `Podobné mzdy` link row plus a link to the table page, the line `Spočítejte si, jaký důchod z takové mzdy vyjde` → `/duchod` (no parameters), FAQ.
- `/mzda/tabulka`: title `Tabulka čisté mzdy {year}: hrubá a čistá mzda — Money Kalkulačka`; h1 `Tabulka čisté mzdy {year}`; one table with columns `Hrubá mzda` (links to the page), `Čistá mzda`, `Čistá mzda se 2 dětmi`, `Náklady zaměstnavatele`; the assumptions line; canonical and breadcrumb JSON-LD.
- Links to the calculator that carry a query string use a plain `<a href>`; links between answer pages may use `<Link>`.

- [ ] **Step 1: Write the failing tests**

```ts
// src/lib/seo.test.ts
import { expect, it } from "vitest";
import { breadcrumbLd } from "./seo";

it("breadcrumbLd builds absolute, ordered items", () => {
  const ld = JSON.parse(breadcrumbLd([{ name: "Mzda", path: "/mzda" }, { name: "45 000 Kč", path: "/mzda/45000" }]).children);
  expect(ld["@type"]).toBe("BreadcrumbList");
  expect(ld.itemListElement[1]).toEqual({
    "@type": "ListItem", position: 2, name: "45 000 Kč", item: "https://moneykalkulacka.com/mzda/45000",
  });
});
```

```ts
// src/routes/answerRoutes.test.ts — answer pages must stay static content
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const files = readdirSync(__dirname).filter((f) => /^(mzda_|duchod_)\..*\.tsx$/.test(f));

describe("answer routes", () => {
  it("exist", () => expect(files.length).toBeGreaterThan(0));
  it.each(files)("%s does not embed a calculator or follow the language toggle", (file) => {
    const src = readFileSync(join(__dirname, file), "utf8");
    expect(src).not.toMatch(/useScenario|localStorage|useT\b|useLang\b/);
  });
});
```

- [ ] **Step 2:** Run `npx vitest run src/lib/seo.test.ts src/routes/answerRoutes.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `breadcrumbLd`, the shared components, and both routes.**
- [ ] **Step 4:** Run `npx vitest run`. Expected: all PASS, including `noModuleLevelDate`.
- [ ] **Step 5: Verify in the browser preview** (dev server via the project's preview config):
  - `/mzda/45000` shows `35 600 Kč` in the first screen and the h1 `Čistá mzda z 45 000 Kč hrubého (2026)`.
  - View source contains the answer sentence, two `application/ld+json` scripts, and `<link rel="canonical" href="https://moneykalkulacka.com/mzda/45000">`.
  - `/mzda/45500` lands on `/mzda?gross=45500`; `/mzda/abc` shows the 404 page with HTTP status 404 (`curl -s -o /dev/null -w "%{http_code}" http://localhost:<port>/mzda/abc`).
  - With a different salary saved in the calculator first, `/mzda/45000` still shows 45 000 Kč.
  - `/mzda` still renders the calculator (it did not become a layout).
  - Phone width: no horizontal scroll; tables fit or scroll inside their own container.
- [ ] **Step 6:** Commit: `feat(answers): salary answer pages and salary table`.

---

### Task 5: Pension routes

**Files:**
- Create: `src/routes/duchod_.rocnik.tsx`, `src/routes/duchod_.rocnik_.$year.tsx`

**Interfaces:**
- Consumes: `parseBirthYearParam`, `birthYearPath`, `YOUNGER_PATH`, `BIRTH_YEAR_TABLE_PATH` (Task 1); `birthYearAnswer`, `youngerAnswer`, `birthYearTable` (Task 3); components and `breadcrumbLd` (Task 4).

Route behaviour:
- `/duchod/rocnik/$year` loader: `const currentYear = new Date().getFullYear()` inside the loader, then `page` → `{ kind: "year", model: birthYearAnswer(year, currentYear) }`; `younger` → `{ kind: "younger", model: youngerAnswer(currentYear) }`; `redirect` → `throw redirect({ href: YOUNGER_PATH, statusCode: 301 })`; `notFound` → `throw notFound()`.
- Year page order: breadcrumb (`Důchodová kalkulačka` → `/duchod`, `Podle ročníku` → table, `Ročník {year}`), hero (h1, answer sentence, button `Spočítat výši důchodu` → `/duchod`), a tile row (`Zákonný důchodový věk`, `Rok odchodu`, and `Zbývá` only when `yearsLeft` is set), the women-by-children table when present or otherwise the line `Zákonný důchodový věk je pro tento ročník stejný pro muže i ženy.`, the early-retirement block when `early` is set, neighbour links plus the table link, FAQ.
- Younger page: same shell, with the birth year → year table from `model.years`.
- `/duchod/rocnik`: title `Odchod do důchodu podle ročníku narození — Money Kalkulačka`; h1 `Odchod do důchodu podle ročníku narození`; table `Ročník`, `Zákonný důchodový věk`, `Rok odchodu` (`2040–2041` when a range) from `birthYearTable()`.
- All three: canonical, breadcrumb JSON-LD; year and younger pages also `faqLd`.

- [ ] **Step 1:** Run `npx vitest run src/routes/answerRoutes.test.ts`; it now also covers the new files once they exist. Create the two route files.
- [ ] **Step 2:** Run `npx vitest run`. Expected: PASS (`noModuleLevelDate` proves the date is not read at module level).
- [ ] **Step 3: Verify in the preview:**
  - `/duchod/rocnik/1975`: `65 let a 10 měsíců`, `2040 nebo 2041`, no women table.
  - `/duchod/rocnik/1965`: women table with five rows.
  - `/duchod/rocnik/1961` (64 let a 4 měsíce, reached in 2025 or 2026): while the current year is 2026 the sentence reads `Dosahujete ho v roce 2025 nebo 2026…`; no `Zbývá` tile, no early-retirement block. From 2027 it reads `Dosáhli jste…`.
  - `/duchod/rocnik/1995` → 301 to `/duchod/rocnik/1989-a-mladsi` (`curl -sI`), which lists 1989–2005.
  - `/duchod/rocnik/1950` → 404. `/duchod/rocnik` lists 29 rows. `/duchod` still renders the calculator.
  - No hydration warning in the console on any of them.
- [ ] **Step 4:** Commit: `feat(answers): pension birth-year pages and table`.

---

### Task 6: Hub links, sitemap and llms.txt

**Files:**
- Create: `src/components/answers/HubLinks.tsx`, `src/lib/staticFiles.ts`, `public/llms.txt`
- Modify: `src/routes/mzda.tsx` (in `MzdaWithArticle`, after `<SeoArticle page="mzda" />`), `src/routes/duchod.tsx` (same place after its `SeoArticle`), `public/sitemap.xml`, `package.json` (script)
- Test: `src/lib/staticFiles.test.ts`

**Interfaces:**
- Consumes: Task 1 lists and paths; `SITE_URL`.
- Produces:
  - `SalaryHubLinks()` — heading `Čistá mzda podle hrubé`, links to every 5 000 from 20 000 to 100 000 plus 120 000, 150 000, 200 000 and the minimum wage, and `Celá tabulka čisté mzdy` → `SALARY_TABLE_PATH`.
  - `BirthYearHubLinks()` — heading `Odchod do důchodu podle ročníku`, links to all 28 years, `1989 a mladší`, and the table.
  - `STATIC_PATHS: string[]` — the existing seven: `/`, `/mzda`, `/invest`, `/mortgage`, `/duchod`, `/plan`, `/dashboard`.
  - `buildSitemap(): string` — `STATIC_PATHS` then `allAnswerPaths()`, same XML shape as today's file, trailing newline.
  - `buildLlmsTxt(): string` — markdown per the llms.txt convention: `# Money Kalkulačka`, a one-paragraph summary in Czech then English, `## Kalkulačky` (the five tools with one line each), `## Odpovědi` (the two table pages, and the URL patterns `/mzda/<hrubá mzda>` and `/duchod/rocnik/<rok>` with the covered ranges read from the lists), and a line stating the rule year from `CZ_2026.year` and the salary-page assumptions.
  - npm script `"gen:static": "UPDATE_STATIC=1 vitest run src/lib/staticFiles.test.ts"`.

- [ ] **Step 1: Write the failing test**

```ts
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { allAnswerPaths } from "./answerPages";
import { buildLlmsTxt, buildSitemap, STATIC_PATHS } from "./staticFiles";

const pub = (f: string) => join(__dirname, "../../public", f);
const files = [["sitemap.xml", buildSitemap], ["llms.txt", buildLlmsTxt]] as const;

describe("generated public files", () => {
  it.each(files)("%s is up to date (run `npm run gen:static`)", (name, build) => {
    if (process.env["UPDATE_STATIC"]) writeFileSync(pub(name), build());
    expect(readFileSync(pub(name), "utf8")).toBe(build());
  });
  it("sitemap lists every page exactly once and nothing that redirects", () => {
    const locs = [...buildSitemap().matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!);
    const expected = [...STATIC_PATHS, ...allAnswerPaths()].map(
      (p) => "https://moneykalkulacka.com" + (p === "/" ? "/" : p));
    expect(locs).toEqual(expected);
    expect(new Set(locs).size).toBe(locs.length);
    expect(locs.some((l) => /rocnik\/(1989|199\d|200\d)$/.test(l))).toBe(false);
  });
  it("llms.txt names the rule year and both table pages", () => {
    const t = buildLlmsTxt();
    expect(t).toContain("2026");
    expect(t).toContain("https://moneykalkulacka.com/mzda/tabulka");
    expect(t).toContain("https://moneykalkulacka.com/duchod/rocnik");
  });
});
```

- [ ] **Step 2:** Run `npx vitest run src/lib/staticFiles.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `staticFiles.ts`, add the npm script, run `npm run gen:static`, then `npx vitest run`. Expected: PASS, and `git diff --stat public/` shows both files changed.
- [ ] **Step 4:** Implement the two hub components and render them in `mzda.tsx` and `duchod.tsx`.
- [ ] **Step 5: Verify in the preview:** `/mzda` and `/duchod` show the link blocks below the article in the server HTML (view source); every link opens a 200 page; `/sitemap.xml` and `/llms.txt` are served.
- [ ] **Step 6:** Commit: `feat(answers): hub links, generated sitemap and llms.txt`.

---

### Task 7: Visit counting (with Peter)

**Files:**
- Possibly modify: `src/routes/__root.tsx`

The cause is not known yet: the live HTML has no `cloudflareinsights` script and the repo never had one, yet the dashboard shows data for 17–20 November.

- [ ] **Step 1: Ask Peter** to open Cloudflare → Analytics & Logs → Web Analytics → moneykalkulacka.com → Manage site and report whether setup is "automatic" or "manual (JS snippet)", and whether anything about the site's DNS or routing changed around 20 November.
- [ ] **Step 2a: If automatic setup is available**, Peter enables it. No code change.
- [ ] **Step 2b: If a snippet is needed**, Peter supplies the site token (it is public by design). Add the beacon to the root route head `scripts` only when the build is not native: `{ src: "https://static.cloudflareinsights.com/beacon.min.js", defer: true, "data-cf-beacon": JSON.stringify({ token }) }`. Use the existing native-build signal in the codebase (`src/lib/native.ts` / `BUILD_TARGET`); if the beacon cannot be excluded at build time, exclude it at runtime on native.
- [ ] **Step 3: Verify after deploy:** `curl -s https://moneykalkulacka.com/mzda | grep -c cloudflareinsights` returns at least 1, and a real visit appears in the dashboard within a few minutes (Peter confirms).
- [ ] **Step 4:** If code changed, commit: `fix(analytics): restore Cloudflare Web Analytics on the web build`.

---

### Task 8: Final checks and hand-over

- [ ] **Step 1:** `npx vitest run` — all pass. `npm run lint` — clean. `npm run build` — passes. `npm run build:ios` — passes.
- [ ] **Step 2:** In `src/routeTree.gen.ts`, confirm `/mzda/$gross`, `/mzda/tabulka`, `/duchod/rocnik` and `/duchod/rocnik/$year` all have the root as parent.
- [ ] **Step 3:** Open a PR from `feat/answer-pages` to `main`. On the Cloudflare preview URL repeat the status checks: `/mzda/45000` 200, `/mzda/45500` 302, `/mzda/abc` 404, `/duchod/rocnik/1995` 301, `/sitemap.xml` 200.
- [ ] **Step 4:** After merge, tell Peter the two things only he can do: resubmit the sitemap in Search Console, and check indexed answer pages and long-tail impressions in four to six weeks.
