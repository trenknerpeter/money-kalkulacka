import { expect, it } from "vitest";
import { breadcrumbLd } from "./seo";

it("breadcrumbLd builds absolute, ordered items", () => {
  const ld = JSON.parse(
    breadcrumbLd([
      { name: "Mzda", path: "/mzda" },
      { name: "45 000 Kč", path: "/mzda/45000" },
    ]).children,
  );
  expect(ld["@type"]).toBe("BreadcrumbList");
  expect(ld.itemListElement[1]).toEqual({
    "@type": "ListItem",
    position: 2,
    name: "45 000 Kč",
    item: "https://moneykalkulacka.com/mzda/45000",
  });
});
