import { BIRTH_YEARS, FLAT_FROM, FLAT_TO, YOUNGER_PATH, birthYearPath } from "./answerPages";
import { bindNumbers } from "./nbsp";
import { statutoryAgeMonths } from "./pension";
import { SITE_NAME } from "./seo";

type Reach = { from: number; to: number };

/** Early retirement is possible at most three years before the statutory age. */
const EARLY_MONTHS = 36;

/** Birth years 1961–1972: women's age depends on the number of children raised. */
const WOMEN_FROM = 1961;
const WOMEN_TO = 1972;

/** Label and child count handed to the engine (which groups 3–4 and 5+). */
const CHILD_GROUPS = [
  { label: "bez dětí", children: 0 },
  { label: "1 dítě", children: 1 },
  { label: "2 děti", children: 2 },
  { label: "3–4 děti", children: 3 },
  { label: "5 a více dětí", children: 5 },
] as const;

const YOUNGER_LABEL = `${FLAT_FROM} a mladší`;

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
const inYear = (r: Reach) => (r.from === r.to ? `${r.from}` : `${r.from} nebo ${r.to}`);

export type BirthYearAnswer = {
  birthYear: number;
  ageMonths: number;
  age: string;
  reach: Reach;
  status: "ahead" | "thisYear" | "reached";
  yearsLeft: number | null;
  womenByChildren: { label: string; age: string; reach: Reach }[] | null;
  early: { age: string; reach: Reach; sentence: string } | null;
  neighbours: { label: string; path: string }[];
  title: string;
  description: string;
  h1: string;
  answerSentence: string;
  faq: { q: string; a: string }[];
};

function neighbourLink(year: number): { label: string; path: string } {
  return { label: year >= FLAT_FROM ? `Ročník ${YOUNGER_LABEL}` : `Ročník ${year}`, path: birthYearPath(year) };
}

function answerSentence(year: number, age: string, reach: Reach, status: BirthYearAnswer["status"], hasWomenSplit: boolean): string {
  const subject = hasWomenSplit
    ? `Zákonný důchodový věk ročníku ${year} u mužů a bezdětných žen je ${age}.`
    : `Zákonný důchodový věk ročníku ${year} je ${age}.`;
  const two = reach.from !== reach.to;
  const when = two ? `${reach.from} nebo ${reach.to}` : `${reach.from}`;
  if (status === "reached") return bindNumbers(`${subject} Dosáhli jste ho v roce ${when}.`);
  if (status === "thisYear")
    return bindNumbers(`${subject} Dosahujete ho v roce ${when}${two ? ", podle měsíce narození" : ""}.`);
  return bindNumbers(`${subject} Dosáhnete ho v roce ${when}${two ? ", podle měsíce narození" : ""}.`);
}

