"use client";

import { colorContrast, isMunicipalityViewEnabled } from "@waste/api-client";
import designTokens from "@waste/design-tokens/tokens.json";
import type { CSSProperties, FormEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Card, Icon, StatusBadge } from "@waste/ui";
import { CLIENT_API_BASE_URL as API } from "../lib/client-api";
import type { TenantConfig } from "../lib/tenant-config";
import { ContainerShopShowcase } from "./container-shop-showcase";
import { RecyclingAccessShowcase } from "./recycling-access-showcase";
import { SiteHeader } from "./site-header";
import { MunicipalitySwitcher } from "./municipality-switcher";
import { WasteSortingShowcase } from "./waste-sorting-showcase";

type Address = { id: string; displayLabel: string };
type Collection = { id: string; wasteTypeLabel: string; effectiveDate: string; status: string };
type GuideEntry = { id: string; name: string; disposalRoute: string; notes: string };
type Site = {
  id: string;
  name: string;
  address: string;
  openingHours: string;
  openNow: boolean;
  latitude: number;
  longitude: number;
};
type Notice = { id: string; title: string; body: string };
type Slot = { id: string; date: string; timeWindow: string; remainingCapacity: number };
type Rule = { preparationInstructions: string; items: { id: string; label: string }[] };
type CaseCreated = { reference: string; accessToken: string; status: string; createdAt: string };
type CaseDetail = {
  reference: string;
  subject: string;
  status: string;
  summary: string;
  events: { publicLabel: string; occurredAt: string }[];
};

export type CitizenView =
  | "home"
  | "calendar"
  | "guide"
  | "sites"
  | "services"
  | "sorting"
  | "complaint"
  | "bulk"
  | "access"
  | "containerShop";

type ServiceView = "services" | "sorting" | "complaint" | "bulk" | "access" | "containerShop";

const serviceViews: ServiceView[] = [
  "services",
  "sorting",
  "complaint",
  "bulk",
  "access",
  "containerShop",
];

function isServiceView(view: CitizenView): view is ServiceView {
  return serviceViews.includes(view as ServiceView);
}

const viewTitles: Record<
  Exclude<
    CitizenView,
    "home" | "services" | "sorting" | "complaint" | "bulk" | "access" | "containerShop"
  >,
  { eyebrow: string; title: string; text: string }
> = {
  calendar: {
    eyebrow: "Abfuhrkalender",
    title: "Alle Abholtermine auf einen Blick",
    text: "Abholadresse im Kopf wechseln, Abfallarten filtern und zwischen Liste und Quartalsansicht wechseln.",
  },
  guide: {
    eyebrow: "Abfall-ABC",
    title: "Was gehört wohin?",
    text: "Gegenstand suchen und den passenden Entsorgungsweg für die Pilotkommune finden.",
  },
  sites: {
    eyebrow: "Standorte",
    title: "Entsorgungsmöglichkeiten in Ihrer Nähe",
    text: "Öffnungszeiten prüfen, Standort auswählen und die Kartenansicht öffnen.",
  },
};

const servicePageTitles: Record<Exclude<ServiceView, "services">, string> = {
  sorting: "SortierKompass",
  complaint: "Problem melden",
  bulk: "Sperrmüll bestellen",
  access: "24/7-Zugang zum Recyclinghof",
  containerShop: "Container-Shop",
};

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, options);
  if (!response.ok) {
    const problem = (await response.json().catch(() => null)) as { detail?: string } | null;
    throw new Error(problem?.detail ?? `Anfrage fehlgeschlagen (${response.status}).`);
  }
  return response.json() as Promise<T>;
}

const statusLabel: Record<string, string> = {
  planned: "Geplant",
  moved: "Verschoben",
  cancelled: "Entfällt",
  additional: "Zusatztermin",
  received: "Eingegangen",
  "in-review": "In Prüfung",
  "in-progress": "In Bearbeitung",
  completed: "Erledigt",
  closed: "Abgeschlossen",
};

const defectCategoryLabels: Record<string, string> = {
  "bin-not-emptied": "Tonne nicht geleert",
  "illegal-dumping": "Wilde Ablagerung",
  "damaged-bin": "Behälter beschädigt",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("de-DE", {
    weekday: "short",
    day: "2-digit",
    month: "long",
  }).format(new Date(`${value}T12:00:00`));
}

const calendarWeekdays = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

function calendarMonths(reference = new Date()) {
  return Array.from(
    { length: 3 },
    (_, offset) => new Date(reference.getFullYear(), reference.getMonth() + offset, 1),
  );
}

