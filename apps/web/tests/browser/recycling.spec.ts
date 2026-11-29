import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("simuliert den 24-7-Zugang vom Antrag bis zur geschlossenen Ausfahrt", async ({
  page,
}, testInfo) => {
  if (testInfo.project.name === "chromium-desktop") {
    await page.setViewportSize({ width: 1366, height: 768 });
  }
  await page.goto("/demo/services/recyclinghof-24-7");
  const showcase = page.locator("#nachtzugang");

  await expect(
    showcase.getByRole("heading", { name: "24/7-Zugang zum Recyclinghof" }),
  ).toBeVisible();
  await expect(showcase.getByText("Hardware-Simulation.")).toBeVisible();
  await expect(showcase.locator("#nachtzufahrt")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("1-antrag.png"), fullPage: true });
  await showcase.getByLabel(/synthetische Testdaten/).check();
  await showcase.getByRole("button", { name: "Zufahrtskarte erstellen" }).click();

  await expect(page).toHaveURL(/recyclinghof-24-7\/zufahrtskarte$/);
  await expect(showcase.locator(".access-request-card")).toHaveCount(0);
  await expect(showcase.getByText("DEMO-TV-22", { exact: true })).toBeVisible();
  await expect(showcase.getByText("Zugang erteilt", { exact: true })).toBeVisible();
  const reference = (await showcase.locator(".access-request-status").innerText()).match(
    /DEMO-Z-[A-F0-9]{12}/,
  )?.[0];
  expect(reference).toBeDefined();
  await page.screenshot({ path: testInfo.outputPath("2-zufahrtskarte.png"), fullPage: true });
  await showcase.getByRole("link", { name: "Simulation starten", exact: true }).click();
  await expect(page).toHaveURL(/recyclinghof-24-7\/simulation$/);
  await expect(showcase.locator(".access-request-card")).toHaveCount(0);
  await page.reload();
  await expect(showcase.locator(".gate-message")).toContainText(reference!);
  await expect(showcase.locator(".journey-progress__stop")).toHaveCount(4);
  const illustration = showcase.getByRole("img", { name: /^Ankunft:/ });
  await expect(illustration).toBeVisible();
  await expect(illustration).toHaveAttribute("viewBox", "0 0 25 50");
  const scene = await illustration.boundingBox();
  expect(scene!.height).toBeGreaterThanOrEqual(192);
  expect(scene!.height).toBeLessThanOrEqual(352);
  if (testInfo.project.name === "chromium-desktop") {
    const journey = await showcase.locator("#nachtzufahrt").boundingBox();
    const documents = await page
      .getByRole("complementary", { name: "Belege der Simulation" })
      .boundingBox();
    expect(documents!.x).toBeGreaterThanOrEqual(journey!.x + journey!.width);
  }
  await page.screenshot({ path: testInfo.outputPath("simulation-start.png"), fullPage: true });
  await showcase.getByRole("button", { name: "Ankunft jetzt scannen" }).click();
  await expect(showcase.getByText("Schranke geöffnet", { exact: true })).toBeVisible();
  await showcase.getByRole("button", { name: "Einfahrt jetzt bestätigen" }).click();
  await showcase.getByRole("button", { name: "Ausfahrt jetzt freigeben" }).click();
  await expect(page.getByRole("complementary", { name: "Belege der Simulation" })).toContainText(
    "5,00 €",
  );
  await expect(page.getByRole("heading", { name: "Rechnungsentwurf" })).toBeVisible();
  await showcase.getByRole("button", { name: "Ausfahrt jetzt abschließen" }).click();

  await expect(page.getByRole("heading", { name: "Beispielrechnung", exact: true })).toBeVisible();
  const documents = page.getByRole("complementary", { name: "Belege der Simulation" });
  await expect(documents).toContainText("RegioConnect");
  await expect(documents).toContainText("kein SAP-Beleg gebucht");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await expect(showcase.getByText("Besuch abgeschlossen", { exact: true })).toBeVisible();
  await expect(showcase.locator(".journey-progress__stop.is-complete")).toHaveCount(4);
  await page.screenshot({ path: testInfo.outputPath("simulation-complete.png"), fullPage: true });
  if (testInfo.project.name === "chromium-desktop") {
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(
      768,
    );
  }
  await documents.getByText("Preisdetails anzeigen", { exact: true }).click();
  await expect(documents.getByRole("cell", { name: "4,20 €" })).toBeVisible();
  await expect(showcase.locator(".gate-message")).toContainText(
    "Ausfahrt abgeschlossen – Schranke geschlossen",
  );
});

