# Answer pages (growth, part A) — design

Date: 2026-11-30 · Status: approved by Peter, 2026-11-30

## Why

The site gets almost no Visitors. Search Console shows 123 impressions and 0 clicks in the site's first weeks, at an average position of 17.9. The impressions come from head terms ("investiční kalkulačka", "zhodnocení investice") where banks and big portals hold page one. The site has only 7 URLs, so there is nothing for it to rank with on easier, more specific questions.

People also search for specific answers: "čistá mzda z 45 000 Kč", "odchod do důchodu ročník 1975". Competition on those is thinner, and the site's tested engines already compute the exact answer. Answer pages publish those answers as real pages.

This is part A of the growth work. Part B (pages that react to ČNB decisions and yearly parameter changes) and the weekly batch of social-post drafts are separate designs that build on this one.

## Goals

- A Czech searcher who asks for the net pay of a specific gross salary, or the retirement age of a specific birth year, lands on a page whose first screen states the answer.
- Each page leads into the live calculator, pre-filled, and from the salary page onward into the Retirement tab (the path from Visitor to Planner).
- Search engines and AI assistants can discover every answer page (sitemap, internal links, `llms.txt`) and quote exact figures from it.
- Visits are counted again, so we can tell whether any of this works.
- Nothing needs upkeep during the year. The yearly rule change stays a one-place edit.

## Non-goals

- Mortgage and investment answer pages. Their answers depend on two or three inputs plus an assumed rate that goes stale. They come after we see which page families get indexed.
- Event pages (part B), social drafts, newsletter, backlink outreach.
- English or Slovak versions of answer pages.
- A promise of traffic numbers. Indexing on a two-month-old domain takes weeks and is not in our control.

## Anti-goals

- **Doorway pages.** Hundreds of pages that differ only by one number in a template would violate Google's scaled-content policy and can sink the whole domain. Every page must carry content that actually differs (see "What makes each page distinct").
- **A figure that disagrees with the calculator.** Every number comes from `calcSalary` / `statutoryAgeMonths` at render time. No figure is typed into text by hand.
- **AI-written or hand-written per-page prose.** Text is a fixed set of Czech sentence templates filled from engine results.
- **Anything that reads as a Recommendation** (ADR 0001). No product or provider is named on these pages.

## Constraints

- TanStack Start with SSR on Cloudflare Workers; file-based routes in `src/routes`. Pages must be fully present in the server HTML, like `SeoArticle` is today.
- `useScenario` lets localStorage win on a visit with no query params. An embedded live calculator on an answer page could therefore show a different salary than the page title. Answer pages are static content with a link to the calculator; they do not embed it.
- `noModuleLevelDate.test.ts` forbids module-level `Date`. Anything that depends on today is computed per request.
- The iOS build (`BUILD_TARGET=native`) is a static SPA shell with no server. Answer pages are web-only and must not break that build.
- Connected to Lovable: no rewriting pushed history; keep `bun.lock` in sync if dependencies change (none are expected).
- Canonical origin is `https://moneykalkulacka.com` (`SITE_URL` in `src/lib/seo.ts`).

## Approaches

Three ways to get Visitors without ads were considered.

| | What | Trade-off |
|---|---|---|
| **A. Answer pages** | Pages generated from the calculators for specific amounts and birth years | Thin competition, exact numbers, no upkeep. Risk of looking like doorway pages; slow indexing on a new domain |
| **B. Event pages** | A scheduled agent reacts to ČNB/MPSV/MF changes with updated pages and post drafts | Timely and shareable, but only a dozen events a year and AI text needs review |
| **C. One link-worthy asset** | A data study or embeddable widget plus outreach | Highest ceiling for links; needs far more than an hour a week |

A general automated news feed was also considered and dropped: news searches go to established outlets, rewritten news goes stale in days, and unattended AI text about finance is an accuracy risk.

**Picked by Peter: A first, then B.** A is the base that works unattended; B then gives the weekly hour something worth posting. C waits until there is traffic.

## What gets built

### 1. Salary answer pages

**URL:** `/mzda/<gross>`, e.g. `/mzda/45000`. `/mzda` stays the calculator and becomes the hub. _(My call: short, readable, and keeps the pages under the tab they belong to.)_

