import { expect, test } from "@playwright/test";

test("zeigt Styropor mit zwei Wegen und reagiert freundlich auf Menschen", async ({ page }) => {
  await page.goto("/demo/abfall-abc?q=Styropor");
  await expect(page.getByRole("heading", { name: "Styropor – Verpackung" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Styropor – Dämmplatten" })).toBeVisible();
  await page.getByLabel("Gegenstand", { exact: true }).fill("Ehefrau");
  await page.getByRole("button", { name: "Suchen", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Menschen sind kein Abfall 🙂" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Styropor – Verpackung" })).toHaveCount(0);
});

test("zeigt über die gelben Angebote direkt passende Inhalte", async ({ page }) => {
  await page.goto("/demo");
  await page.getByRole("link", { name: /Gelber Sack/ }).click();
  await expect(page.getByRole("heading", { name: "Gelber Sack und Gelbe Tonne" })).toBeVisible();
  await page.goto("/demo/kalender?abfall=verpackungen");
  await expect(page.locator(".calendar-event").first()).toBeVisible();
  for (const title of await page
    .locator(".calendar-event")
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("title"))))
    expect(title).toMatch(/verpackungen|gelb/i);
  await page.getByRole("button", { name: "Alle Abfallarten anzeigen" }).click();
  await expect(page.locator('.calendar-event[title="Restabfall"]').first()).toBeVisible();
});

test("übernimmt Problemvorlagen und lässt ihren Text ändern", async ({ page }) => {
  await page.goto("/demo/services/maengel/new");
  await page.getByRole("button", { name: /Abfall auf dem Gehweg/ }).click();
  await expect(page.locator('select[name="category"]')).toHaveValue("illegal-dumping");
  await expect(page.getByLabel("Beschreibung")).toHaveValue(/Gehweg/);
  await page
    .getByLabel("Beschreibung")
    .fill("Eigener ergänzter Hinweis zum Abfall auf dem Gehweg.");
  await page.getByRole("button", { name: /Tonne nicht geleert/ }).click();
  await expect(page.locator('select[name="category"]')).toHaveValue("bin-not-emptied");
  await expect(page.getByLabel("Beschreibung")).toHaveValue(/geleert/);
});

test("speichert den abweichenden Sperrmüll-Abholort ohne die Hauptadresse zu ändern", async ({
  page,
}) => {
  await page.goto("/demo/services/sperrmuell/new");
  await expect(page.getByLabel("Abholadresse", { exact: false }).first()).toHaveValue(
    /Musterstraße/,
  );
  await page.locator('input[name="pickupAddress"]').fill("Beispielweg 42, 52062 Aachen");
  await page.getByLabel(/isolierten Demo-Umgebung/).check();
  await page.getByRole("button", { name: "Verbindlich im Demo-System bestellen" }).click();
  await expect(page.locator("#case-confirmation")).toContainText("Beispielweg 42, 52062 Aachen");
  await expect(page.locator(".address-label")).toContainText("Musterstraße");
  await page.getByRole("button", { name: "Status abrufen" }).click();
  await expect(page.locator("#case-confirmation")).toContainText("Beispielweg 42");
});

test("hält Kalender und Zugang auf einem Desktop ohne unnötigen Seitenscrollen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  for (const route of [
    "kalender",
    "services/recyclinghof-24-7",
    "services/container-shop",
    "services/sortierkompass",
  ]) {
    await page.goto(`/demo/${route}`);
    await expect(page.locator(".address-label")).toContainText("Musterstraße");
    if (route === "kalender") await expect(page.locator(".calendar-event").first()).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
      route,
    ).toBeLessThanOrEqual(768);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      route,
    ).toBeLessThanOrEqual(1366);
  }
});

test("bietet eigene lokale Fotos mit verständlicher Dateiprüfung", async ({ page }) => {
  await page.goto("/demo/services/sortierkompass");
  await page.getByRole("button", { name: "Eigenes Foto", exact: true }).click();
  await expect(page.getByText(/Das Foto bleibt lokal/)).toBeVisible();
  await page
    .getByLabel("Foto auswählen", { exact: true })
    .setInputFiles({ name: "test.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg/>") });
  await expect(page.locator(".local-photo").getByRole("status")).toContainText(
    "JPEG-, PNG- oder WebP",
  );
  await expect(page.getByRole("button", { name: "Foto lokal erkennen" })).toBeDisabled();
  await page.getByRole("button", { name: "Beispielfotos", exact: true }).click();
  await expect(page.getByRole("button", { name: "Beispielfoto prüfen" })).toBeVisible();
});

test("nutzt die zusätzliche Breite und hält den Footer unter kurzen und langen Seiten @visual", async ({
  page,
}, testInfo) => {
  for (const viewport of [
    { width: 1366, height: 900 },
    { width: 1920, height: 1080 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/demo/services");
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByLabel("Kommune auswählen")).toBeVisible();
    const footerBox = await footer.boundingBox();
    expect(footerBox).not.toBeNull();
    expect(Math.abs(footerBox!.y + footerBox!.height - viewport.height)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(viewport.height);
    const content = await page.locator(".header-inner").boundingBox();
    expect(content).not.toBeNull();
    expect(content!.width).toBeGreaterThan(1216);
    expect(content!.width).toBeLessThanOrEqual(1440);
    if (testInfo.project.name === "chromium-desktop") {
      await page.screenshot({
        path: testInfo.outputPath(`services-${viewport.width}.png`),
        fullPage: true,
      });
    }
  }
  await page.setViewportSize({ width: 1366, height: 600 });
  await page.goto("/demo");
  await expect(page.getByRole("contentinfo").getByLabel("Kommune auswählen")).toBeVisible();
  const main = await page.getByRole("main").boundingBox();
  const footer = await page.getByRole("contentinfo").boundingBox();
  expect(main).not.toBeNull();
  expect(footer).not.toBeNull();
  expect(footer!.y).toBeGreaterThanOrEqual(main!.y + main!.height - 1);
  expect(footer!.y + footer!.height).toBeGreaterThan(600);
  await page.getByRole("contentinfo").scrollIntoViewIfNeeded();
  await expect(page.getByRole("contentinfo").getByLabel("Kommune auswählen")).toBeInViewport();
});
