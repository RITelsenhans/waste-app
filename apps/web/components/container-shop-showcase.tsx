"use client";

import { useState } from "react";
import { containerCatalog } from "@waste/api-client";
import { Card, Icon, StatusBadge } from "@waste/ui";

export function ContainerShopShowcase({ prices }: { prices: Record<string, number> }) {
  const [selectedId, setSelectedId] = useState<string>("compact");
  const selected = containerCatalog.find((item) => item.id === selectedId)!;
  const euro = (cents: number) =>
    new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(cents / 100);
  return (
    <section className="home-section container-shop" id="container-shop">
      <header className="container-shop__intro">
        <div className="container-shop__title">
          <span aria-hidden="true">
            <Icon name="container" />
          </span>
          <h2>Container auswählen</h2>
        </div>
        <StatusBadge tone="info">Beispielpreise · keine Bestellung</StatusBadge>
      </header>
      <div className="container-shop__grid" aria-label="Containergrößen">
        {containerCatalog.map((option) => (
          <button
            type="button"
            className="container-choice"
            aria-pressed={selectedId === option.id}
            key={option.id}
            onClick={() => setSelectedId(option.id)}
          >
            <Icon name={option.icon} />
            <strong>
              {option.volume} · {option.title}
            </strong>
            <span>{option.capacity}</span>
            <b>{prices[option.id] == null ? "Preis nicht gepflegt" : euro(prices[option.id])}</b>
          </button>
        ))}
      </div>
      <Card as="article" className="container-detail" aria-live="polite">
        <h3>
          {selected.title} · {selected.volume}
        </h3>
        <dl>
          <div>
            <dt>Maße und Fassungsvermögen</dt>
            <dd>
              {selected.dimensions}
              <br />
              {selected.capacity}
            </dd>
          </div>
          <div>
            <dt>Geeignete Materialien</dt>
            <dd>{selected.materials}</dd>
          </div>
          <div>
            <dt>Nicht enthalten</dt>
            <dd>{selected.excludes}</dd>
          </div>
          <div>
            <dt>Beispielprojekt</dt>
            <dd>{selected.example}</dd>
          </div>
        </dl>
        <p>
          <strong>Demo-Leistungsumfang:</strong> Lieferung, Abholung und 7 Tage Standzeit.
          Beispiel-Bruttopreis, frei in der Kommunenpflege konfigurierbar.
        </p>
      </Card>
      <p className="container-demo-note">
        Alle Angaben sind synthetische Beispiele. Reale Annahmebedingungen, Gewichtslimits,
        Stellplatz und Genehmigung werden vor einer späteren Bestellung geprüft.
      </p>
    </section>
  );
}