**Which amounts** _(my call)_: 22 400 (the minimum wage, taken from the rules object), 20 000–100 000 in steps of 1 000, and 105 000–200 000 in steps of 5 000. About 100 pages. The list lives in one module and is the single source for routes, internal links and the sitemap.

**Other values:** a whole number in 1–300 000 that is not on the list redirects (302) to `/mzda?gross=<n>`, so no unlisted page can be indexed. Anything else is a 404.

**Assumptions on every page:** an employee with a signed declaration, no disability credits, year from the rules object. Stated on the page in one line.

**Page sketch:**

```
Mzda › 45 000 Kč

Čistá mzda z 45 000 Kč hrubého (2026)
Z hrubé mzdy 45 000 Kč dostanete čistého  35 4xx Kč.      <- from calcSalary
Platí pro zaměstnance s podepsaným prohlášením, bez dětí.

[ Upravit v kalkulačce → /mzda?gross=45000 ]

Rozpis                      S dětmi
Hrubá mzda      45 000      Bez dětí   35 4xx
Sociální        −3 195      1 dítě     36 7xx
Zdravotní       −2 025      2 děti     38 5xx
Daň             −4 180      3 děti     40 9xx
Čistá mzda      35 4xx      4 děti     43 2xx

Co stojíte zaměstnavatele   60 210 Kč
Čistého za rok              4xx xxx Kč
Z každé další tisícovky hrubého vám zůstane  7xx Kč
Na daních a pojištění odvedete  xx,x %

Podobné mzdy:  40 000 · 44 000 · [45 000] · 46 000 · 50 000
Co tahle mzda znamená pro váš důchod →  /duchod

Časté otázky (2–3, generated from the same figures)
```

Figures in the sketch are placeholders; the page prints engine output.

**What makes each page distinct:** the breakdown, the children table (where the child bonus starts paying out differs by salary), the employer cost, the yearly net, the marginal net from an extra 1 000 Kč (changes at the minimum-health-base and 23 % thresholds), the effective deduction rate, and threshold notes that only appear when they apply (below minimum wage; above the 23 % threshold).

**Head:** unique title and description containing the gross and net figures, self-canonical, `FAQPage` JSON-LD that matches the visible FAQ, and breadcrumb JSON-LD.

### 2. Salary table page

`/mzda/tabulka`: one table of gross → net (no children / 2 children) → employer cost for every listed amount, each row linking to its page. It serves "tabulka čisté mzdy 2026" searches, gives crawlers one hop to every salary page, and gives AI assistants a single citable source.

### 3. Pension birth-year pages

**URLs** _(my call)_:

- `/duchod/rocnik/<year>` for birth years 1961–1988 (28 pages). In this range every year has its own answer: the age rises year by year, and 1961–1972 also differ by sex and children.
- `/duchod/rocnik/1989-a-mladsi`: one page for everyone born in 1989 or later, because the engine returns a flat 67 for all of them. Separate pages per year there would be the doorway pattern the anti-goals forbid. The page names the years in its text and shows a small table of birth year → calendar year. `/duchod/rocnik/<1989…2005>` redirects (301) to it.
- `/duchod/rocnik`: a table of all birth years, linking to the pages above (the pension counterpart of the salary table).
- Other years 404.

**Content, all from `statutoryAgeMonths`:**

- H1 "Odchod do důchodu: ročník 1975", then the answer: statutory retirement age in years and months.
- The calendar year, stated as a range by birth month. The page does not know the birth month, and an age of 65 years 10 months is reached in 2040 by someone born in January or February and in 2041 by everyone else. The page says so ("v roce 2040 nebo 2041 podle měsíce narození") and, when the age is a whole number of years, gives the single year. _(My call. The calculator shows only the earlier year; see "Found along the way".)_
- For 1961–1972, the table of ages for women by number of children. For later years, one line that the age is the same for everyone.
- How many years remain, computed per request. Where the statutory age is already reached (1961 today, more each year), the page switches to past-tense wording and drops the early-retirement item.
- The earliest early retirement (three years before the statutory age) with a note that it lowers the pension, linking to the calculator for the amount.
- Neighbouring birth years, and a pre-filled link to `/duchod`.
- 2–3 generated FAQ items with matching JSON-LD.

