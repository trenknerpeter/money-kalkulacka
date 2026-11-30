import { describe, expect, it, vi } from "vitest";

vi.mock("./native", () => ({ isNative: () => false }));

import { shouldCountVisits } from "./analytics";

describe("shouldCountVisits", () => {
  it("counts the live site on the web", () =>
    expect(shouldCountVisits("moneykalkulacka.com", false)).toBe(true));
  it("does not count the iOS app", () =>
    expect(shouldCountVisits("moneykalkulacka.com", true)).toBe(false));
  it.each([
    "localhost",
    "www.moneykalkulacka.com",
    "moneykalkulacka.lovable.app",
    "preview.workers.dev",
  ])("does not count %s", (host) => expect(shouldCountVisits(host, false)).toBe(false));
});