function calendarDays(month: Date): Array<number | null> {
  const leadingEmptyDays = (month.getDay() + 6) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: Array<number | null> = [
    ...Array.from({ length: leadingEmptyDays }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function calendarDateKey(month: Date, day: number) {
  const monthNumber = String(month.getMonth() + 1).padStart(2, "0");
  return `${month.getFullYear()}-${monthNumber}-${String(day).padStart(2, "0")}`;
}

export function CitizenPilot({
  config,
  tenantKey,
  view = "home",
  accessPage = "request",
}: {
  config: TenantConfig;
  tenantKey: string;
  view?: CitizenView;
  accessPage?: "request" | "pass" | "simulation";
}) {
  const features = config.enabledFeatures;
  const [addressQuery, setAddressQuery] = useState("");
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressSearchCompleted, setAddressSearchCompleted] = useState(false);
  const [address, setAddress] = useState<Address | null>(null);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [noticesUpdatedAt, setNoticesUpdatedAt] = useState<Date | null>(null);
  const [sites, setSites] = useState<Site[]>([]);
  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(null);
  const [guideQuery, setGuideQuery] = useState("");
  const [guideHumor, setGuideHumor] = useState(false);
  const [onlyPackaging, setOnlyPackaging] = useState(false);
  const [defectCategory, setDefectCategory] = useState("bin-not-emptied");
  const [defectDescription, setDefectDescription] = useState("");
  const [guide, setGuide] = useState<GuideEntry[]>([]);
  const [guideSearchCompleted, setGuideSearchCompleted] = useState(false);
  const [lastGuideQuery, setLastGuideQuery] = useState("");
  const [rules, setRules] = useState<Rule | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [lastCase, setLastCase] = useState<CaseCreated | null>(null);
  const [lastCaseSummary, setLastCaseSummary] = useState<string | null>(null);
  const [lastNotificationEmail, setLastNotificationEmail] = useState<string | null>(null);
  const [caseDetail, setCaseDetail] = useState<CaseDetail | null>(null);

  const [excludedWasteTypes, setExcludedWasteTypes] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState("Demo-Daten werden geladen …");
  const guideRequestId = useRef(0);
  const addressResultsRef = useRef<HTMLDivElement>(null);

  const loadAddressData = useCallback(
    async (selected: Address) => {
      setAddress(selected);
      localStorage.setItem(`waste-address-${tenantKey}`, JSON.stringify(selected));
      const query = new URLSearchParams({ tenantId: tenantKey, addressId: selected.id });
      const [nextCollections, nextNotices, nextSlots] = await Promise.all([
        features.calendar
          ? request<Collection[]>(`/v1/addresses/${selected.id}/collections?tenantId=${tenantKey}`)
          : Promise.resolve([]),
        features.notices ? request<Notice[]>(`/v1/notices?${query}`) : Promise.resolve([]),
        features.bulkWaste ? request<Slot[]>(`/v1/bulk-waste/slots?${query}`) : Promise.resolve([]),
      ]);
      setCollections(nextCollections);
      setNotices(nextNotices);
      setNoticesUpdatedAt(new Date());
      setSlots(nextSlots);
      setMessage(`${selected.displayLabel} ist ausgewählt.`);
    },
    [features.calendar, features.notices, features.bulkWaste, tenantKey],
  );

  useEffect(() => {
    void Promise.all([
      (features.sites
        ? request<Site[]>(`/v1/sites?tenantId=${tenantKey}`)
        : Promise.resolve([])
      ).then((items) => {
        setSites(items);
        setSelectedSiteId((current) => current ?? items[0]?.id ?? null);
      }),
      (features.bulkWaste
        ? request<Rule>(`/v1/bulk-waste/rules?tenantId=${tenantKey}`)
        : Promise.resolve(null)
      ).then(setRules),
      request<Address[]>(
        `/v1/addresses/search?tenantId=${tenantKey}&q=${encodeURIComponent(config.serviceArea.city)}`,
      ).then((items) => {
        const stored = localStorage.getItem(`waste-address-${tenantKey}`);
        let storedId: string | undefined;
        if (stored) {
          try {
            storedId = (JSON.parse(stored) as Address).id;
          } catch {
            localStorage.removeItem(`waste-address-${tenantKey}`);
          }
        }
        const selected =
          items.find((item) => item.id === storedId) ??
          items.find((item) => item.id === "demo-musterstrasse-12") ??
          items[0];
        if (selected) return loadAddressData(selected);
        return undefined;
      }),
    ]).catch((error: Error) => setMessage(error.message));
  }, [config.serviceArea.city, features.sites, features.bulkWaste, loadAddressData, tenantKey]);

  useEffect(() => {
    if (!address || !features.notices) return undefined;
    const interval = window.setInterval(() => {
      const query = new URLSearchParams({ tenantId: tenantKey, addressId: address.id });
      void request<Notice[]>(`/v1/notices?${query}`)
        .then((items) => {
          setNotices(items);
          setNoticesUpdatedAt(new Date());
        })
        .catch((error: Error) => setMessage(error.message));
    }, 10_000);
    return () => window.clearInterval(interval);
  }, [address, features.notices, tenantKey]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const stored = localStorage.getItem(`waste-filter-${tenantKey}`);
      if (!stored) return;
      try {
        setExcludedWasteTypes(new Set(JSON.parse(stored) as string[]));
      } catch {
        localStorage.removeItem(`waste-filter-${tenantKey}`);
      }
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [tenantKey]);

  useEffect(() => {
    if (!lastCase || (view !== "complaint" && view !== "bulk")) return;
    const timeout = window.setTimeout(() => {
      document.getElementById("case-confirmation")?.scrollIntoView({ block: "start" });
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [lastCase, view]);

  const nextCollection = collections[0];
  const wasteTypes = useMemo(
    () => Array.from(new Set(collections.map((item) => item.wasteTypeLabel))),
    [collections],
  );
  const filteredCollections = collections.filter(
    (item) =>
      !excludedWasteTypes.has(item.wasteTypeLabel) &&
      (!onlyPackaging || /gelb|verpackung/i.test(item.wasteTypeLabel)),
  );
  const displayedCollections = filteredCollections;
  const selectedSite = sites.find((site) => site.id === selectedSiteId) ?? sites[0];
  const mapUrl = selectedSite
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${selectedSite.longitude - 0.018}%2C${selectedSite.latitude - 0.012}%2C${selectedSite.longitude + 0.018}%2C${selectedSite.latitude + 0.012}&layer=mapnik&marker=${selectedSite.latitude}%2C${selectedSite.longitude}`
    : null;
  const surfaceColor = config.branding.surfaceColor ?? designTokens.decoration.surface;
  const highlightColor = config.branding.highlightColor ?? designTokens.decoration.highlight;
  const surfaceHeadingColor =
    Math.min(
      colorContrast(config.branding.primaryColor, surfaceColor),
      colorContrast(config.branding.primaryColor, highlightColor),
    ) >= 4.5
      ? config.branding.primaryColor
      : designTokens.text.strong;
  const style = {
    "--tenant-primary": config.branding.primaryColor,
    "--tenant-info": config.branding.infoColor,
    "--tenant-surface": surfaceColor,
    "--tenant-highlight": highlightColor,
    "--tenant-surface-heading": surfaceHeadingColor,
  } as CSSProperties;

  async function searchAddresses(event: FormEvent) {
    event.preventDefault();
    try {
      const normalized = addressQuery.trim().toLocaleLowerCase("de-DE");
      const query = [config.name, config.shortName]
        .map((value) => value.toLocaleLowerCase("de-DE"))
        .includes(normalized)
        ? config.serviceArea.city
        : addressQuery;
      const items = await request<Address[]>(
        `/v1/addresses/search?tenantId=${tenantKey}&q=${encodeURIComponent(query)}`,
      );
      setAddresses(items);
      setAddressSearchCompleted(true);
      setMessage(
        items.length ? `${items.length} Demo-Adresse(n) gefunden.` : "Keine Demo-Adresse gefunden.",
      );
      window.requestAnimationFrame(() => addressResultsRef.current?.focus());
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  async function refreshNotices() {
    if (!address) return;
    try {
      const query = new URLSearchParams({ tenantId: tenantKey, addressId: address.id });
      setNotices(await request<Notice[]>(`/v1/notices?${query}`));
      setNoticesUpdatedAt(new Date());
      setMessage("Aktuelle Hinweise wurden neu geladen.");
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  const findGuide = useCallback(
    async (query: string) => {
      const requestId = ++guideRequestId.current;
      const humorous = /^(ehefrau|ehemann|partner|partnerin)$/i.test(query.trim());
      setGuideHumor(humorous);
      setLastGuideQuery(query);
      setGuide([]);
      setGuideSearchCompleted(humorous);
      if (humorous) return;
      try {
        const entries = await request<GuideEntry[]>(
          `/v1/waste-guide/search?tenantId=${tenantKey}&q=${encodeURIComponent(query)}`,
        );
        if (requestId === guideRequestId.current) {
          setGuide(entries);
          setGuideSearchCompleted(true);
        }
      } catch (error) {
        if (requestId === guideRequestId.current) setMessage((error as Error).message);
      }
    },
    [tenantKey],
  );

  async function searchGuide(event: FormEvent) {
    event.preventDefault();
    await findGuide(guideQuery.trim());
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const timer = window.setTimeout(() => {
      if (view === "guide" && params.get("q")) {
        setGuideQuery(params.get("q")!);
        void findGuide(params.get("q")!);
      }
      if (view === "calendar") setOnlyPackaging(params.get("abfall") === "verpackungen");
    }, 0);
    return () => window.clearTimeout(timer);
  }, [view, findGuide]);

  async function submitDefect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const files = data
      .getAll("attachments")
      .filter((item): item is File => item instanceof File && item.size > 0);
    try {
      const created = await request<CaseCreated>("/v1/cases/defects", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({
          tenantId: tenantKey,
          category: data.get("category"),
          address: data.get("address"),
          description: data.get("description"),
          occurredAt: new Date(String(data.get("occurredAt"))).toISOString(),
          contactEmail: data.get("email") || null,
          consent: data.get("consent") === "on",
          attachmentNames: files.slice(0, 3).map((file) => file.name),
        }),
      });
      setLastCase(created);
      const category = String(data.get("category"));
      setLastCaseSummary(
        `${defectCategoryLabels[category] ?? category} · ${String(data.get("address"))}`,
      );
      const email = String(data.get("email") ?? "").trim();
      setLastNotificationEmail(email || null);
      setMessage(
        email
          ? `Meldung ${created.reference} wurde angelegt. Die Bestätigung wird an ${email} versendet.`
          : `Meldung ${created.reference} wurde angelegt.`,
      );
      form.reset();
      setDefectCategory("bin-not-emptied");
      setDefectDescription("");
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  async function submitBulk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!address) {
      setMessage("Bitte zuerst eine Adresse auswählen.");
      return;
    }
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const created = await request<CaseCreated>("/v1/bulk-waste/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({
          tenantId: tenantKey,
          addressId: address.id,
          pickupAddress: String(data.get("pickupAddress") ?? "").trim() || null,
          slotId: data.get("slotId"),
          items: [{ itemTypeId: data.get("itemTypeId"), quantity: Number(data.get("quantity")) }],
          contactEmail: data.get("email") || null,
          consent: data.get("consent") === "on",
        }),
      });
      setLastCase(created);
      const selectedItem = rules?.items.find((item) => item.id === data.get("itemTypeId"));
      const selectedSlot = slots.find((slot) => slot.id === data.get("slotId"));
      setLastCaseSummary(
        `${Number(data.get("quantity"))} × ${selectedItem?.label ?? "Gegenstand"} · ${String(data.get("pickupAddress"))}${
          selectedSlot ? ` · ${formatDate(selectedSlot.date)}, ${selectedSlot.timeWindow}` : ""
        }`,
      );
      setLastNotificationEmail(null);
      setMessage(`Sperrmüllauftrag ${created.reference} wurde angelegt.`);
      form.reset();
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  async function loadCase() {
    if (!lastCase) return;
    try {
      setCaseDetail(
        await request<CaseDetail>(
          `/v1/cases/${lastCase.reference}?accessToken=${lastCase.accessToken}`,
        ),
      );
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  function resetCase() {
    setLastCase(null);
    setLastCaseSummary(null);
    setLastNotificationEmail(null);
    setCaseDetail(null);
  }

  function renderCaseConfirmation() {
    if (!lastCase) return null;
    return (
      <Card
        as="section"
        className="case-confirmation-inline"
        id="case-confirmation"
        aria-live="polite"
      >
        <StatusBadge tone="success">Erfolgreich übermittelt</StatusBadge>
        <p className="eyebrow">Bestätigung</p>
        <h2>Ihr Vorgang: {lastCase.reference}</h2>
        {lastCaseSummary && <p className="case-confirmation-inline__summary">{lastCaseSummary}</p>}
        <p>Bewahren Sie diese Referenz für den geschützten Pilot-Test auf.</p>
        {lastNotificationEmail && (
          <p className="mail-confirmation">
            Die Bestätigung wurde an <strong>{lastNotificationEmail}</strong> versendet.
          </p>
        )}
        <div className="case-confirmation-inline__actions">
          <button type="button" onClick={() => void loadCase()}>
            Status abrufen
          </button>
          <button className="secondary-button" type="button" onClick={resetCase}>
            {view === "bulk" ? "Weitere Abholung bestellen" : "Weitere Meldung erfassen"}
          </button>
        </div>
        {caseDetail && (
          <Card className="case-detail" elevation="flat">
            <h3>{caseDetail.subject}</h3>
            <p>{caseDetail.summary}</p>
            <ol>
              {caseDetail.events.map((item) => (
                <li key={item.occurredAt}>{item.publicLabel}</li>
              ))}
            </ol>
          </Card>
        )}
      </Card>
    );
  }

  return (
    <div className={`app-shell municipality-surfaces view-${view}`} style={style}>
      <SiteHeader
        addressLabel={address?.displayLabel}
        config={config}
        tenantKey={tenantKey}
        view={view}
      />
      <main id="main-content" tabIndex={-1}>
        <p
          className={
            view === "home" &&
            features.calendar &&
            address &&
            message === `${address.displayLabel} ist ausgewählt.`
              ? "visually-hidden"
              : "live-message"
          }
          role="status"
        >
          {message}
        </p>
        {view !== "home" && !isServiceView(view) && (
          <header className="page-intro">
            <h1>
              {view === "calendar"
                ? onlyPackaging
                  ? "Abholtermine · Gelbe Tonne / Gelber Sack"
                  : "Abholtermine"
                : viewTitles[view].title}
            </h1>
          </header>
        )}
        {isServiceView(view) && view !== "services" && (
          <h1 className="visually-hidden">{servicePageTitles[view]}</h1>
        )}
        {view === "services" && (
          <section className="service-hub home-section" aria-labelledby="services-title">
            <header className="service-hub__intro">
              <p className="eyebrow">Digitale Services</p>
              <h1 id="services-title">Services</h1>
              <p>Wählen Sie die passende Aufgabe. Jeder Service öffnet auf einer eigenen Seite.</p>
            </header>
            <div className="service-grid">
              {features.sortingShowcase && (
                <a href={`/${tenantKey}/services/sortierkompass`}>
                  <span>
                    <Icon name="camera" />
                  </span>
                  <strong>SortierKompass</strong>
                  <small>Gegenstand erkennen und richtig entsorgen</small>
                </a>
              )}
              {features.defectCases && (
                <a href={`/${tenantKey}/services/maengel/new`}>
                  <span>
                    <Icon name="warning" />
                  </span>
                  <strong>Problem melden</strong>
                  <small>Reklamation oder wilden Abfall erfassen</small>
                </a>
              )}
              {features.bulkWaste && (
                <a href={`/${tenantKey}/services/sperrmuell/new`}>
                  <span>
                    <Icon name="truck" />
                  </span>
                  <strong>Sperrmüll bestellen</strong>
                  <small>Gegenstände und Abholtermin auswählen</small>
                </a>
              )}
              {config.enabledFeatures.recyclingAccessShowcase && (
                <a href={`/${tenantKey}/services/recyclinghof-24-7`}>
                  <span>
                    <Icon name="recycle" />
                  </span>
                  <strong>24/7-Zugang</strong>
                  <small>Nachtabgabe mit Tor-Simulation testen</small>
                </a>
              )}
              {features.containerShopShowcase && (
                <a href={`/${tenantKey}/services/container-shop`}>
                  <span>
                    <Icon name="container" />
                  </span>
                  <strong>Container-Shop</strong>
                  <small>Größen vergleichen · Pilot-Vorschau</small>
                </a>
              )}
            </div>
          </section>
        )}
        {view === "home" && (
          <section className="home-hero" aria-labelledby="page-title">
            {features.calendar ? (
              <Card as="article" className="collection-hero">
                <Icon className="collection-hero__icon" name="truck" />
                <div className="collection-hero__topline">
                  <p className="eyebrow">Nächste Abholung</p>
                  <StatusBadge tone="success">
                    {nextCollection ? statusLabel[nextCollection.status] : "Adresse wählen"}
                  </StatusBadge>
                </div>
                <h1 id="page-title">
                  {nextCollection ? formatDate(nextCollection.effectiveDate) : "Ihre Termine"}
                </h1>
                <p className="collection-type">
                  {nextCollection?.wasteTypeLabel ?? "Wählen Sie eine Demo-Adresse aus."}
                </p>
                <p className="collection-address">
                  {address?.displayLabel ?? "Noch keine Adresse gewählt"}
                </p>
              </Card>
            ) : (
              <Card as="article" className="collection-hero">
                <h1 id="page-title">Willkommen in {config.shortName}</h1>
                <p>Ihre kommunalen Angebote auf einen Blick.</p>
              </Card>
            )}
            {isMunicipalityViewEnabled(features, "services") && (
              <Card as="aside" className="quick-actions" elevation="flat">
                <p className="eyebrow">Direkt erledigen</p>
                <h2>Was möchten Sie tun?</h2>
                <nav aria-label="Schnellaktionen">
                  {features.sortingShowcase && (
                    <a href={`/${tenantKey}/services/sortierkompass`}>
                      <span>
                        <Icon name="camera" />
                      </span>
                      <strong>
                        Sortier
                        <wbr />
                        Kompass
                      </strong>
                      <small>Beispielfoto prüfen</small>
                    </a>
                  )}
                  {features.defectCases && (
                    <a href={`/${tenantKey}/services/maengel/new`}>
                      <span>
                        <Icon name="warning" />
                      </span>
                      <strong>Problem melden</strong>
                      <small>Formular öffnen</small>
                    </a>
                  )}
                  {features.bulkWaste && (
                    <a href={`/${tenantKey}/services/sperrmuell/new`}>
                      <span>
                        <Icon name="truck" />
                      </span>
                      <strong>Sperrmüll</strong>
                      <small>Termin wählen</small>
                    </a>
                  )}
                  {config.enabledFeatures.recyclingAccessShowcase && (
                    <a href={`/${tenantKey}/services/recyclinghof-24-7`}>
                      <span>
                        <Icon name="recycle" />
                      </span>
                      <strong>24/7-Zugang</strong>
                      <small>Zufahrt buchen</small>
                    </a>
                  )}
                </nav>
              </Card>
            )}
            <nav className="home-service-highlights" aria-label="Weitere Angebote">
              {features.wasteGuide && (
                <a className="is-yellow-bag" href={`/${tenantKey}/abfall-abc?q=Gelber%20Sack`}>
                  <span>
                    <Icon name="bag" />
                  </span>
                  <strong>Gelber Sack</strong>
                  <small>Was gehört hinein?</small>
                  <Icon className="home-service-highlights__arrow" name="chevron-right" />
                </a>
              )}
              {features.calendar && (
                <a className="is-yellow-bin" href={`/${tenantKey}/kalender?abfall=verpackungen`}>
                  <span>
                    <Icon name="bin" />
                  </span>
                  <strong>Gelbe Tonne</strong>
                  <small>Leerungen im Kalender</small>
                  <Icon className="home-service-highlights__arrow" name="chevron-right" />
                </a>
              )}
              {features.containerShopShowcase && (
                <a className="is-container" href={`/${tenantKey}/services/container-shop`}>
                  <span>
                    <Icon name="container" />
                  </span>
                  <strong>Container-Shop</strong>
                  <small>Größen vergleichen</small>
                  <Icon className="home-service-highlights__arrow" name="chevron-right" />
                </a>
              )}
            </nav>
          </section>
        )}
        {view === "calendar" && (
          <section className="home-section" id="kalender">
            <h2 className="visually-hidden">
              <span>
                <Icon name="calendar" />
              </span>
              Die nächsten Termine
            </h2>
            {onlyPackaging && (
              <p className="packaging-filter-note">
                Nur Verpackungsabholungen.{" "}
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setOnlyPackaging(false)}
                >
                  Alle Abfallarten anzeigen
                </button>
              </p>
            )}
            {wasteTypes.length > 0 && (
              <fieldset className="collection-filter">
                <legend>Abfallarten anzeigen</legend>
                <div>
                  {wasteTypes.map((wasteType) => (
                    <label key={wasteType}>
                      <input
                        checked={!excludedWasteTypes.has(wasteType)}
                        onChange={(event) => {
                          const next = new Set(excludedWasteTypes);
                          if (event.currentTarget.checked) next.delete(wasteType);
                          else next.add(wasteType);
                          setExcludedWasteTypes(next);
                          localStorage.setItem(
                            `waste-filter-${tenantKey}`,
                            JSON.stringify(Array.from(next)),
                          );
                        }}
                        type="checkbox"
                      />
                      {wasteType}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <div className="quarter-calendar" id="quarter-calendar">
              {calendarMonths().map((month) => (
                <section className="calendar-month" key={month.toISOString()}>
                  <h3>
                    {new Intl.DateTimeFormat("de-DE", {
                      month: "long",
                      year: "numeric",
                    }).format(month)}
                  </h3>
                  <table
                    className="calendar-grid"
                    aria-label={month.toLocaleDateString("de-DE", {
                      month: "long",
                      year: "numeric",
                    })}
                  >
                    <thead>
                      <tr>
                        {calendarWeekdays.map((weekday) => (
                          <th className="calendar-weekday" key={weekday} scope="col">
                            {weekday}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from(
                        { length: Math.ceil(calendarDays(month).length / 7) },
                        (_, week) => (
                          <tr key={week}>
                            {Array.from({ length: 7 }, (_, weekday) => {
                              const day = calendarDays(month)[week * 7 + weekday];
                              if (day == null)
                                return <td className="calendar-day is-empty" key={weekday} />;
                              const dateKey = calendarDateKey(month, day);
                              const events = filteredCollections.filter(
                                (item) => item.effectiveDate === dateKey,
                              );
                              return (
                                <td
                                  className={
                                    events.length ? "calendar-day has-events" : "calendar-day"
                                  }
                                  key={weekday}
                                  aria-label={`${day}. ${month.toLocaleDateString("de-DE", { month: "long" })}${events.length ? `: ${events.map((item) => item.wasteTypeLabel).join(", ")}` : ": kein Termin"}`}
                                >
                                  <span>{day}</span>
                                  {events.map((item) => (
                                    <small
                                      className={`calendar-event is-${item.status}`}
                                      key={item.id}
                                      title={item.wasteTypeLabel}
                                    >
                                      {(
                                        {
                                          Papier: "Papier",
                                          Leichtverpackungen: "Gelb",
                                          Restabfall: "Rest",
                                          Bioabfall: "Bio",
                                        } as Record<string, string>
                                      )[item.wasteTypeLabel] ?? item.wasteTypeLabel}
                                    </small>
                                  ))}
                                </td>
                              );
                            })}
                          </tr>
                        ),
                      )}
                    </tbody>
                  </table>
                </section>
              ))}
            </div>
            <details className="calendar-list-details">
              <summary>Alle Termine als Liste anzeigen ({displayedCollections.length})</summary>
              <ul className="calendar-agenda">
                {displayedCollections.map((item) => (
                  <li key={item.id}>
                    <time dateTime={item.effectiveDate}>{formatDate(item.effectiveDate)}</time>
                    <strong>{item.wasteTypeLabel}</strong>
                    <small>{statusLabel[item.status] ?? item.status}</small>
                  </li>
                ))}
              </ul>
            </details>
          </section>
        )}
        {view === "sorting" && <WasteSortingShowcase tenantKey={tenantKey} features={features} />}
        {view === "containerShop" && (
          <ContainerShopShowcase prices={config.containerPrices ?? {}} />
        )}
        {(view === "home" || view === "guide") && (features.wasteGuide || features.notices) && (
          <section className="home-section split-section" id="abfall-abc">
            {features.wasteGuide && (
              <Card as="article" className="guide-card">
                <p className="eyebrow">Abfall-ABC</p>
                <h2 className="section-title">
                  <span>
                    <Icon name="recycle" />
                  </span>
                  Wohin damit?
                </h2>
                <form className="search-form" onSubmit={searchGuide}>
                  <label>
                    Gegenstand
                    <input
                      value={guideQuery}
                      onChange={(event) => {
                        setGuideQuery(event.target.value);
                        setGuideSearchCompleted(false);
                      }}
                      placeholder="z. B. Akku"
                      minLength={2}
                      required
                    />
                  </label>
                  <button type="submit">Suchen</button>
                </form>
                <div className="guide-examples" aria-label="Suchbeispiele">
                  {["Styropor", "Batterien", "Toaster", "Gelber Sack", "Lacke"].map((term) => (
                    <button
                      className="secondary-button"
                      key={term}
                      type="button"
                      onClick={() => {
                        setGuideQuery(term);
                        void findGuide(term);
                      }}
                    >
                      {term}
                    </button>
                  ))}
                </div>
                <div className="result-stack" aria-live="polite">
                  {guideHumor && (
                    <article>
                      <h3>Menschen sind kein Abfall 🙂</h3>
                      <p>
                        Hier hilft vielleicht ein gemeinsamer Kaffee statt einer Mülltonne. Für
                        Styropor haben wir dagegen einen Entsorgungsweg.
                      </p>
                    </article>
                  )}
                  {guide.map((item) => (
                    <article key={item.id}>
                      <h3>{item.name}</h3>
                      <p>
                        <strong>{item.disposalRoute}</strong>
                      </p>
                      <p>{item.notes}</p>
                    </article>
                  ))}
                  {guideSearchCompleted && !guideHumor && guide.length === 0 && (
                    <article className="guide-empty-result" role="status">
                      <StatusBadge tone="warning">Noch nicht im Abfall-ABC</StatusBadge>
                      <h3>Kein Eintrag für „{lastGuideQuery}“</h3>
                      <p>
                        Für diesen Suchbegriff gibt es in {config.serviceArea.city} noch keine
                        eindeutige Entsprechung. Bitte entsorgen Sie den Gegenstand nicht auf
                        Verdacht.
                      </p>
                      <a
                        className="button-link"
                        href={`mailto:${config.serviceArea.email}?subject=${encodeURIComponent(
                          `Fehlender Begriff im Abfall-ABC: ${lastGuideQuery}`,
                        )}&body=${encodeURIComponent(
                          `Im Abfall-ABC für ${config.serviceArea.city} wurde nach „${lastGuideQuery}“ gesucht, aber kein Eintrag gefunden. Bitte prüfen und gegebenenfalls ergänzen.`,
                        )}`}
                      >
                        <Icon name="megaphone" /> Begriff an die Redaktion melden
                      </a>
                      <small>
                        Erst mit dem Klick wird Ihr E-Mail-Programm geöffnet. Die Suche wird nicht
                        unbemerkt gespeichert.
                      </small>
                    </article>
                  )}
                </div>
              </Card>
            )}
            {features.notices && (
              <Card as="article" className="updates-card" id="hinweise">
                <div className="updates-card__head">
                  <div>
                    <p className="eyebrow">Aktuelle Hinweise</p>
                    <h2 className="section-title">
                      <span>
                        <Icon name="megaphone" />
                      </span>
                      Was ist wichtig?
                    </h2>
                  </div>
                  <button
                    className="refresh-button"
                    onClick={() => void refreshNotices()}
                    type="button"
                  >
                    Aktualisieren
                  </button>
                </div>
                {notices.map((notice) => (
                  <article key={notice.id}>
                    <h3>{notice.title}</h3>
                    <p>{notice.body}</p>
                  </article>
                ))}
                {notices.length === 0 && <p>Für Ihre Adresse liegen derzeit keine Hinweise vor.</p>}
                {noticesUpdatedAt && (
                  <small className="updated-at">
                    Zuletzt aktualisiert:{" "}
                    {noticesUpdatedAt.toLocaleTimeString("de-DE", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    Uhr
                  </small>
                )}
              </Card>
            )}
          </section>
        )}
        {view === "home" && (
          <section className="home-section" id="adresse">
            <p className="eyebrow">Adresse</p>
            <h2 className="section-title">
              <span>
                <Icon name="home" />
              </span>
              Abholadresse auswählen
            </h2>
            <p id="address-purpose">
              Für diese Adresse zeigen wir Ihre Abholtermine und örtlichen Hinweise.
              {address && (
                <>
                  {" "}
                  Aktuell ausgewählt: <strong>{address.displayLabel}</strong>.
                </>
              )}
            </p>
            <form className="search-form" onSubmit={searchAddresses}>
              <label>
                Straße, Hausnummer, Ort oder Postleitzahl
                <input
                  value={addressQuery}
                  onChange={(event) => setAddressQuery(event.target.value)}
                  placeholder={`z. B. Musterstraße 12 oder ${config.serviceArea.city}`}
                  aria-describedby="address-purpose address-demo-hint"
                  minLength={2}
                  required
                />
              </label>
              <button type="submit">Suchen</button>
            </form>
            <p className="search-hint" id="address-demo-hint">
              Demo: Hier finden Sie Beispieladressen in {config.serviceArea.city}. Suchen Sie nach
              Straße oder Ort und wählen Sie anschließend einen Treffer aus.
            </p>
            {addressSearchCompleted && (
              <div className="address-results" ref={addressResultsRef} tabIndex={-1}>
                <div className="address-results__head">
                  <h3>
                    {addresses.length ? `${addresses.length} Treffer` : "Keine Adresse gefunden"}
                  </h3>
                  <button type="button" onClick={() => setAddressSearchCompleted(false)}>
                    Schließen
                  </button>
                </div>
                <div className="result-list">
                  {addresses.map((item) => (
                    <button
                      className={
                        address?.id === item.id ? "result-button is-selected" : "result-button"
                      }
                      key={item.id}
                      onClick={() => {
                        void loadAddressData(item);
                        setAddressSearchCompleted(false);
                        setAddressQuery("");
                      }}
                      type="button"
                    >
                      <Icon name="map-pin" />
                      {item.displayLabel}
                    </button>
                  ))}
                </div>
                {addresses.length === 0 && (
                  <p>
                    Für diese Kommune sind momentan nur synthetische Adressen in{" "}
                    <strong>{config.serviceArea.city}</strong> hinterlegt.
                  </p>
                )}
              </div>
            )}
          </section>
        )}
        {view === "sites" && (
          <section className="home-section" id="standorte">
            <p className="eyebrow">Standorte</p>
            <h2 className="section-title">
              <span>
                <Icon name="map-pin" />
              </span>
              Entsorgungsmöglichkeiten
            </h2>
            <div className="site-explorer">
              <div className="map-panel">
                {mapUrl ? (
                  <iframe
                    className="site-map"
                    loading="lazy"
                    src={mapUrl}
                    title={`Karte für ${selectedSite.name}`}
                  />
                ) : (
                  <div className="site-map site-map--empty">Karte wird geladen …</div>
                )}
                <div className="map-panel__footer">
                  <span>
                    <Icon name="info" /> Kartendaten © OpenStreetMap
                  </span>
                  {selectedSite && (
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${selectedSite.latitude}&mlon=${selectedSite.longitude}#map=16/${selectedSite.latitude}/${selectedSite.longitude}`}
                      rel="noreferrer"
                      target="_blank"
                    >
                      Große Karte öffnen <Icon name="chevron-right" />
                    </a>
                  )}
                </div>
              </div>
              <div className="site-list">
                {sites.map((site, index) => (
                  <Card
                    as="article"
                    className={site.id === selectedSite?.id ? "site-card is-selected" : "site-card"}
                    elevation="flat"
                    key={site.id}
                  >
                    <span className="site-card__marker" aria-hidden="true">
                      {index + 1}
                    </span>
                    <div>
                      <h3>{site.name}</h3>
                      <p>
                        {site.address}
                        <br />
                        {site.openingHours}
                      </p>
                      <button
                        className="map-select"
                        onClick={() => setSelectedSiteId(site.id)}
                        type="button"
                      >
                        <Icon name="map-pin" /> Auf Karte zeigen
                      </button>
                    </div>
                    <StatusBadge tone={site.openNow ? "success" : "neutral"}>
                      {site.openNow ? "Jetzt geöffnet" : "Geschlossen"}
                    </StatusBadge>
                  </Card>
                ))}
              </div>
            </div>
          </section>
        )}
        {view === "access" && config.enabledFeatures.recyclingAccessShowcase && (
          <RecyclingAccessShowcase
            page={accessPage}
            site={sites.find((site) => site.id === "site-north") ?? sites[0] ?? null}
            tenantKey={tenantKey}
          />
        )}
        {view === "complaint" && (
          <section
            className="home-section form-grid service-task service-task--complaint"
            id="meldung"
          >
            <div className="service-task__intro">
              <span className="service-task__visual" aria-hidden="true">
                <Icon name="warning" />
              </span>
              <div>
                <p className="eyebrow">Reklamation</p>
                <h2 className="section-title">
                  <span>
                    <Icon name="warning" />
                  </span>
                  Problem melden
                </h2>
                <p>Vorlage auswählen und bei Bedarf ergänzen.</p>
                <div className="problem-templates" aria-label="Meldungsvorlagen">
                  {[
                    {
                      label: "Abfall auf dem Gehweg",
                      category: "illegal-dumping",
                      text: "Auf dem Gehweg liegt abgelagerter Abfall. Bitte prüfen und entfernen.",
                    },
                    {
                      label: "Tonne nicht geleert",
                      category: "bin-not-emptied",
                      text: "Meine rechtzeitig bereitgestellte Tonne wurde am vorgesehenen Abholtag nicht geleert.",
                    },
                    {
                      label: "Tonne beschädigt",
                      category: "damaged-bin",
                      text: "Meine Abfalltonne ist beschädigt. Bitte den Behälter prüfen und eine Reparatur oder einen Austausch veranlassen.",
                    },
                  ].map((example) => (
                    <button
                      className="problem-template"
                      key={example.label}
                      type="button"
                      onClick={() => {
                        setDefectCategory(example.category);
                        setDefectDescription(example.text);
                      }}
                    >
                      <strong>{example.label}</strong>
                      <span>{example.text}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {lastCase ? (
              renderCaseConfirmation()
            ) : (
              <form className="waste-card waste-card--raised pilot-form" onSubmit={submitDefect}>
                <label>
                  Kategorie
                  <select
                    name="category"
                    value={defectCategory}
                    onChange={(event) => setDefectCategory(event.target.value)}
                    required
                  >
                    <option value="bin-not-emptied">Tonne nicht geleert</option>
                    <option value="illegal-dumping">Wilde Ablagerung</option>
                    <option value="damaged-bin">Behälter beschädigt</option>
                  </select>
                </label>
                <label>
                  Ort oder Adresse
                  <input
                    name="address"
                    defaultValue={address?.displayLabel}
                    minLength={4}
                    required
                  />
                </label>
                <label>
                  Zeitpunkt
                  <input name="occurredAt" type="datetime-local" required />
                </label>
                <label>
                  Beschreibung
                  <textarea
                    name="description"
                    minLength={10}
                    maxLength={2000}
                    value={defectDescription}
                    onChange={(event) => setDefectDescription(event.target.value)}
                    required
                  />
                </label>
                <label>
                  E-Mail (optional)
                  <input name="email" type="email" />
                </label>
                <label>
                  Fotos auswählen (max. 3; im Pilot nur Dateinamen)
                  <input name="attachments" type="file" accept="image/*" multiple />
                </label>
                <label className="check">
                  <input name="consent" type="checkbox" required /> Ich stimme der Verarbeitung in
                  der isolierten Demo-Umgebung zu.
                </label>
                <button type="submit">Meldung absenden</button>
              </form>
            )}
          </section>
        )}
        {view === "bulk" && (
          <section
            className="home-section form-grid service-task service-task--bulk"
            id="sperrmuell"
          >
            <div className="service-task__intro">
              <span className="service-task__visual" aria-hidden="true">
                <Icon name="truck" />
              </span>
              <div>
                <p className="eyebrow">Sperrmüll</p>
                <h2 className="section-title">
                  <span>
                    <Icon name="truck" />
                  </span>
                  Abholung bestellen
                </h2>
                <p>{rules?.preparationInstructions}</p>
              </div>
            </div>
            {lastCase ? (
              renderCaseConfirmation()
            ) : (
              <form className="waste-card waste-card--raised pilot-form" onSubmit={submitBulk}>
                <label className="form-full">
                  Abholadresse
                  <input
                    name="pickupAddress"
                    defaultValue={address?.displayLabel ?? ""}
                    minLength={4}
                    maxLength={240}
                    required
                  />
                  <small>
                    Bei Bedarf mit dem abweichenden Abholort innerhalb der Kommune überschreiben
                    (Demo).
                  </small>
                </label>
                <label>
                  Gegenstand
                  <select name="itemTypeId" required>
                    {rules?.items.map((item) => (
                      <option value={item.id} key={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Anzahl
                  <input name="quantity" type="number" min="1" max="10" defaultValue="1" required />
                </label>
                <label>
                  Termin
                  <select name="slotId" required>
                    {slots.map((slot) => (
                      <option value={slot.id} key={slot.id}>
                        {formatDate(slot.date)}, {slot.timeWindow} ({slot.remainingCapacity} frei)
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  E-Mail (optional)
                  <input name="email" type="email" />
                </label>
                <label className="check">
                  <input name="consent" type="checkbox" required /> Ich stimme der Verarbeitung in
                  der isolierten Demo-Umgebung zu.
                </label>
                <button type="submit">Verbindlich im Demo-System bestellen</button>
              </form>
            )}
          </section>
        )}
      </main>
      <footer className="site-footer" id="mehr">
        <div className="footer-inner">
          <p>
            <strong>{config.name}</strong>
            {" · "}
            {config.serviceArea.reportingOffice} · {config.serviceArea.city}
            <br />
            <a href={`tel:${config.serviceArea.phone}`}>{config.serviceArea.phone}</a> ·{" "}
            <a href={`mailto:${config.serviceArea.email}`}>{config.serviceArea.email}</a>
          </p>
          <nav aria-label="Fußnavigation">
            {features.notices && <a href={`/${tenantKey}#hinweise`}>Hinweise</a>}
            <a href={`/${tenantKey}#adresse`}>Abholadresse ändern</a>
            {features.defectCases && (
              <a href={`/${tenantKey}/services/maengel/new`}>Problem melden</a>
            )}
          </nav>
          <MunicipalitySwitcher config={config} tenantKey={tenantKey} />
        </div>
      </footer>
      <nav className="mobile-nav" aria-label="Mobile Hauptnavigation">
        <a aria-current={view === "home" ? "page" : undefined} href={`/${tenantKey}`}>
          <Icon name="home" />
          Start
        </a>
        {features.calendar && (
          <a
            aria-current={view === "calendar" ? "page" : undefined}
            href={`/${tenantKey}/kalender`}
          >
            <Icon name="calendar" />
            Kalender
          </a>
        )}
        {features.wasteGuide && (
          <a aria-current={view === "guide" ? "page" : undefined} href={`/${tenantKey}/abfall-abc`}>
            <Icon name="recycle" />
            ABC
          </a>
        )}
        {features.sites && (
          <a aria-current={view === "sites" ? "page" : undefined} href={`/${tenantKey}/standorte`}>
            <Icon name="map-pin" />
            Standorte
          </a>
        )}
        {isMunicipalityViewEnabled(features, "services") && (
          <a
            aria-current={isServiceView(view) ? "page" : undefined}
            href={`/${tenantKey}/services`}
          >
            <Icon name="info" />
            Services
          </a>
        )}
      </nav>
    </div>
  );
}
