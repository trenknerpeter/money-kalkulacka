import { describe, expect, it } from "vitest";
import { BIRTH_YEARS, YOUNGER_PATH } from "./answerPages";
import { bindNumbers } from "./nbsp";
import { statutoryAgeMonths } from "./pension";
import { CZ_PENSION_2026 } from "./pension";
import {
  ageText,
  birthYearAnswer,
  birthYearTable,
  reachYears,
  WOMEN_FROM,
  WOMEN_TO,
  youngerAnswer,
} from "./pensionAnswer";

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
    expect(m.early).toMatchObject({ age: "62 let a 10 měsíců", reach: { from: 2037, to: 2038 } });
    const bound = bindNumbers("o 3 roky");
    expect(m.early!.sentence).toContain(bound);
    expect(m.early!.sentence).toContain(bindNumbers("62 let a 10 měsíců"));
    expect(m.early!.sentence).toContain(bindNumbers("2037 nebo 2038"));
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
    expect(first.yearsLeftText).toBeNull();
    expect(first.early).toBeNull();
    expect(first.answerSentence).toContain(bindNumbers("Dosáhnete ho v roce 2040 nebo 2041, podle měsíce narození."));
  });
  it("this year, first of two possible years already past: past or future by birth month", () => {
    const m = birthYearAnswer(1961, 2026);
    expect(m.status).toBe("thisYear");
    expect(m.answerSentence).toContain(
      "Dosáhli jste ho v roce 2025, nebo ho dosáhnete v roce 2026, podle měsíce narození.",
    );
    expect(m.answerSentence).not.toContain("Dosahujete");
  });
  it("this year, a whole-year age: present tense", () => {
    const m = birthYearAnswer(1965, 2030);
    expect(m.status).toBe("thisYear");
    expect(m.answerSentence).toContain("Dosahujete ho v roce 2030.");
  });
  it.each([1963, 1964])("%i at 2026: early window already open, so the tenseless early sentence", (y) => {
    const m = birthYearAnswer(y, 2026);
    expect(m.status).toBe("ahead");
    expect(m.early).not.toBeNull();
    expect(m.early!.sentence).toContain("možný už nyní");
    expect(m.early!.sentence).toContain("u mužů a bezdětných žen");
    expect(m.early!.sentence).toContain("U žen s dětmi záleží na jejich zákonném důchodovém věku v tabulce.");
    for (const year of ["2024", "2025", "2026"]) expect(m.early!.sentence).not.toContain(year);
    expect(m.faq.some((f) => /předčasn/i.test(f.q))).toBe(true);
  });
  it("early retirement on a women-split page is qualified", () => {
    const m = birthYearAnswer(1970, 2026);
    expect(m.early!.sentence).toContain(bindNumbers("u mužů a bezdětných žen tedy ve věku"));
    expect(m.early!.sentence).toContain("U žen s dětmi záleží na jejich zákonném důchodovém věku v tabulce.");
    expect(birthYearAnswer(1975, 2026).early!.sentence).not.toContain("bezdětných");
    for (const y of [1961, 1964, 1966, 1972]) {
      const early = birthYearAnswer(y, y < 1963 ? 2020 : 2026).early!;
      expect(early.sentence).toContain("U žen s dětmi záleží na jejich zákonném důchodovém věku v tabulce.");
      expect(early.sentence).not.toContain("se počítá od");
    }
  });
  it.each([
    [1963, "1 rok", "zbývá ještě alespoň"],
    [1964, "2 roky", "zbývají ještě alespoň"],
    [1965, "4 roky", "zbývají ještě"],
    [1967, "6 let", "zbývá ještě alespoň"],
  ])("%i at 2026: %s left, verb agrees", (y, text, verb) => {
    const m = birthYearAnswer(y, 2026);
    expect(m.yearsLeftText).toBe(text);
    const when = m.faq[0]!.a;
    expect(when).toContain(bindNumbers(`V roce 2026 do něj ${verb} ${text}.`));
  });
  it("carries the legal basis with the rules year", () => {
    const basis = `Podle zákona o důchodovém pojištění ve znění platném v roce ${CZ_PENSION_2026.year}.`;
    expect(birthYearAnswer(1975, 2026).basis).toBe(basis);
    expect(youngerAnswer(2026).basis).toBe(basis);
  });
  it("women split covers 1961–1972", () => {
    expect([WOMEN_FROM, WOMEN_TO]).toEqual([1961, 1972]);
    expect(birthYearAnswer(1972, 2026).womenByChildren).not.toBeNull();
    expect(birthYearAnswer(1973, 2026).womenByChildren).toBeNull();
  });
  it("1975 at 2026 still offers early retirement", () => {
    const m = birthYearAnswer(1975, 2026);
    expect(m.early).toMatchObject({ age: "62 let a 10 měsíců", reach: { from: 2037, to: 2038 } });
    const bound = bindNumbers("o 3 roky");
    expect(m.early!.sentence).toContain(bound);
    expect(m.early!.sentence).toContain(bindNumbers("62 let a 10 měsíců"));
    expect(m.early!.sentence).toContain(bindNumbers("2037 nebo 2038"));
    expect(m.faq.some((f) => /předčasn/i.test(f.q))).toBe(true);
  });
  it("1988 links on to the younger page", () =>
    expect(birthYearAnswer(1988, 2026).neighbours.at(-1)!.path).toBe(YOUNGER_PATH));
  it("titles and descriptions are unique", () => {
    const all = BIRTH_YEARS.map((y) => birthYearAnswer(y, 2026));
    expect(new Set(all.map((m) => m.title)).size).toBe(all.length);
    expect(new Set(all.map((m) => m.description)).size).toBe(all.length);
    for (const m of all) expect(m.description.length).toBeLessThanOrEqual(165);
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

it("youngerAnswer: genitive plural in sentences, nominative label", () => {
  const m = youngerAnswer(2026);
  expect(m.answerSentence).toContain(bindNumbers("Zákonný důchodový věk ročníků 1989 a mladších je 67 let."));
  expect(m.faq[0]!.a).toContain("ročníků 1989 a mladších");
  expect(JSON.stringify(m)).not.toContain("ročníku 1989 a mladší");
  expect(m.label).toBe("Ročník 1989 a mladší");
  expect(m.title).toMatch(/^Odchod do důchodu: ročník 1989 a mladší — /);
});

it("birthYearTable has 29 rows ending with the younger page", () => {
  const rows = birthYearTable();
  expect(rows).toHaveLength(29);
  expect(rows.at(-1)!.path).toBe(YOUNGER_PATH);
  expect(rows.at(-1)!.reachText).toBe("od 2056");
  expect(rows.find((r) => r.label === "1975")!.reachText).toBe("2040–2041");
  expect(rows.find((r) => r.label === "1965")!.reachText).toBe("2030");
});