These pages use the terms from `CONTEXT.md`: "zákonný důchodový věk", never a bare "důchodový věk".

### 4. Hubs and internal links

- `/mzda` gets a compact "Čistá mzda podle hrubé" block linking to the table page and a spread of amounts.
- `/duchod` gets a "Podle ročníku narození" block linking to the birth-year table and every birth-year page.
- Both blocks sit below the existing `SeoArticle` and are in the server HTML.

### 5. Sitemap and `llms.txt`

- `sitemap.xml` is generated from the same lists as the routes, replacing the hand-written `public/sitemap.xml`. Whether it is a server route or a build step is the builder's choice; a test must fail if a listed page is missing from it.
- `/llms.txt`: a short Czech-and-English description of the site, its tools, the answer-page URL patterns, the table page, and the rule year the figures apply to.

### 6. Visit counting

The live HTML contains no Cloudflare Web Analytics script and the repo has none, while the dashboard shows data for 17–20 November and nothing since. The builder finds out why with Peter (it needs his Cloudflare dashboard), restores counting, and confirms on the live site that a page view registers. No other analytics tool is added.

**Open, for Peter:** how the November data was collected (Cloudflare's automatic setup, or a pasted snippet). If automatic, the fix is a dashboard setting and no code. If a snippet is needed, it goes into the web build only (not the iOS build), and Peter supplies the site token. The footer's privacy line is about calculations staying on the device and stays true either way; Cloudflare Web Analytics sets no cookies.

### Links into the calculators

- **Salary page → `/mzda?gross=<n>`.** This replaces whatever salary scenario the Visitor had saved, which is accepted: the calculator must open on the page's amount.
- **Salary page → `/duchod`, with no parameters.** `useScenario` lets URL parameters replace the whole saved scenario, so passing the salary would reset a returning Visitor's Retirement inputs. The link text therefore does not promise a pre-filled result ("Spočítejte si, jaký důchod z takové mzdy vyjde"). _(My call. Making URL parameters merge over saved data would fix this properly but touches every tab; it is a follow-up, not part of this work.)_
- **Birth-year page → `/duchod`, with no parameters**, for the same reason.

## Found along the way (not part of this work)

- The Retirement calculator states the retirement year as birth year plus whole years of the statutory age (`duchod.tsx:167`, `pension.ts:152`). For ages with months, that is a year early for most birth months. Worth its own fix.
- The salary page for 200 000 Kč shows a yearly net that ignores the annual social-insurance cap; the page carries a one-line note, as the existing FAQ already does.

## Language

Answer pages are Czech only and do not follow the EN toggle. The surrounding shell keeps working as today. _(My call: the searches are Czech; English copies would double the page count for no demand.)_

## Yearly rule change

Titles, headings and `llms.txt` read the year from the rules objects (`CZ_2026.year` and its pension counterpart). When next year's rules are added and made the default, every answer page updates with no further edits. URLs carry no year, so they keep their history in search.

## Testing

- Every figure on a salary page equals `calcSalary` output for that input (spot-checked across the list, including the minimum wage and an amount above the 23 % threshold).
- Every birth-year page's age equals `statutoryAgeMonths`.
- Titles and descriptions are unique across all answer pages.
- The sitemap contains every listed page plus the existing 7 URLs, and nothing that 404s or redirects.
- FAQ JSON-LD equals the visible FAQ.
- An unlisted amount redirects; garbage 404s.
- `npm run build` and `npm run build:ios` both pass.

## After release (Peter, about 10 minutes)

- Resubmit the sitemap in Search Console.
- Check after four to six weeks: how many answer pages are indexed, and whether impressions appear for specific-amount and birth-year searches. That result decides whether mortgage and investment families are worth adding.

## Left to the builder

- Route file layout (`/mzda` currently is a leaf route; nested paths must not turn it into a layout that hides the calculator).
- Exact Czech sentence templates and FAQ wording, within the rules above.
- Component reuse and visual layout, following the existing design (Panel, PageHeader, current tokens).
- How the sitemap is produced.
- Whether the mark for "average wage" comparison is worth adding; only if a dated, sourced constant already exists in the rules.
