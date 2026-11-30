import { BIRTH_YEARS, FLAT_FROM, FLAT_TO, YOUNGER_PATH, birthYearPath } from "./answerPages";
import { bindNumbers } from "./nbsp";
import { CURRENT_PENSION_RULES, statutoryAgeMonths } from "./pension";
import { SITE_NAME } from "./seo";

type Reach = { from: number; to: number };

/** Early retirement is possible at most three years before the statutory age. */
const EARLY_MONTHS = 36;

/** Birth years 1961–1972: women's age depends on the number of children raised. */
export const WOMEN_FROM = 1961;
export const WOMEN_TO = 1972;

/** Label and child count handed to the engine (which groups 3–4 and 5+). */
const CHILD_GROUPS = [
  { label: "bez dětí", children: 0 },
  { label: "1 dítě", children: 1 },
  { label: "2 děti", children: 2 },
  { label: "3–4 děti", children: 3 },
  { label: "5 a více dětí", children: 5 },
] as const;

/** Nominative, for titles, headings, breadcrumbs and links: "1989 a mladší". */
export const YOUNGER_LABEL = `${FLAT_FROM} a mladší`;
/** Genitive plural, for "věk ročníků 1989 a mladších". */
const YOUNGER_LABEL_GEN = `ročníků ${FLAT_FROM} a mladších`;

/** The legal basis line shown under the answer. */
export const PENSION_BASIS = `Podle zákona o důchodovém pojištění ve znění platném v roce ${CURRENT_PENSION_RULES.year}.`;

/** Calendar years in which someone born in `birthYear` reaches an age of `months`; from === to when the age is whole years. */
export function reachYears(birthYear: number, months: number): Reach {
  return {
    from: birthYear + Math.floor(months / 12),
    to: birthYear + Math.floor((11 + months) / 12),
  };
}

function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  return n >= 2 && n <= 4 ? few : many;
}

/** "65 let a 10 měsíců". Left un-bound: callers bind whole sentences. */
export function ageText(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const y = `${years} let`;
  return rest === 0 ? y : `${y} a ${rest} ${plural(rest, "měsíc", "měsíce", "měsíců")}`;
}

const yearsText = (n: number) => `${n} ${plural(n, "rok", "roky", "let")}`;
/** The verb agreeing with yearsText(n): "zbývá 1 rok", "zbývají 3 roky", "zbývá 5 let". */
const remainVerb = (n: number) => plural(n, "zbývá", "zbývají", "zbývá");
const inYear = (r: Reach) => (r.from === r.to ? `${r.from}` : `${r.from} nebo ${r.to}`);

export type BirthYearAnswer = {
  birthYear: number;
  ageMonths: number;
  age: string;
  reach: Reach;
  status: "ahead" | "thisYear" | "reached";
  yearsLeft: number | null;
  /** "4 roky"; null when the age is already reached. */
  yearsLeftText: string | null;
  womenByChildren: { label: string; age: string; reach: Reach }[] | null;
  early: { age: string; reach: Reach; sentence: string } | null;
  neighbours: { label: string; path: string }[];
  title: string;
  description: string;
  h1: string;
  answerSentence: string;
  basis: string;
  faq: { q: string; a: string }[];
};

function neighbourLink(year: number): { label: string; path: string } {
  return { label: year >= FLAT_FROM ? `Ročník ${YOUNGER_LABEL}` : `Ročník ${year}`, path: birthYearPath(year) };
}

function answerSentence(
  year: number,
  age: string,
  reach: Reach,
  status: BirthYearAnswer["status"],
  hasWomenSplit: boolean,
  currentYear: number,
): string {
  const subject = hasWomenSplit
    ? `Zákonný důchodový věk ročníku ${year} u mužů a bezdětných žen je ${age}.`
    : `Zákonný důchodový věk ročníku ${year} je ${age}.`;
  const two = reach.from !== reach.to;
  const when = two ? `${reach.from} nebo ${reach.to}` : `${reach.from}`;
  const byMonth = two ? ", podle měsíce narození" : "";
  if (status === "reached") return bindNumbers(`${subject} Dosáhli jste ho v roce ${when}.`);
  if (status === "thisYear" && reach.from < currentYear)
    return bindNumbers(
      `${subject} Dosáhli jste ho v roce ${reach.from}, nebo ho dosáhnete v roce ${reach.to}, podle měsíce narození.`,
    );
  if (status === "thisYear" && !two) return bindNumbers(`${subject} Dosahujete ho v roce ${reach.from}.`);
  return bindNumbers(`${subject} Dosáhnete ho v roce ${when}${byMonth}.`);
}

