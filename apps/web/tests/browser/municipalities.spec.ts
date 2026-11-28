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
    await page.getByRole("button", { name: "Kommunenprofil speichern" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Kommunenprofil gespeichert" }),
    ).toBeVisible();
    const lindenstadt = await request.get("http://localhost:18080/v1/tenants/lindenstadt/config");
    const saved = await lindenstadt.json();
    expect(saved.enabledFeatures.defectCases).toBe(false);
    expect(saved.containerPrices.bag).toBe(14950);
    await page.reload();
    await page.getByRole("button", { name: "Kommune", exact: true }).click();
    await page.getByLabel("Kommune auswählen").selectOption("lindenstadt");
    await expect(page.locator('input[name="price-bag"]')).toHaveValue("149.5");
    const aachen = await request.get("http://localhost:18080/v1/tenants/demo/config");
    const unchanged = await aachen.json();
    expect(unchanged.enabledFeatures.defectCases).toBe(true);
    expect(unchanged.containerPrices.bag).toBe(12900);
    await page.goto("/lindenstadt");
    await expect(page.getByRole("link", { name: /Problem melden/ })).toHaveCount(0);
  } finally {
    const restored = await request.put(
      "http://localhost:13001/admin-api/v1/admin/tenants/lindenstadt",
      { data: original, headers: { Origin: "http://localhost:13001" } },
    );
    expect(restored.ok()).toBeTruthy();
  }
});

test("Logo und Kommunenauswahl überlagern sich auf schmalen Displays nicht @visual", async ({
  page,
}) => {
  for (const width of [320, 412, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/lindenstadt");
    const logo = await page.locator(".brand-logo").boundingBox();
    const selection = await page.getByLabel("Kommune auswählen").boundingBox();
    expect(logo).not.toBeNull();
    expect(selection).not.toBeNull();
    expect(logo!.x + logo!.width).toBeLessThanOrEqual(selection!.x);
    expect(selection!.x + selection!.width).toBeLessThanOrEqual(width);
  }
});
