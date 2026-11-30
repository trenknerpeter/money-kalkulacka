import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { StatTile } from "@/components/Panel";
import {
  AnswerHero,
  ArrowLink,
  Breadcrumb,
  DataTable,
  FaqList,
  LinkRow,
} from "@/components/answers/AnswerPage";
import {
  BIRTH_YEAR_TABLE_PATH,
  birthYearPath,
  parseBirthYearParam,
  YOUNGER_PATH,
} from "@/lib/answerPages";
import { bindNumbers } from "@/lib/nbsp";
import {
  birthYearAnswer,
  youngerAnswer,
  type BirthYearAnswer,
  type YoungerAnswer,
} from "@/lib/pensionAnswer";
import { breadcrumbLd, canonical, faqLd } from "@/lib/seo";

type Loaded =
  | { kind: "year"; model: BirthYearAnswer }
  | { kind: "younger"; model: YoungerAnswer };

const range = (r: { from: number; to: number }) =>
  r.from === r.to ? `${r.from}` : `${r.from}–${r.to}`;

// The trailing underscores keep this route out of /duchod and /duchod/rocnik.
export const Route = createFileRoute("/duchod_/rocnik_/$year")({
  loader: ({ params }): Loaded => {
    const currentYear = new Date().getFullYear();
    const p = parseBirthYearParam(params.year);
    if (p.kind === "redirect") throw redirect({ href: YOUNGER_PATH, statusCode: 301 });
    if (p.kind === "notFound") throw notFound();
    if (p.kind === "younger") return { kind: "younger", model: youngerAnswer(currentYear) };
    return { kind: "year", model: birthYearAnswer(p.year, currentYear) };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const m = loaderData.model;
    const path = loaderData.kind === "year" ? birthYearPath(m.birthYear) : YOUNGER_PATH;
    return {
      meta: [
        { title: m.title },
        { name: "description", content: m.description },
        { property: "og:title", content: m.title },
        { property: "og:description", content: m.description },
        { property: "og:type", content: "article" },
        canonical(path).meta,
      ],
      scripts: [faqLd(m.faq), breadcrumbLd(crumbs(loaderData))],
      links: [canonical(path).link],
    };
  },
  component: BirthYearPage,
});

function crumbs(l: Loaded) {
  const last =
    l.kind === "year"
      ? { name: `Ročník ${l.model.birthYear}`, path: birthYearPath(l.model.birthYear) }
      : { name: "Ročník 1989 a mladší", path: YOUNGER_PATH };
  return [
    { name: "Důchodová kalkulačka", path: "/duchod" },
    { name: "Podle ročníku", path: BIRTH_YEAR_TABLE_PATH },
    last,
  ];
}

const CTA = { href: "/duchod", label: "Spočítat výši důchodu" };

function BirthYearPage() {
  const l = Route.useLoaderData();
  const m = l.model;
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <Breadcrumb items={crumbs(l)} />
      <AnswerHero eyebrow="Zákonný důchodový věk" h1={m.h1} sentence={m.answerSentence} cta={CTA} />
      {l.kind === "year" ? <YearBody a={l.model} /> : <YoungerBody a={l.model} />}
      <FaqList faq={m.faq} />
    </div>
  );
}

function YearBody({ a }: { a: BirthYearAnswer }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label="Zákonný důchodový věk" value={bindNumbers(a.age)} />
        <StatTile label="Rok odchodu" value={range(a.reach)} />
        {a.yearsLeft !== null && (
          <StatTile
            label="Zbývá"
            value={bindNumbers(`${a.yearsLeft} ${a.yearsLeft === 1 ? "rok" : a.yearsLeft < 5 ? "roky" : "let"}`)}
          />
        )}
      </div>

      {a.womenByChildren ? (
        <DataTable
          caption="Ženy podle počtu vychovaných dětí"
          head={["Vychované děti", "Zákonný důchodový věk", "Rok odchodu"]}
          rows={a.womenByChildren.map((w) => ({
            key: w.label,
            cells: [w.label, bindNumbers(w.age), range(w.reach)],
          }))}
        />
      ) : (
        <p className="text-sm leading-relaxed text-muted-foreground">
          Zákonný důchodový věk je pro tento ročník stejný pro muže i ženy.
        </p>
      )}

      {a.early && (
        <section>
          <h2 className="text-lg font-semibold tracking-tight">Předčasný důchod</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {bindNumbers(
              `Odejít lze nejdříve o 3 roky před zákonným důchodovým věkem, tedy ve věku ${a.early.age} v roce ${range(a.early.reach)}. Předčasný důchod je ale trvale nižší.`,
            )}
          </p>
        </section>
      )}

      <LinkRow
        title="Sousední ročníky"
        links={a.neighbours.map((n) => ({ label: n.label, href: n.path }))}
      >
        <ArrowLink href={BIRTH_YEAR_TABLE_PATH}>Všechny ročníky v tabulce</ArrowLink>
      </LinkRow>
    </>
  );
}

function YoungerBody({ a }: { a: YoungerAnswer }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <StatTile label="Zákonný důchodový věk" value={bindNumbers(a.age)} />
      </div>
      <DataTable
        caption="Rok odchodu podle ročníku"
        head={["Ročník", "Rok odchodu"]}
        rows={a.years.map((y) => ({
          key: String(y.birthYear),
          cells: [String(y.birthYear), String(y.reachYear)],
        }))}
      />
      <p className="text-sm">
        <ArrowLink href={BIRTH_YEAR_TABLE_PATH}>Všechny ročníky v tabulce</ArrowLink>
      </p>
    </>
  );
}
