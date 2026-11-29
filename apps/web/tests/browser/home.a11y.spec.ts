import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("@a11y hat keine automatisch erkennbaren WCAG-A/AA-Verstöße", async ({ page }) => {
  for (const path of [
    "/demo",
    "/demo/kalender",
    "/demo/abfall-abc",
    "/demo/standorte",
    "/demo/services",
    "/demo/services/sortierkompass",
    "/demo/services/maengel/new",
    "/demo/services/sperrmuell/new",
    "/demo/services/recyclinghof-24-7",
    "/demo/services/recyclinghof-24-7/zufahrtskarte",
    "/demo/services/container-shop",
    "/demo/services/recyclinghof-24-7/simulation",
  ]) {
    await page.goto(path);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();

    expect(results.violations, `WCAG-Verstöße auf ${path}`).toEqual([]);
  }
});
