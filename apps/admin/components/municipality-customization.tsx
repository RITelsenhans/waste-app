"use client";

import Image from "next/image";
import {
  containerCatalog,
  municipalityFeatures,
  municipalityLogos,
  whiteContrast,
} from "@waste/api-client";
import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { Icon } from "@waste/ui";
import { adminRequest } from "../lib/admin-api";

type Customization = {
  tenantId: string;
  name: string;
  shortName: string;
  city: string;
  reportingOffice: string;
  phone: string;
  email: string;
  primaryColor: string;
  infoColor: string;
  logoUrl: string;
  enabledFeatures: Record<string, boolean>;
  containerPrices: Record<string, number>;
};

const colorPalettes = [
  { name: "Regio", primary: "#C8102E", info: "#007D7A" },
  { name: "Stadtblau", primary: "#005A9C", info: "#007C91" },
  { name: "Kommunalgrün", primary: "#137333", info: "#39796B" },
  { name: "Violett", primary: "#6A3FA0", info: "#3A7D8C" },
  { name: "Warm", primary: "#A84300", info: "#8B6B00" },
];

export function MunicipalityCustomization({
  onMessage,
  onSaved,
  tenantId,
}: {
  onMessage: (message: string) => void;
  onSaved: (customization: Customization) => void;
  tenantId: string;
}) {
  const [customization, setCustomization] = useState<Customization | null>(null);
  const [primaryColor, setPrimaryColor] = useState("#C8102E");
  const [infoColor, setInfoColor] = useState("#007D7A");
  const [logoUrl, setLogoUrl] = useState("/regio-it-logo.png");
  const [features, setFeatures] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const primaryContrast = whiteContrast(primaryColor);
  const infoContrast = whiteContrast(infoColor);
  const contrastValid = primaryContrast >= 4.5 && infoContrast >= 4.5;

  useEffect(() => {
    let active = true;
    void adminRequest<Customization>(`/v1/admin/tenants/${encodeURIComponent(tenantId)}`)
      .then((item) => {
        if (!active) return;
        setCustomization(item);
        setLogoUrl(item.logoUrl);
        setFeatures(item.enabledFeatures);
        setPrimaryColor(item.primaryColor);
        setInfoColor(item.infoColor);
      })
      .catch((error: Error) => {
        if (active) onMessage(error.message);
      });
    return () => {
      active = false;
    };
  }, [onMessage, tenantId]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (!contrastValid || saving) return;
    setSaving(true);
    try {
      const updated = await adminRequest<Customization>(
        `/v1/admin/tenants/${encodeURIComponent(tenantId)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: form.get("name"),
            shortName: form.get("shortName"),
            city: form.get("city"),
            reportingOffice: form.get("reportingOffice"),
            phone: form.get("phone"),
            email: form.get("email"),
            primaryColor,
            infoColor,
            logoUrl,
            enabledFeatures: features,
            containerPrices: Object.fromEntries(
              containerCatalog.map((item) => [
                item.id,
                Math.round(Number(form.get(`price-${item.id}`)) * 100),
              ]),
            ),
          }),
        },
      );
      setCustomization(updated);
      onSaved(updated);
      onMessage(
        "Kommunenprofil gespeichert. Die Bürgeransicht übernimmt es beim nächsten Neuladen.",
      );
    } catch (error) {
      onMessage((error as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (!customization) return <p>Kommunenprofil wird geladen …</p>;

  return (
    <section className="municipality-panel" aria-labelledby="municipality-title">
      <p className="eyebrow">Auftritt und Funktionen</p>
      <h2 id="municipality-title">
        <span className="form-icon">
          <Icon name="map-pin" />
        </span>
        Kommune konfigurieren
      </h2>
      <p>
        Änderungen gelten nur für {customization.name}. Mit „Kommunenprofil speichern“ werden sie
        sofort veröffentlicht. Geöffnete Bürgeransichten übernehmen sie beim Neuladen.
      </p>
      <form className="waste-card waste-card--raised municipality-form" onSubmit={save}>
        <div className="form-section">
          <h3>Auftritt</h3>
          <div className="edit-grid">
            <label>
              Name der Kommune
              <input name="name" defaultValue={customization.name} required />
            </label>
            <label>
              Kurzname
              <input name="shortName" defaultValue={customization.shortName} required />
            </label>
            <label>
              Ort / Versorgungsgebiet
              <input name="city" defaultValue={customization.city} required />
            </label>
          </div>
        </div>
        <div className="form-section">
          <h3>Kontakt und Meldestelle</h3>
          <div className="edit-grid">
            <label>
              Zuständige Meldestelle
              <input name="reportingOffice" defaultValue={customization.reportingOffice} required />
            </label>
            <label>
              Telefonnummer
              <input name="phone" type="tel" defaultValue={customization.phone} required />
            </label>
            <label>
              E-Mail-Adresse
              <input name="email" type="email" defaultValue={customization.email} required />
            </label>
          </div>
        </div>
        <div className="form-section">
          <h3>Logo und Farben</h3>
          <label>
            Logo
            <select value={logoUrl} onChange={(event) => setLogoUrl(event.target.value)}>
              {municipalityLogos.map(([url, label]) => (
                <option key={url} value={url}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div
            className="municipality-preview"
            aria-label="Vorschau des Auftritts"
            style={{ borderColor: primaryColor }}
          >
            <Image
              src={logoUrl}
              alt="Ausgewähltes Kommunenlogo"
              width={171}
              height={59}
              unoptimized
            />
            <strong style={{ color: primaryColor }}>
              {customization.shortName} · Abfall &amp; Recycling
            </strong>
            <span style={{ backgroundColor: primaryColor, color: "white" }}>
              Beispiel einer Schaltfläche
            </span>
            <span style={{ borderLeft: `4px solid ${infoColor}` }}>Beispiel eines Hinweises</span>
          </div>
          <p className="field-help">Farbwelt auswählen oder darunter individuell anpassen.</p>
          <div className="palette-grid" aria-label="Vordefinierte Farbwelten">
            {colorPalettes.map((palette) => {
              const selected =
                palette.primary === primaryColor.toUpperCase() &&
                palette.info === infoColor.toUpperCase();
              return (
                <button
                  aria-pressed={selected}
                  className="palette-button"
                  key={palette.name}
                  onClick={() => {
                    setPrimaryColor(palette.primary);
                    setInfoColor(palette.info);
                  }}
                  type="button"
                >
                  <span style={{ background: palette.primary }} />
                  <span style={{ background: palette.info }} />
                  <strong>{palette.name}</strong>
                </button>
              );
            })}
          </div>
          <div className="color-grid">
            <label>
              Primärfarbe
              <input
                name="primaryColor"
                type="color"
                value={primaryColor}
                onChange={(event) => setPrimaryColor(event.target.value.toUpperCase())}
              />
            </label>
            <label>
              Informationsfarbe
              <input
                name="infoColor"
                type="color"
                value={infoColor}
                onChange={(event) => setInfoColor(event.target.value.toUpperCase())}
              />
            </label>
          </div>
        </div>
        <p role="status">
          Kontrast zu Weiß: Primärfarbe {primaryContrast.toFixed(1)}:1 (mindestens 4,5:1),
          Informationsfarbe {infoContrast.toFixed(1)}:1 (mindestens 4,5:1).
          {!contrastValid && " Bitte dunklere Farben wählen."}
        </p>
        <fieldset className="feature-options">
          <legend>Funktionen für {customization.shortName}</legend>
          <p>
            Ausgeschaltete Angebote verschwinden aus der Bürgeransicht. Neue Anfragen über diese
            Funktionen sind dann gesperrt. Bestehende Vorgänge bleiben abrufbar. Der SortierKompass
            benötigt das Abfall-ABC.
          </p>
          {municipalityFeatures.map(([key, label]) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={features[key] === true}
                disabled={key === "sortingShowcase" && features.wasteGuide !== true}
                onChange={(event) =>
                  setFeatures((current) => ({
                    ...current,
                    [key]: event.target.checked,
                    ...(key === "wasteGuide" && !event.target.checked
                      ? { sortingShowcase: false }
                      : {}),
                  }))
                }
              />
              {label}
            </label>
          ))}
        </fieldset>
        <fieldset className="feature-options">
          <legend>Container-Beispielpreise für {customization.shortName}</legend>
          <p>Bruttopreise in Euro für die Vergleichsvorschau. Es entstehen keine Bestellungen.</p>
          <div className="edit-grid">
            {containerCatalog.map((item) => (
              <label key={item.id}>
                {item.title} ({item.volume}) · EUR
                <input
                  name={`price-${item.id}`}
                  type="number"
                  min="0"
                  max="10000"
                  step="0.01"
                  defaultValue={(customization.containerPrices?.[item.id] ?? 0) / 100}
                  required
                />
              </label>
            ))}
          </div>
        </fieldset>
        <button type="submit" disabled={!contrastValid || saving}>
          {saving ? "Wird gespeichert …" : "Kommunenprofil speichern"}
        </button>
      </form>
    </section>
  );
}
