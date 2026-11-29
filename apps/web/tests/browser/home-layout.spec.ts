import { expect, test } from "@playwright/test";

test("zeigt die mobilen Schnellaktionen direkt und hält die Adressauswahl im Footer erreichbar", async ({
  page,
}, testInfo) => {
  // The address is available before its collection dates; measure the loaded page.
  await page.route("**/v1/addresses/*/collections?*", async (route) => {
    const response = await route.fetch();
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.fulfill({ response });
  });
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 320, height: 720 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/demo");
    await expect(page.locator(".collection-address")).toHaveText("Musterstraße 12, 52062 Aachen");
    await expect(page.locator('main > [role="status"]')).toHaveText(
      "Musterstraße 12, 52062 Aachen ist ausgewählt.",
    );
    const actions = page.getByRole("navigation", { name: "Schnellaktionen" });
    await expect(actions.getByRole("link")).toHaveCount(4);
    const navigation = await page
      .getByRole("navigation", { name: "Mobile Hauptnavigation" })
      .boundingBox();
    expect(navigation).not.toBeNull();
    for (const action of await actions.getByRole("link").all()) {
      const box = await action.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y).toBeGreaterThan(0);
      expect(box!.y + box!.height).toBeLessThanOrEqual(navigation!.y);
    }
    await page.screenshot({ path: testInfo.outputPath(`startseite-${viewport.width}.png`) });
  }

  await page
    .getByRole("navigation", { name: "Fußnavigation" })
    .getByRole("link", { name: "Abholadresse ändern" })
    .click();
  await expect(page.getByRole("heading", { name: "Abholadresse auswählen" })).toBeInViewport();
  await expect(page.getByLabel("Straße, Hausnummer, Ort oder Postleitzahl")).toBeInViewport();

  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  // Only delay the initial layout data; finish those handlers before changing municipality.
  await page.unrouteAll({ behavior: "wait" });
  await page.getByLabel("Kommune auswählen").selectOption("lindenstadt");
  await expect(page).toHaveURL(/\/lindenstadt$/);
  await expect(page.getByLabel("Kommune auswählen")).toHaveValue("lindenstadt");
});
