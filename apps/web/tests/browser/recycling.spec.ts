import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("simuliert den 24-7-Zugang vom Antrag bis zur geschlossenen Ausfahrt", async ({
  page,
}, testInfo) => {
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
  expect(scene!.height).toBeGreaterThanOrEqual(320);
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
  await expect(showcase.locator(".gate-message")).toContainText(
    "Ausfahrt abgeschlossen – Schranke geschlossen",
  );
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
