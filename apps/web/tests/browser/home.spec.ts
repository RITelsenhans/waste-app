import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("bietet die öffentliche Kommunenauswahl ohne Anmeldung", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "Welche Kommune möchten Sie öffnen?" }),
  ).toBeVisible();
  await expect(page.locator(".municipality-grid a")).toHaveCount(2);

  await page.goto("/demo");
  await expect(page.getByText("Stadt Aachen", { exact: true })).toHaveCount(1);
  await expect(page.getByLabel("Kommune auswählen")).toHaveCount(1);
});

test("ordnet Marke, Navigation und Adresse in einer ruhigen Desktop-Zeile", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/demo");

  const brand = await page.locator(".brand-link").boundingBox();
  const navigation = await page.getByRole("navigation", { name: "Hauptnavigation" }).boundingBox();
  const address = await page.locator(".address-label").boundingBox();
  expect(brand).not.toBeNull();
  expect(navigation).not.toBeNull();
  expect(address).not.toBeNull();
  expect(navigation!.x).toBeGreaterThan(brand!.x + brand!.width - 4);
  expect(address!.x).toBeGreaterThan(navigation!.x + navigation!.width - 4);
  expect(
    Math.abs(navigation!.y + navigation!.height / 2 - (brand!.y + brand!.height / 2)),
  ).toBeLessThan(8);
});

test("verlinkt die fünf Kernaufgaben stabil und markiert die aktive Seite", async ({ page }) => {
  await page.goto("/demo/standorte");

  const navigation = page.getByRole("navigation", { name: "Hauptnavigation" });
  await expect(navigation.getByRole("link", { name: "Kalender" })).toHaveAttribute(
    "href",
    "/demo/kalender",
  );
  await expect(navigation.getByRole("link", { name: "Standorte" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Entsorgungsmöglichkeiten in Ihrer Nähe",
  );
  await page.setViewportSize({ width: 1366, height: 900 });
  const heading = page.getByRole("heading", { level: 1 });
  const headingSize = await heading.evaluate((element) => ({
    height: element.getBoundingClientRect().height,
    lineHeight: Number.parseFloat(getComputedStyle(element).lineHeight),
  }));
  expect(headingSize.height).toBeLessThanOrEqual(headingSize.lineHeight + 1);
});

test("lädt die kompakte personalisierte Aachen-Pilotstartseite", async ({ page }) => {
  await page.goto("/demo");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    /^(Mo|Di|Mi|Do|Fr|Sa|So)\., \d{2}\. [\p{L}]+$/u,
  );
  await expect(page.locator(".collection-address")).toHaveText("Musterstraße 12, 52062 Aachen");
  await expect(page.locator("#kalender")).toHaveCount(0);
  await expect(page.locator("#sortierkompass")).not.toBeVisible();
  const additionalServices = page.getByRole("navigation", { name: "Weitere Angebote" });
  await expect(additionalServices.getByRole("link", { name: /Gelber Sack/ })).toHaveAttribute(
    "href",
    "/demo/abfall-abc?q=Gelber%20Sack",
  );
  await expect(additionalServices.getByRole("link", { name: /Gelbe Tonne/ })).toHaveAttribute(
    "href",
    "/demo/kalender?abfall=verpackungen",
  );
  await expect(additionalServices.getByRole("link", { name: /Container-Shop/ })).toHaveAttribute(
    "href",
    "/demo/services/container-shop",
  );
  await expect(page.locator(".collection-hero .waste-status-badge")).toHaveCSS(
    "border-top-width",
    "0px",
  );
  const notices = await page.locator("#hinweise").boundingBox();
  const address = await page.locator("#adresse").boundingBox();
  expect(notices).not.toBeNull();
  expect(address).not.toBeNull();
  expect(address!.y).toBeGreaterThan(notices!.y + notices!.height - 4);
});

test("aktualisiert eine gespeicherte Demo-Adresse auf den aktuellen Aachen-Datensatz", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "waste-address-demo",
      JSON.stringify({
        id: "demo-musterstrasse-12",
        displayLabel: "Musterstraße 12, 52062 Demo-Stadt",
      }),
    );
  });

  await page.goto("/demo");
  await expect(page.locator(".collection-address")).toHaveText("Musterstraße 12, 52062 Aachen");
});

