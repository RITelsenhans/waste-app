import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("wechselt Kommune, Logo und Adresse ohne fremde Daten", async ({ page }, testInfo) => {
  await page.goto("/demo");
  await expect(page.locator(".collection-address")).toContainText("Aachen");
  await page.getByLabel("Kommune auswählen").selectOption("lindenstadt");
  await expect(page).toHaveURL(/\/lindenstadt$/);
  await expect(page.locator(".brand-logo")).toHaveAttribute(
    "src",
    "/municipalities/lindenstadt.svg",
  );
  await expect(page.locator(".collection-address")).toContainText("Lindenweg 1");
  await expect(
    page.getByRole("link", { name: /Sperrmüll|24\/7-Zugang|Container-Shop|SortierKompass/ }),
  ).toHaveCount(0);
  await expect(page.getByText("Willkommen in Lindenstadt", { exact: true })).toBeVisible();
  await page.screenshot({ path: `build/lindenstadt-${testInfo.project.name}.png`, fullPage: true });
  await page.getByLabel("Kommune auswählen").selectOption("demo");
  await expect(page.locator(".collection-address")).toContainText("Aachen");
  await expect(page.getByRole("link", { name: /24\/7-Zugang/ })).toBeVisible();
});

test("gesperrte Angebote sind auch über direkte Links nicht erreichbar", async ({
  page,
  request,
}) => {
  for (const path of ["sperrmuell/new", "recyclinghof-24-7", "container-shop", "sortierkompass"]) {
    await page.goto(`/lindenstadt/services/${path}`);
    await expect(
      page.getByRole("heading", { name: "Dieses Angebot ist hier nicht verfügbar." }),
    ).toBeVisible();
    await expect(page.locator(".pilot-form")).toHaveCount(0);
  }
  const response = await request.get(
    "http://localhost:18080/v1/bulk-waste/rules?tenantId=lindenstadt",
  );
  expect(response.status()).toBe(404);
});

test("Kommunenpflege lädt pro Kommune eigene Farben und Schalter @a11y", async ({ page }) => {
  await page.goto("http://localhost:13001");
  await page.getByRole("button", { name: "Kommune", exact: true }).click();
  await page.getByLabel("Kommune auswählen").selectOption("lindenstadt");
  await expect(page.getByLabel("Name der Kommune")).toHaveValue("Lindenstadt · Demo");
  await expect(page.getByLabel("Primärfarbe", { exact: true })).toHaveValue("#005a9c");
  await expect(page.getByRole("checkbox", { name: "Sperrmüll", exact: true })).not.toBeChecked();
  await expect(page.getByRole("combobox", { name: "Logo", exact: true })).toHaveValue(
    "/municipalities/lindenstadt.svg",
  );
  await page.getByLabel("Kommune auswählen").selectOption("demo");
  await expect(page.getByLabel("Name der Kommune")).toHaveValue("Stadt Aachen · Pilot");
  await expect(page.getByRole("checkbox", { name: "Sperrmüll", exact: true })).toBeChecked();
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(result.violations).toEqual([]);
});

test("Lindenstadt bleibt auf Desktop und Mobilgerät zugänglich @a11y", async ({ page }) => {
  await page.goto("/lindenstadt");
  await expect(page.locator(".collection-address")).toContainText("Lindenweg 1");
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(result.violations).toEqual([]);
});