export function birthYearAnswer(birthYear: number, currentYear: number): BirthYearAnswer {
  const ageMonths = statutoryAgeMonths(birthYear, false, 0);
  const age = ageText(ageMonths);
  const reach = reachYears(birthYear, ageMonths);
  const status: BirthYearAnswer["status"] =
    reach.from > currentYear ? "ahead" : reach.to < currentYear ? "reached" : "thisYear";
  const yearsLeft = status === "ahead" ? reach.from - currentYear : null;

  const womenSplit = birthYear >= WOMEN_FROM && birthYear <= WOMEN_TO;
  const womenByChildren = womenSplit
    ? CHILD_GROUPS.map(({ label, children }) => {
        const months = statutoryAgeMonths(birthYear, true, children);
        return { label, age: ageText(months), reach: reachYears(birthYear, months) };
      })
    : null;

  const earlyReach = reachYears(birthYear, ageMonths - EARLY_MONTHS);
  // Only offered while the early window still lies ahead; a passed year would read as stale.
  const earlyAge = ageText(ageMonths - EARLY_MONTHS);
  const early =
    status === "ahead" && earlyReach.from > currentYear
      ? {
          age: earlyAge,
          reach: earlyReach,
          sentence: bindNumbers(
            `Při splnění potřebné doby pojištění lze odejít nejdříve o ${yearsText(EARLY_MONTHS / 12)} před zákonným důchodovým věkem, tedy ve věku ${earlyAge} v roce ${inYear(earlyReach)}. Předčasný důchod je ale trvale nižší.`,
          ),
        }
      : null;

  const index = BIRTH_YEARS.indexOf(birthYear);
  const neighbours: { label: string; path: string }[] = [];
  if (index > 0) neighbours.push(neighbourLink(birthYear - 1));
  if (index >= 0) neighbours.push(neighbourLink(birthYear + 1));

  const sentence = answerSentence(birthYear, age, reach, status, womenSplit);

  const whenAnswer =
    yearsLeft === null
      ? sentence
      : bindNumbers(
          `${sentence} Do dosažení zákonného důchodového věku zbývá od roku ${currentYear} ještě ${reach.from !== reach.to ? "alespoň " : ""}${yearsText(yearsLeft)}.`,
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
    womenByChildren,
    early,
    neighbours,
    title: `Odchod do důchodu ročník ${birthYear}: zákonný důchodový věk — ${SITE_NAME}`,
    description: bindNumbers(`${sentence} Přehled i pro sousední ročníky.`),
    h1: `Odchod do důchodu: ročník ${birthYear}`,
    answerSentence: sentence,
    faq,
  };
}

export type YoungerAnswer = {
  ageMonths: number;
  age: string;
  years: { birthYear: number; reachYear: number; yearsLeft: number }[];
  title: string;
  description: string;
  h1: string;
  answerSentence: string;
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
    `Zákonný důchodový věk ročníku ${YOUNGER_LABEL} je ${age}. Nejstarší z nich, ročník ${first.birthYear}, ho ${first.yearsLeft > 0 ? "dosáhne" : "dosáhl"} v roce ${first.reachYear}.`,
  );

  const lastAnswer =
    last.yearsLeft > 0
      ? `Ročník ${last.birthYear} dosáhne zákonného důchodového věku ${age} v roce ${last.reachYear}, od roku ${currentYear} tedy za ${yearsText(last.yearsLeft)}.`
      : `Ročník ${last.birthYear} dosáhl zákonného důchodového věku ${age} v roce ${last.reachYear}.`;

  return {
    ageMonths,
    age,
    years,
    title: `Odchod do důchodu ročník ${YOUNGER_LABEL}: zákonný důchodový věk — ${SITE_NAME}`,
    description: bindNumbers(`${sentence} Rok odchodu do důchodu pro každý ročník ${first.birthYear}–${last.birthYear}.`),
    h1: `Odchod do důchodu: ročník ${YOUNGER_LABEL}`,
    answerSentence: sentence,
    faq: [
      {
        q: `Do kolika let budu pracovat, když jsem se narodil(a) v roce ${FLAT_FROM} nebo později?`,
        a: bindNumbers(`Zákonný důchodový věk ročníku ${YOUNGER_LABEL} je ${age}, stejně u mužů i žen.`),
      },
      {
        q: `Kdy půjde do důchodu ročník ${last.birthYear}?`,
        a: bindNumbers(lastAnswer),
      },
    ],
  };
}

export type BirthYearTableRow = { label: string; path: string; age: string; reach: Reach };

export function birthYearTable(): BirthYearTableRow[] {
  const rows: BirthYearTableRow[] = BIRTH_YEARS.map((year) => {
    const months = statutoryAgeMonths(year, false, 0);
    return { label: `${year}`, path: birthYearPath(year), age: ageText(months), reach: reachYears(year, months) };
  });
  const months = statutoryAgeMonths(FLAT_FROM, false, 0);
  rows.push({ label: YOUNGER_LABEL, path: YOUNGER_PATH, age: ageText(months), reach: reachYears(FLAT_FROM, months) });
  return rows;
}