/** Early retirement: dated while the window lies ahead, tenseless once it has opened. */
function earlySentence(earlyAge: string, earlyReach: Reach, currentYear: number, hasWomenSplit: boolean): string {
  const womenNote = "U žen s dětmi záleží na jejich zákonném důchodovém věku v tabulce.";
  if (earlyReach.from <= currentYear) {
    return hasWomenSplit
      ? `Předčasný důchod je u tohoto ročníku možný už nyní, u mužů a bezdětných žen nejdříve od věku ${earlyAge}, při splnění potřebné doby pojištění. ${womenNote} Předčasný důchod je ale trvale nižší.`
      : `Předčasný důchod je u tohoto ročníku možný už nyní, nejdříve od věku ${earlyAge}, při splnění potřebné doby pojištění. Je ale trvale nižší.`;
  }
  const lead = `Při splnění potřebné doby pojištění lze odejít nejdříve o ${yearsText(EARLY_MONTHS / 12)} před zákonným důchodovým věkem`;
  return hasWomenSplit
    ? `${lead}, u mužů a bezdětných žen tedy ve věku ${earlyAge} v roce ${inYear(earlyReach)}. ${womenNote} Předčasný důchod je ale trvale nižší.`
    : `${lead}, tedy ve věku ${earlyAge} v roce ${inYear(earlyReach)}. Předčasný důchod je ale trvale nižší.`;
}

export function birthYearAnswer(birthYear: number, currentYear: number): BirthYearAnswer {
  const ageMonths = statutoryAgeMonths(birthYear, false, 0);
  const age = ageText(ageMonths);
  const reach = reachYears(birthYear, ageMonths);
  const status: BirthYearAnswer["status"] =
    reach.from > currentYear ? "ahead" : reach.to < currentYear ? "reached" : "thisYear";
  const yearsLeft = status === "ahead" ? reach.from - currentYear : null;
  const yearsLeftText = yearsLeft === null ? null : yearsText(yearsLeft);

  const womenSplit = birthYear >= WOMEN_FROM && birthYear <= WOMEN_TO;
  const womenByChildren = womenSplit
    ? CHILD_GROUPS.map(({ label, children }) => {
        const months = statutoryAgeMonths(birthYear, true, children);
        return { label, age: ageText(months), reach: reachYears(birthYear, months) };
      })
    : null;

  const earlyReach = reachYears(birthYear, ageMonths - EARLY_MONTHS);
  const earlyAge = ageText(ageMonths - EARLY_MONTHS);
  // Offered while the statutory age is still ahead; once the early window has opened the sentence names no year.
  const early =
    status === "ahead"
      ? {
          age: earlyAge,
          reach: earlyReach,
          sentence: bindNumbers(earlySentence(earlyAge, earlyReach, currentYear, womenSplit)),
        }
      : null;

  const index = BIRTH_YEARS.indexOf(birthYear);
  const neighbours: { label: string; path: string }[] = [];
  if (index > 0) neighbours.push(neighbourLink(birthYear - 1));
  if (index >= 0) neighbours.push(neighbourLink(birthYear + 1));

  const sentence = answerSentence(birthYear, age, reach, status, womenSplit, currentYear);

  const whenAnswer =
    yearsLeft === null
      ? sentence
      : bindNumbers(
          `${sentence} V roce ${currentYear} do něj ${remainVerb(yearsLeft)} ještě ${reach.from !== reach.to ? "alespoň " : ""}${yearsLeftText}.`,
        );

  const sexAnswer = womenByChildren
    ? bindNumbers(
        `Ne, u ročníku ${birthYear} záleží u žen na počtu vychovaných dětí: ` +
          womenByChildren.map((w) => `${w.label} ${w.age} (rok ${inYear(w.reach)})`).join(", ") +
          `. Muži a bezdětné ženy mají zákonný důchodový věk ${age}.`,
      )
    : bindNumbers(`Ano, u ročníku ${birthYear} je zákonný důchodový věk stejný u mužů i žen: ${age}.`);

  const faq: { q: string; a: string }[] = [
    { q: `Kdy půjdu do důchodu, když jsem se narodil(a) v roce ${birthYear}?`, a: whenAnswer },
    { q: `Platí pro ročník ${birthYear} stejný věk u mužů i žen?`, a: sexAnswer },
  ];
  if (early) {
    faq.push({
      q: `Jak je to s předčasným důchodem u ročníku ${birthYear}?`,
      a: bindNumbers(`${early.sentence} Jeho výše závisí na počtu pojištěných let.`),
    });
  }

  return {
    birthYear,
    ageMonths,
    age,
    reach,
    status,
    yearsLeft,
    yearsLeftText,
    womenByChildren,
    early,
    neighbours,
    title: `Odchod do důchodu ročník ${birthYear}: zákonný důchodový věk — ${SITE_NAME}`,
    description: sentence,
    h1: `Odchod do důchodu: ročník ${birthYear}`,
    answerSentence: sentence,
    basis: PENSION_BASIS,
    faq,
  };
}