test("veröffentlicht Funktionsänderungen nur für die gewählte Kommune", async ({
  page,
  request,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium-desktop",
    "Ein Schreibdurchlauf genügt; mobile Ansicht wird separat geprüft.",
  );
  const originalResponse = await request.get(
    "http://localhost:13001/admin-api/v1/admin/tenants/lindenstadt",
  );
  expect(originalResponse.ok()).toBeTruthy();
  const original = await originalResponse.json();
  delete original.tenantId;
  try {
    await page.goto("http://localhost:13001");
    await page.getByRole("button", { name: "Kommune", exact: true }).click();
    await page.getByLabel("Kommune auswählen").selectOption("lindenstadt");
    await expect(page.getByLabel("Name der Kommune")).toHaveValue("Lindenstadt · Demo");
    await page.getByRole("checkbox", { name: "Problem melden", exact: true }).uncheck();
    await page.locator('input[name="price-bag"]').fill("149.50");
    await page.getByRole("button", { name: "Mint & Gelb", exact: true }).click();
    await expect(page.getByLabel("Grundfläche", { exact: true })).toHaveValue("#c8f1ed");
    await expect(page.getByLabel("Verlaufsfarbe", { exact: true })).toHaveValue("#ffe36b");
    await page.getByLabel("Grundfläche", { exact: true }).fill("#000000");
    await expect(page.getByRole("button", { name: "Kommunenprofil speichern" })).toBeDisabled();
    await expect(page.getByText(/Bitte hellere Flächenfarben wählen/)).toBeVisible();
    await page.getByRole("button", { name: "Himmel & Sand", exact: true }).click();
    await page.getByLabel("Verlaufsfarbe", { exact: true }).fill("#f8e6fb");
    const preview = page.getByLabel("Vorschau der Grundfläche und des Farbverlaufs", {
      exact: true,
    });
    expect(
      await preview.evaluate((element) =>
        getComputedStyle(element).getPropertyValue("--tenant-surface").trim(),
      ),
    ).toBe("#D8E8FC");
    await preview.screenshot({ path: testInfo.outputPath("kommunale-farbvorschau.png") });
    await page.getByRole("button", { name: "Kommunenprofil speichern" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Kommunenprofil gespeichert" }),
    ).toBeVisible();
    const lindenstadt = await request.get("http://localhost:18080/v1/tenants/lindenstadt/config");
    const saved = await lindenstadt.json();
    expect(saved.enabledFeatures.defectCases).toBe(false);
    expect(saved.containerPrices.bag).toBe(14950);
    expect(saved.branding.surfaceColor).toBe("#D8E8FC");
    expect(saved.branding.highlightColor).toBe("#F8E6FB");
    await page.reload();
    await page.getByRole("button", { name: "Kommune", exact: true }).click();
    await page.getByLabel("Kommune auswählen").selectOption("lindenstadt");
    await expect(page.locator('input[name="price-bag"]')).toHaveValue("149.5");
    await expect(page.getByLabel("Grundfläche", { exact: true })).toHaveValue("#d8e8fc");
    await expect(page.getByLabel("Verlaufsfarbe", { exact: true })).toHaveValue("#f8e6fb");
    const aachen = await request.get("http://localhost:18080/v1/tenants/demo/config");
    const unchanged = await aachen.json();
    expect(unchanged.enabledFeatures.defectCases).toBe(true);
    expect(unchanged.containerPrices.bag).toBe(12900);
    expect(unchanged.branding.surfaceColor).toBe("#C8F1ED");
    expect(unchanged.branding.highlightColor).toBe("#FFE36B");
    await page.goto("/lindenstadt");
    await expect(page.getByRole("link", { name: /Problem melden/ })).toHaveCount(0);
    expect(
      await page
        .locator(".app-shell")
        .evaluate((element) =>
          getComputedStyle(element).getPropertyValue("--tenant-surface").trim(),
        ),
    ).toBe("#D8E8FC");
    for (const width of [1366, 320]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      const accessibility = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(accessibility.violations).toEqual([]);
      await page.screenshot({ path: testInfo.outputPath(`kommunale-farben-${width}.png`) });
    }
  } finally {
    const restored = await request.put(
      "http://localhost:13001/admin-api/v1/admin/tenants/lindenstadt",
      { data: original, headers: { Origin: "http://localhost:13001" } },
    );
    expect(restored.ok()).toBeTruthy();
  }
});

test("hält Logo und Kommunenauswahl im Footer bei allen Breiten zugänglich @visual", async ({
  page,
}, testInfo) => {
  for (const width of [320, 412, 768, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/lindenstadt");
    const header = page.getByRole("banner");
    const footer = page.getByRole("contentinfo");
    await expect(header.getByLabel("Kommune auswählen")).toHaveCount(0);
    const selection = footer.getByLabel("Kommune auswählen");
    await expect(selection).toBeVisible();
    const logo = await header.locator(".brand-logo").boundingBox();
    expect(logo).not.toBeNull();
    expect(logo!.x).toBeGreaterThanOrEqual(0);
    expect(logo!.x + logo!.width).toBeLessThanOrEqual(width);
    await selection.scrollIntoViewIfNeeded();
    const box = await selection.boundingBox();
    const footerBox = await footer.boundingBox();
    expect(box).not.toBeNull();
    expect(footerBox).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    expect(box!.y).toBeGreaterThanOrEqual(footerBox!.y);
    expect(box!.y + box!.height).toBeLessThanOrEqual(footerBox!.y + footerBox!.height);
    expect(box!.height).toBeGreaterThanOrEqual(44);
    await selection.focus();
    await expect(selection).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    if (width <= 768) {
      const mobileNav = await page
        .getByRole("navigation", { name: "Mobile Hauptnavigation" })
        .boundingBox();
      expect(mobileNav).not.toBeNull();
      expect(box!.y + box!.height).toBeLessThanOrEqual(mobileNav!.y);
    }
    if (width === 320 && testInfo.project.name === "chromium-desktop") {
      await page.screenshot({ path: testInfo.outputPath("footer-mobile.png") });
    }
  }
});
