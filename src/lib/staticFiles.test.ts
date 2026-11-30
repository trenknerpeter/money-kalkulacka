import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { allAnswerPaths } from "./answerPages";
import { buildLlmsTxt, buildSitemap, STATIC_PATHS } from "./staticFiles";

const pub = (f: string) => join(__dirname, "../../public", f);
const files = [
  ["sitemap.xml", buildSitemap],
  ["llms.txt", buildLlmsTxt],
] as const;

describe("generated public files", () => {
  it.each(files)("%s is up to date (run `npm run gen:static`)", (name, build) => {
    if (process.env["UPDATE_STATIC"]) writeFileSync(pub(name), build());
    expect(readFileSync(pub(name), "utf8")).toBe(build());
  });
  it("sitemap lists every page exactly once and nothing that redirects", () => {
    const locs = [...buildSitemap().matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!);
    const expected = [...STATIC_PATHS, ...allAnswerPaths()].map(
      (p) => "https://moneykalkulacka.com" + (p === "/" ? "/" : p),
    );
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