export type YoungerAnswer = {
  /** "Ročník 1989 a mladší", for the breadcrumb. */
  label: string;
  ageMonths: number;
  age: string;
  years: { birthYear: number; reachYear: number; yearsLeft: number }[];
  title: string;
  description: string;
  h1: string;
  answerSentence: string;
  basis: string;
  faq: { q: string; a: string }[];
};

export function youngerAnswer(currentYear: number): YoungerAnswer {
  const ageMonths = statutoryAgeMonths(FLAT_FROM, false, 0);
  const age = ageText(ageMonths);
  const years: YoungerAnswer["years"] = [];
  for (let birthYear = FLAT_FROM; birthYear <= FLAT_TO; birthYear++) {
    const reachYear = reachYears(birthYear, ageMonths).from;
    years.push({ birthYear, reachYear, yearsLeft: reachYear - currentYear });
  }
  const first = years[0]!;
  const last = years.at(-1)!;

  const sentence = bindNumbers(
    `Zákonný důchodový věk ${YOUNGER_LABEL_GEN} je ${age}. Nejstarší z nich, ročník ${first.birthYear}, ho ${first.yearsLeft > 0 ? "dosáhne" : "dosáhl"} v roce ${first.reachYear}.`,
  );

  const lastAnswer =
    last.yearsLeft > 0
      ? `Ročník ${last.birthYear} dosáhne zákonného důchodového věku ${age} v roce ${last.reachYear}, od roku ${currentYear} tedy za ${yearsText(last.yearsLeft)}.`
      : `Ročník ${last.birthYear} dosáhl zákonného důchodového věku ${age} v roce ${last.reachYear}.`;

  return {
    label: `Ročník ${YOUNGER_LABEL}`,
    ageMonths,
    age,
    years,
    title: `Odchod do důchodu: ročník ${YOUNGER_LABEL} — ${SITE_NAME}`,
    description: bindNumbers(`${sentence} Rok odchodu do důchodu pro každý ročník ${first.birthYear}–${last.birthYear}.`),
    h1: `Odchod do důchodu: ročník ${YOUNGER_LABEL}`,
    answerSentence: sentence,
    basis: PENSION_BASIS,
    faq: [
      {
        q: `Do kolika let budu pracovat, když jsem se narodil(a) v roce ${FLAT_FROM} nebo později?`,
        a: bindNumbers(`Zákonný důchodový věk ${YOUNGER_LABEL_GEN} je ${age}, stejně u mužů i žen.`),
      },
      {
        q: `Kdy půjde do důchodu ročník ${last.birthYear}?`,
        a: bindNumbers(lastAnswer),
      },
    ],
  };
}

/** reachText: "2040–2041"; "od 2056" on the younger row, which stands for many birth years. */
export type BirthYearTableRow = { label: string; path: string; age: string; reach: Reach; reachText: string };

const reachRange = (r: Reach) => (r.from === r.to ? `${r.from}` : `${r.from}–${r.to}`);

export function birthYearTable(): BirthYearTableRow[] {
  const rows: BirthYearTableRow[] = BIRTH_YEARS.map((year) => {
    const months = statutoryAgeMonths(year, false, 0);
    const reach = reachYears(year, months);
    return { label: `${year}`, path: birthYearPath(year), age: ageText(months), reach, reachText: reachRange(reach) };
  });
  const months = statutoryAgeMonths(FLAT_FROM, false, 0);
  const reach = reachYears(FLAT_FROM, months);
  rows.push({ label: YOUNGER_LABEL, path: YOUNGER_PATH, age: ageText(months), reach, reachText: `od ${reach.from}` });
  return rows;
}
