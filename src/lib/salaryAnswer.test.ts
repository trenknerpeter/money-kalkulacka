import { describe, expect, it } from "vitest";
import { SALARY_AMOUNTS } from "./answerPages";
import { calcSalary, CZ_2026, formatCzk } from "./salary";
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
    expect(m.description).toContain(formatCzk(35600));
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
