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

describe("paths", () => {
  it("builds salary and birth-year paths", () => {
    expect(a.salaryPath(45000)).toBe("/mzda/45000");
    expect(a.birthYearPath(1975)).toBe("/duchod/rocnik/1975");
    expect(a.birthYearPath(1989)).toBe(a.YOUNGER_PATH);
    expect(a.birthYearPath(2000)).toBe("/duchod/rocnik/1989-a-mladsi");
  });
});

it("allAnswerPaths is unique and complete", () => {
  const paths = a.allAnswerPaths();
  expect(new Set(paths).size).toBe(paths.length);
  expect(paths).toHaveLength(102 + 1 + 28 + 1 + 1);
});