test("durchsucht das Abfall-ABC auf einer direkt verlinkbaren Seite", async ({ page }) => {
  await page.goto("/demo/abfall-abc");

  await page.getByLabel("Gegenstand", { exact: true }).first().fill("Akku");
  await page.getByRole("button", { name: "Suchen" }).click();
  await expect(page.getByRole("heading", { name: "Batterien" })).toBeVisible();
  await expect(page.getByText("Nicht in den Restabfall werfen.")).toBeVisible();
});

test("erklärt einen fehlenden Begriff und bietet eine bewusste Redaktionsmeldung an", async ({
  page,
}) => {
  await page.goto("/demo/abfall-abc");

  await page.getByLabel("Gegenstand", { exact: true }).fill("Quantenkomposter");
  await page.getByRole("button", { name: "Suchen" }).click();

  await expect(
    page.getByRole("heading", { name: "Kein Eintrag für „Quantenkomposter“" }),
  ).toBeVisible();
  await expect(
    page.getByText(/Bitte entsorgen Sie den Gegenstand nicht auf Verdacht/),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Begriff an die Redaktion melden" })).toHaveAttribute(
    "href",
    /mailto:.*Quantenkomposter/,
  );
});

test("ordnet im SortierKompass synthetische Beispielfotos kommunalen Regeln zu", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/demo");
  await expect(page.getByRole("link", { name: /SortierKompass/ })).toHaveAttribute(
    "href",
    "/demo/services/sortierkompass",
  );
  await page.goto("/demo/services/sortierkompass");
  const sorter = page.locator("#sortierkompass");

  await expect(sorter.getByRole("heading", { name: "SortierKompass" })).toBeVisible();
  await expect(sorter.getByRole("button", { name: /Alter Toaster/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const samplePhoto = await sorter.locator(".sorting-stage__photo").boundingBox();
  expect(samplePhoto).not.toBeNull();
  expect(samplePhoto!.height).toBeLessThanOrEqual(170);
  await expect(sorter.getByRole("button", { name: "Beispielfoto prüfen" })).toBeInViewport();
  await sorter.getByRole("button", { name: "Beispielfoto prüfen" }).click();
  await expect(sorter.getByText("Beispiel zugeordnet")).toBeVisible();
  await expect(sorter.getByRole("heading", { name: "Elektrogeräte" })).toBeVisible();
  await expect(sorter.getByText(/Am Recyclinghof oder über die Rücknahme/)).toBeVisible();

  await sorter.getByRole("button", { name: "Batterien", exact: true }).click();
  await sorter.getByRole("button", { name: "Beispielfoto prüfen" }).click();
  await expect(sorter.getByRole("heading", { name: "Batterien" })).toBeVisible();
  await expect(sorter.getByText("Nicht in den Restabfall werfen.")).toBeVisible();
});

test("verteilt die fünf digitalen Services auf eigene Seiten", async ({ page }) => {
  await page.goto("/demo/services");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Services");
  await expect(page.getByText("Anliegen direkt erledigen")).toHaveCount(0);
  await expect(page.locator(".service-grid a")).toHaveCount(5);
  const serviceGrid = page.locator(".service-grid");
  await expect(serviceGrid.getByRole("link", { name: /SortierKompass/ })).toHaveAttribute(
    "href",
    "/demo/services/sortierkompass",
  );
  await expect(serviceGrid.getByRole("link", { name: /Problem melden/ })).toHaveAttribute(
    "href",
    "/demo/services/maengel/new",
  );
  await expect(serviceGrid.getByRole("link", { name: /Sperrmüll bestellen/ })).toHaveAttribute(
    "href",
    "/demo/services/sperrmuell/new",
  );
  await expect(serviceGrid.getByRole("link", { name: /24\/7-Zugang/ })).toHaveAttribute(
    "href",
    "/demo/services/recyclinghof-24-7",
  );
  await expect(serviceGrid.getByRole("link", { name: /Container-Shop/ })).toHaveAttribute(
    "href",
    "/demo/services/container-shop",
  );
  await expect(page.locator("#sortierkompass, #meldung, #sperrmuell, #nachtzugang")).toHaveCount(0);
});

test("zeigt den Container-Shop als ehrliche, klickbare Pilot-Vorschau", async ({ page }) => {
  await page.goto("/demo/services/container-shop");

  await expect(page.getByRole("heading", { name: "Container auswählen" })).toBeVisible();
  await expect(page.locator(".container-choice")).toHaveCount(3);
  await expect(page.locator(".container-shop__intro .waste-status-badge")).toHaveCSS(
    "border-top-width",
    "0px",
  );
  await expect(page.getByText("Beispielpreise · keine Bestellung")).toBeVisible();
  await expect(page.getByRole("button", { name: /bestellen/i })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Entsorgungsweg prüfen" })).toHaveCount(0);
  await page.getByRole("button", { name: /1 m³ · Projekt-Sack/ }).click();
  await expect(page.locator(".container-detail")).toContainText("1.000 Liter");
  await expect(page.locator(".container-detail")).toContainText("Ziegel und Fliesen");
});

test("verwendet auf allen Service-Seiten die helle Servicefläche ohne redundanten Rücksprung", async ({
  page,
}) => {
  await page.goto("/demo/services/sortierkompass");
  await expect(page.getByRole("link", { name: "Alle Services" })).toHaveCount(0);
  await expect(page.getByText("Beispiele & lokale Fotoerkennung")).toBeVisible();
  const sortingBackground = await page
    .locator("#sortierkompass")
    .evaluate((element) => getComputedStyle(element).backgroundImage);

  await page.goto("/demo/services/maengel/new");
  await expect(page.getByRole("link", { name: "Alle Services" })).toHaveCount(0);
  await expect(page.locator("#meldung")).toHaveCSS("background-image", sortingBackground);

  await page.goto("/demo/services/sperrmuell/new");
  await expect(page.locator("#sperrmuell")).toHaveCSS("background-image", sortingBackground);

  await page.goto("/demo/services/recyclinghof-24-7");
  await expect(page.locator("#nachtzugang")).toHaveCSS("background-image", sortingBackground);
  await expect(page.locator("#nachtzufahrt")).toHaveCount(0);
});

test("legt eine synthetische Reklamation an und ruft ihren Status ab", async ({ page }) => {
  await page.goto("/demo/services/maengel/new");

  await page.getByLabel("Ort oder Adresse").fill("Musterstraße 12, Aachen");
  await page.getByLabel("Zeitpunkt").fill("2026-07-31T10:30");
  await page.getByLabel("Beschreibung").fill("Die Restabfalltonne wurde heute nicht geleert.");
  await page
    .getByLabel(/isolierten Demo-Umgebung/)
    .first()
    .check();
  await page.getByRole("button", { name: "Meldung absenden" }).click();

  await expect(page.getByRole("heading", { name: /Ihr Vorgang: DEMO-/ })).toBeVisible();
  await page.getByRole("button", { name: "Status abrufen" }).click();
  await expect(page.getByText("Meldung eingegangen")).toBeVisible();
});

test("zeigt eine Sperrmüllbestellung unmittelbar mit Termin und Referenz an", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/demo/services/sperrmuell/new");

  await page.getByLabel(/isolierten Demo-Umgebung/).check();
  await page.getByRole("button", { name: "Verbindlich im Demo-System bestellen" }).click();

  const confirmation = page.locator("#case-confirmation");
  await expect(confirmation).toBeInViewport();
  await expect(confirmation.getByText("Erfolgreich übermittelt")).toBeVisible();
  await expect(confirmation.getByRole("heading", { name: /Ihr Vorgang: DEMO-/ })).toBeVisible();
  await expect(confirmation.getByText(/Elektrogroßgerät.*07:00–12:00/)).toBeVisible();
  await expect(
    confirmation.getByRole("button", { name: "Weitere Abholung bestellen" }),
  ).toBeVisible();
});

test("simuliert den 24-7-Zugang vom Antrag bis zur geschlossenen Ausfahrt", async ({ page }) => {
  await page.goto("/demo/services/recyclinghof-24-7");
  const showcase = page.locator("#nachtzugang");

  await expect(
    showcase.getByRole("heading", { name: "24/7-Zugang zum Recyclinghof" }),
  ).toBeVisible();
  await expect(showcase.getByText("Hardware-Simulation.")).toBeVisible();
  await expect(showcase.locator("#nachtzufahrt")).toHaveCount(0);
  await showcase.getByLabel(/synthetische Testdaten/).check();
  await showcase.getByRole("button", { name: "Zugang verbindlich simulieren" }).click();

  await expect(showcase.getByText("DEMO-TV-22", { exact: true })).toBeVisible();
  await expect(showcase.getByText("Zugang erteilt", { exact: true })).toBeVisible();
  const reference = (await showcase.locator(".access-request-status").innerText()).match(
    /DEMO-Z-[A-F0-9]{12}/,
  )?.[0];
  expect(reference).toBeDefined();
  await showcase.getByRole("link", { name: "Simulation starten", exact: true }).click();
  await expect(page).toHaveURL(/recyclinghof-24-7\/simulation$/);
  await expect(showcase.locator(".access-request-card")).toHaveCount(0);
  await page.reload();
  await expect(showcase.locator(".gate-message")).toContainText(reference!);
  await expect(showcase.locator(".journey-progress__stop")).toHaveCount(4);
  await showcase.getByRole("button", { name: "Ankunft jetzt scannen" }).click();
  await expect(showcase.getByText("Schranke geöffnet", { exact: true })).toBeVisible();
  await showcase.getByRole("button", { name: "Einfahrt jetzt bestätigen" }).click();
  await showcase.getByRole("button", { name: "Ausfahrt jetzt freigeben" }).click();
  await showcase.getByRole("button", { name: "Ausfahrt jetzt abschließen" }).click();

  await expect(page.getByRole("dialog", { name: "Beispielrechnung" })).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText("RegioConnect");
  await expect(page.getByRole("dialog")).toContainText("kein SAP-Beleg gebucht");
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.getByRole("button", { name: "Beispielrechnung schließen" }).click();
  await expect(showcase.getByText("Besuch abgeschlossen", { exact: true })).toBeVisible();
  await expect(showcase.locator(".journey-progress__stop.is-complete")).toHaveCount(4);
  await expect(showcase.locator(".gate-message")).toContainText(
    "Ausfahrt abgeschlossen – Schranke geschlossen",
  );
});

test("versendet eine Beschwerdebestätigung in das lokale Testpostfach", async ({
  page,
  request,
}) => {
  const recipient = `mailtest-${Date.now()}@example.invalid`;
  await page.goto("/demo/services/maengel/new");
  await page.getByLabel("Ort oder Adresse").fill("Musterstraße 12, Aachen");
  await page.getByLabel("Zeitpunkt").fill("2026-08-01T09:15");
  await page.getByLabel("Beschreibung").fill("Die Biotonne wurde heute nicht geleert.");
  await page.getByLabel("E-Mail (optional)").first().fill(recipient);
  await page
    .getByLabel(/isolierten Demo-Umgebung/)
    .first()
    .check();
  await page.getByRole("button", { name: "Meldung absenden" }).click();

  const heading = await page.getByRole("heading", { name: /Ihr Vorgang: DEMO-/ }).textContent();
  const reference = heading?.replace("Ihr Vorgang: ", "") ?? "";
  await expect
    .poll(
      async () => {
        const response = await request.get(
          `http://127.0.0.1:18025/view/latest.txt?query=${encodeURIComponent(`to:${recipient}`)}`,
        );
        return response.ok() ? await response.text() : "";
      },
      { timeout: 10_000 },
    )
    .toContain(reference);
});

test("unterstützt den Tastaturweg über den Sprunglink", async ({ page }) => {
  await page.goto("/demo");
  await page.keyboard.press("Tab");
  const skipLink = page.getByRole("link", { name: "Zum Hauptinhalt" });
  await expect(skipLink).toBeFocused();
  await skipLink.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
});

test("@visual bleibt bei 320 Pixeln ohne horizontalen Überlauf bedienbar", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/demo");
  await expect(page.locator(".collection-address")).toHaveText("Musterstraße 12, 52062 Aachen");

  const dimensions = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
  const sorterLink = page.getByRole("link", { name: /SortierKompass/ });
  const sorterLinkBox = await sorterLink.boundingBox();
  const sorterLabelBox = await sorterLink.locator("strong").boundingBox();
  expect(sorterLinkBox).not.toBeNull();
  expect(sorterLabelBox).not.toBeNull();
  expect(sorterLabelBox!.x).toBeGreaterThanOrEqual(sorterLinkBox!.x);
  expect(sorterLabelBox!.x + sorterLabelBox!.width).toBeLessThanOrEqual(
    sorterLinkBox!.x + sorterLinkBox!.width,
  );
  await expect(page.getByRole("navigation", { name: "Mobile Hauptnavigation" })).toBeVisible();
  await expect(page.getByRole("link", { name: "ABC", exact: true })).toBeVisible();
});

test("zeigt für einen unbekannten Mandanten einen verständlichen Fehlerzustand", async ({
  page,
}) => {
  await page.goto("/nicht-vorhanden");
  await expect(
    page.getByRole("heading", { level: 1, name: "Dieses Angebot ist hier nicht verfügbar." }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Kommune auswählen" })).toBeVisible();
});

test("Pflege-Unit zeigt Eingabeformulare und Vorgangsliste", async ({ page }) => {
  await page.goto("http://localhost:13001");
  await expect(page.getByLabel("Kommune auswählen")).toHaveValue("demo");
  await expect(page.getByLabel("Kommune auswählen")).toContainText("Stadt Aachen");
  await expect(page.getByRole("heading", { name: "Kommunale Daten pflegen" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Abfuhrtermin" })).toBeVisible();
  await page.getByRole("button", { name: "Vorgänge" }).click();
  await expect(page.getByRole("heading", { name: "Reklamationen und Aufträge" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Aktualisieren" })).toBeVisible();
});

test("zeigt eine interaktive Standortkarte und mehrere Demo-Adressen", async ({ page }) => {
  await page.goto("/demo/standorte");

  await expect(page.getByTitle(/Karte für/)).toBeVisible();
  await expect(page.getByRole("link", { name: /Große Karte öffnen/ })).toBeVisible();

  await page.goto("/demo");
  await page.getByLabel("Straße, Hausnummer, Ort oder Postleitzahl").fill("Aachen");
  await page.getByRole("button", { name: "Suchen" }).first().click();
  await expect(page.locator(".result-button")).toHaveCount(12);
});

test("zeigt die drei Kalendermonate zuerst und die Terminliste nur auf Wunsch", async ({
  page,
}) => {
  await page.goto("/demo/kalender");
  await expect(page.locator("#quarter-calendar")).toBeVisible();
  await expect(page.locator(".calendar-month")).toHaveCount(3);
  await expect(page.locator(".calendar-event").first()).toBeVisible();
  await expect(page.locator(".calendar-agenda")).not.toBeVisible();
  const calendar = await page.locator("#quarter-calendar").boundingBox();
  const list = await page.locator(".calendar-list-details").boundingBox();
  expect(calendar!.y).toBeLessThan(list!.y);
  await page.getByText(/Alle Termine als Liste anzeigen/).click();
  await expect(page.locator(".calendar-agenda strong").first()).toBeVisible();
});

test("speichert die Abfallartenfilter für den Kalender lokal", async ({ page }) => {
  await page.goto("/demo/kalender");
  const residualFilter = page.getByLabel("Restabfall", { exact: true });

  await expect(residualFilter).toBeChecked();
  await residualFilter.uncheck();
  await expect(page.locator("#kalender .calendar-event", { hasText: "Restabfall" })).toHaveCount(0);

  await page.reload();
  await expect(page.getByLabel("Restabfall", { exact: true })).not.toBeChecked();
});

test("der geöffnete Quartalskalender bleibt bei 320 Pixeln bedienbar", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/demo/kalender");

  const dimensions = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
  await expect(page.locator(".calendar-month")).toHaveCount(3);
});

test("findet Adressen auch über den gepflegten Kommunennamen", async ({ page, request }) => {
  const response = await request.get("http://127.0.0.1:18080/v1/tenants/demo/config");
  const config = (await response.json()) as { name: string };
  await page.goto("/demo");

  const addressSearch = page.getByLabel("Straße, Hausnummer, Ort oder Postleitzahl");
  await addressSearch.fill(config.name);
  await addressSearch.press("Enter");
  await expect(page.locator(".result-button")).toHaveCount(12);
});

test("lädt einen neu gepflegten Hinweis sichtbar nach", async ({ page, request }) => {
  const title = `Kurzfristiger Hinweis ${Date.now()}`;
  const created = await request.post("http://localhost:13001/admin-api/v1/admin/notices", {
    headers: { Origin: "http://localhost:13001" },
    data: {
      tenantId: "demo",
      addressId: null,
      noticeType: "service",
      title,
      body: "Dieser Hinweis wurde während des Browsertests gepflegt.",
      priority: "info",
      validFrom: "2020-01-01T00:00:00Z",
      validUntil: "2099-12-31T23:59:59Z",
    },
  });
  expect(created.ok()).toBeTruthy();
  const notice = (await created.json()) as { id: string };

  await page.goto("/demo");
  await page.getByRole("button", { name: "Aktualisieren" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();

  const removed = await request.delete(
    `http://localhost:13001/admin-api/v1/admin/notices/${notice.id}?tenantId=demo`,
    { headers: { Origin: "http://localhost:13001" } },
  );
  expect(removed.ok()).toBeTruthy();
});

test("Pflege-Unit bietet Bearbeiten und Löschen für Bestandsdaten", async ({ page }) => {
  await page.goto("http://localhost:13001");
  await page.getByRole("button", { name: "Bestand bearbeiten" }).click();
  await expect(
    page.getByRole("heading", { name: "Vorhandene Einträge ändern oder löschen" }),
  ).toBeVisible();
  await page
    .locator("summary")
    .filter({ hasText: /^Hinweise/ })
    .click();
  await expect(page.getByRole("button", { name: "Änderungen speichern" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Löschen" }).first()).toBeVisible();
});

test("Pflege-Unit hält Entwürfe zurück und protokolliert die Freigabe", async ({
  page,
  request,
}, testInfo) => {
  const title = `Freigabeprüfung ${testInfo.project.name} ${Date.now()}`;
  const created = await request.post("http://localhost:13001/admin-api/v1/admin/notices", {
    headers: { Origin: "http://localhost:13001" },
    data: {
      tenantId: "demo",
      addressId: null,
      noticeType: "service",
      title,
      body: "Dieser Hinweis wird erst nach der Sichtprüfung veröffentlicht.",
      priority: "info",
      validFrom: "2020-01-01T00:00:00Z",
      validUntil: "2099-12-31T23:59:59Z",
      publicationStatus: "draft",
    },
  });
  expect(created.ok()).toBeTruthy();
  const notice = (await created.json()) as { id: string };

  await page.goto("/demo");
  await expect(page.getByRole("heading", { name: title })).toHaveCount(0);

  await page.goto("http://localhost:13001");
  await page.getByRole("button", { name: "Bestand bearbeiten" }).click();
  await page
    .locator("summary")
    .filter({ hasText: /^Hinweise/ })
    .click();
  const form = page.locator(".editable-list form").filter({ hasText: title });
  await expect(form.getByText("Entwurf", { exact: true })).toBeVisible();
  await form.getByLabel("Freigabe").selectOption("published");
  await form.getByRole("button", { name: "Änderungen speichern" }).click();
  await expect(page.getByRole("status")).toContainText("veröffentlicht");

  await page.goto("/demo");
  await expect(page.getByRole("heading", { name: title })).toBeVisible();

  await page.goto("http://localhost:13001");
  await page.getByRole("button", { name: "Änderungsverlauf" }).click();
  const auditEntry = page
    .getByRole("listitem")
    .filter({ hasText: notice.id })
    .filter({ hasText: "Hinweis veröffentlicht" });
  await expect(auditEntry).toBeVisible();

  const removed = await request.delete(
    `http://localhost:13001/admin-api/v1/admin/notices/${notice.id}?tenantId=demo`,
    { headers: { Origin: "http://localhost:13001" } },
  );
  expect(removed.ok()).toBeTruthy();
});

test("Pflege-Unit zeigt das zentrale Kommunenprofil", async ({ page }) => {
  await page.goto("http://localhost:13001");
  await page.getByRole("button", { name: "Kommune" }).click();

  await expect(page.getByRole("heading", { name: "Kommune konfigurieren" })).toBeVisible();
  await expect(page.getByLabel("Name der Kommune")).not.toHaveValue("");
  await expect(page.getByLabel("Zuständige Meldestelle")).toHaveValue("Bürgerservice Abfall");
  await expect(page.getByRole("button", { name: "Regio" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Stadtblau" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Kommunenprofil speichern" })).toBeVisible();
});

test("Pflege-Vorgänge bleiben bei 320 Pixeln innerhalb der Seite", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("http://localhost:13001");
  await page.getByRole("button", { name: "Vorgänge" }).click();
  await expect(page.getByRole("heading", { name: "Reklamationen und Aufträge" })).toBeVisible();

  const dimensions = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
});
