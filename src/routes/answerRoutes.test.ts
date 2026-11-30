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