test("schließt die Buchung ohne simulierte Einfahrt ab und erhält die Zufahrtskarte", async ({
  page,
}, testInfo) => {
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes("/recycling-access/")) {
      writes.push(request.url());
    }
  });
  await page.goto("/demo/services/recyclinghof-24-7");
  await page.getByLabel(/synthetische Testdaten/).check();
  await page.getByRole("button", { name: "Zufahrtskarte erstellen" }).click();
  await expect(page).toHaveURL(/\/zufahrtskarte$/);
  const before = await page.evaluate(
    () => JSON.parse(sessionStorage.getItem("waste-recycling-access-demo")!).access,
  );
  const finish = page.getByRole("button", { name: "Buchung abschließen", exact: true });
  await finish.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Demo-Buchung abgeschlossen" })).toBeFocused();
  await expect(page.getByRole("link", { name: "Zu den Services", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Simulation starten", exact: true })).toBeVisible();
  // The route transition can finish rendering its metadata after the interactive content.
  await expect(page).toHaveTitle("Abfall APP");
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath("buchung-abgeschlossen.png"), fullPage: true });
  // Larger text must reflow naturally; the compact desktop layout never clips content.
  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  await page.screenshot({ path: testInfo.outputPath("booking-large-text.png"), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  );
  // Exercise a common fallback font as well as the platform's default system font.
  await page.addStyleTag({ content: "body { font-family: Arial, sans-serif; }" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  );
  await page.getByRole("link", { name: "Zu den Services", exact: true }).click();
  await expect(page).toHaveURL(/\/services$/);
  await page.goto("/demo/services/recyclinghof-24-7/zufahrtskarte");
  const after = await page.evaluate(
    () => JSON.parse(sessionStorage.getItem("waste-recycling-access-demo")!).access,
  );
  expect(after.reference).toBe(before.reference);
  expect(after.status).toBe("authorized");
  expect(after.events).toEqual(before.events);
  expect(writes).toHaveLength(1);
});

test("hält die mobile Navigation oberhalb der Geräte-Ecken und den Footer erreichbar", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo/services");
  const nav = page.getByRole("navigation", { name: "Mobile Hauptnavigation" });
  const box = (await nav.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(12);
  expect(box.x + box.width).toBeLessThanOrEqual(390 - 12);
  expect(box.y + box.height).toBeLessThanOrEqual(844 - 12);
  await expect(nav.getByRole("link", { name: "Start", exact: true })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Services", exact: true })).toBeVisible();
  const selector = page.getByRole("contentinfo").getByLabel("Kommune auswählen");
  await selector.scrollIntoViewIfNeeded();
  const footerControl = (await selector.boundingBox())!;
  expect(footerControl.y + footerControl.height).toBeLessThanOrEqual(box.y);
  await page.screenshot({ path: testInfo.outputPath("mobile-navigation.png"), fullPage: true });
});

test("verwirft beschädigte Altdaten ohne die Navigation zu blockieren", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() =>
    sessionStorage.setItem(
      "waste-recycling-access-demo",
      JSON.stringify({
        access: {
          reference: "DEMO-Z-0123456789AB",
          accessToken: "synthetic",
          events: [],
          accessWindowStart: "ungueltig",
        },
        credential: "DEMO-TV-22",
        itemDescription: "Fernseher",
        licensePlate: "DEMO-TV-22",
        method: "license-plate",
        plannedArrival: "ungueltig",
      }),
    ),
  );
  await page.goto("/demo/services/recyclinghof-24-7/simulation");
  await expect(page.getByRole("heading", { name: "Noch kein Zugang vorhanden" })).toBeVisible();
  await page.getByRole("link", { name: "Zugang beantragen", exact: true }).click();
  await expect(page.getByRole("button", { name: "Zufahrtskarte erstellen" })).toBeEnabled();
  expect(errors).toEqual([]);
});

test("bleibt bei gesperrtem Sitzungsspeicher bis zur Simulation bedienbar", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, "sessionStorage", {
      get() {
        throw new DOMException("Gesperrt", "SecurityError");
      },
    });
  });
  await page.goto("/demo/services/recyclinghof-24-7");
  await page.getByLabel(/synthetische Testdaten/).check();
  await page.getByRole("button", { name: "Zufahrtskarte erstellen" }).click();
  await expect(page).toHaveURL(/\/zufahrtskarte$/);
  await page.getByRole("link", { name: "Simulation starten", exact: true }).click();
  await expect(page).toHaveURL(/\/simulation$/);
  await page.getByRole("button", { name: "Ankunft jetzt scannen" }).click();
  await expect(page.getByText("Schranke geöffnet", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("gibt eine ausbleibende Antwort frei und wiederholt denselben Antrag idempotent", async ({
  page,
}) => {
  test.setTimeout(45_000);
  const keys: string[] = [];
  await page.route("**/v1/recycling-access/requests", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    keys.push(route.request().headers()["idempotency-key"]);
    if (keys.length > 1) return route.continue();
    // Deliberately never answer the first request. The client must recover by itself.
  });
  await page.goto("/demo/services/recyclinghof-24-7");
  await page.getByLabel(/synthetische Testdaten/).check();
  await page.getByRole("button", { name: "Zufahrtskarte erstellen" }).click();
  await expect(page.locator(".access-request-status")).toContainText(
    "Die Verbindung antwortet nicht",
    { timeout: 20_000 },
  );
  await expect(page.getByRole("button", { name: "Zufahrtskarte erstellen" })).toBeEnabled();
  await page.getByRole("button", { name: "Zufahrtskarte erstellen" }).click();
  await expect(page).toHaveURL(/\/zufahrtskarte$/);
  expect(keys).toHaveLength(2);
  expect(keys[1]).toBe(keys[0]);
});
