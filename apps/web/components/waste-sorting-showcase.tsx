"use client";

import { useEffect, useRef, useState } from "react";
import { Card, Icon, StatusBadge } from "@waste/ui";
import { LocalPhotoRecognition } from "./local-photo-recognition";
import { CLIENT_API_BASE_URL as API } from "../lib/client-api";

type GuideEntry = { id: string; name: string; disposalRoute: string; notes: string };
type SampleId = "batteries" | "toaster" | "jar";

const samples: Array<{
  id: SampleId;
  label: string;
  hint: string;
  query: string;
  scene: string;
}> = [
  {
    id: "batteries",
    label: "Batterien",
    hint: "AA-Zellen und Knopfzelle",
    query: "Batterien",
    scene: "batteries",
  },
  {
    id: "toaster",
    label: "Alter Toaster",
    hint: "Elektrogerät mit Kabel",
    query: "Toaster",
    scene: "toaster",
  },
  {
    id: "jar",
    label: "Marmeladenglas",
    hint: "Leeres Verpackungsglas",
    query: "Marmeladenglas",
    scene: "jar",
  },
];

export function WasteSortingShowcase({
  tenantKey,
  features,
}: {
  tenantKey: string;
  features: Record<string, boolean>;
}) {
  const [selectedId, setSelectedId] = useState<SampleId>("toaster");
  const [photoMode, setPhotoMode] = useState(false);
  const requestId = useRef(0);
  const [recognizedLabel, setRecognizedLabel] = useState<string | null>(null);
  const [results, setResults] = useState<GuideEntry[]>([]);
  const [state, setState] = useState<"ready" | "analysing" | "complete" | "error">("ready");
  const selected = samples.find((sample) => sample.id === selectedId) ?? samples[1];

  useEffect(() => {
    if (state !== "complete" && state !== "error") return;
    document.getElementById("sorting-result")?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "nearest",
    });
  }, [state]);

  async function analyse(query = selected.query, label: string | null = null) {
    const currentRequest = ++requestId.current;
    setRecognizedLabel(label);
    setState("analysing");
    setResults([]);
    try {
      const [response] = await Promise.all([
        fetch(`${API}/v1/waste-guide/search?tenantId=${tenantKey}&q=${encodeURIComponent(query)}`),
        new Promise((resolve) => window.setTimeout(resolve, 700)),
      ]);
      if (!response.ok) throw new Error(`Anfrage fehlgeschlagen (${response.status}).`);
      const entries = (await response.json()) as GuideEntry[];
      if (!entries[0]) throw new Error("Für dieses Beispiel wurde kein Entsorgungsweg gefunden.");
      if (currentRequest !== requestId.current) return;
      setResults(entries);
      setState("complete");
    } catch {
      if (currentRequest === requestId.current) setState("error");
    }
  }

  function selectSample(id: SampleId) {
    ++requestId.current;
    setSelectedId(id);
    setRecognizedLabel(null);
    setResults([]);
    setState("ready");
  }

  return (
    <section className="home-section sorting-showcase" id="sortierkompass">
      <div className="sorting-showcase__head">
        <div className="sorting-showcase__meta">
          <p className="eyebrow">Neu · Visuelle Entsorgungshilfe</p>
          <StatusBadge tone="info">Beispiele & lokale Fotoerkennung</StatusBadge>
        </div>
        <h2 className="section-title">
          <span>
            <Icon name="camera" />
          </span>
          SortierKompass
        </h2>
        <p className="sorting-showcase__lead">
          Gegenstand ansehen, kommunale Regeln zuordnen und den richtigen Entsorgungsweg sofort
          verstehen.
        </p>
      </div>

      <div className={`sorting-showcase__layout is-${state}`}>
        <div className="sorting-stage">
          <div className="sorting-mode" aria-label="Bildquelle wählen">
            <button
              type="button"
              className="secondary-button"
              aria-pressed={!photoMode}
              onClick={() => {
                setPhotoMode(false);
                selectSample(selectedId);
              }}
            >
              Beispielfotos
            </button>
            <button
              type="button"
              className="secondary-button"
              aria-pressed={photoMode}
              onClick={() => {
                setPhotoMode(true);
                selectSample(selectedId);
              }}
            >
              Eigenes Foto
            </button>
          </div>
          {!photoMode && (
            <>
              <div
                className={`sorting-stage__photo sorting-stage__photo--${selected.scene} ${state === "analysing" ? "is-analysing" : ""}`}
              >
                <span className="visually-hidden">
                  Synthetisches Beispielfoto: {selected.label}
                </span>
                <span className="sorting-stage__camera-label">
                  <Icon name="camera" /> Beispielfoto
                </span>
                {state === "analysing" && (
                  <span className="sorting-stage__scan" aria-hidden="true" />
                )}
                <button
                  className="sorting-stage__action"
                  disabled={state === "analysing"}
                  onClick={() => void analyse()}
                  type="button"
                >
                  <Icon name="scan" />
                  {state === "analysing" ? "Wird geprüft …" : "Beispielfoto prüfen"}
                </button>
              </div>

              <div aria-label="Synthetisches Beispielfoto auswählen" className="sorting-samples">
                {samples.map((sample) => (
                  <button
                    aria-pressed={selectedId === sample.id}
                    className={selectedId === sample.id ? "is-selected" : undefined}
                    key={sample.id}
                    onClick={() => selectSample(sample.id)}
                    type="button"
                  >
                    <span
                      className={`sorting-samples__thumb sorting-samples__thumb--${sample.scene}`}
                    />
                    <span>
                      <strong>{sample.label}</strong>
                      <small>{sample.hint}</small>
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
          {photoMode && (
            <LocalPhotoRecognition onConfirm={(match) => void analyse(match.query, match.label)} />
          )}
        </div>

        <Card as="article" className="sorting-result" id="sorting-result">
          <div className="sorting-result__topline">
            <span>Kommunale Zuordnung</span>
            <Icon name={state === "complete" ? "sparkles" : "scan"} />
          </div>

          {state === "complete" && results.length > 0 ? (
            <div className="sorting-result__content" aria-live="polite">
              <StatusBadge tone="success">
                {recognizedLabel ? "Foto-Vorschlag zugeordnet" : "Beispiel zugeordnet"}
              </StatusBadge>
              <p className="sorting-result__object">{recognizedLabel ?? selected.label}</p>
              {results.length > 1 && (
                <p>
                  Mehrere Entsorgungswege passen. Bitte Material und Herkunft anhand der Hinweise
                  unterscheiden.
                </p>
              )}
              {results.map((result) => (
                <div key={result.id} className="sorting-guide-option">
                  <h3>{result.name}</h3>
                  <div className="sorting-result__route">
                    <small>Empfohlener Entsorgungsweg</small>
                    <strong>{result.disposalRoute}</strong>
                  </div>
                  <p>{result.notes}</p>
                </div>
              ))}
              <div className="sorting-result__actions">
                {features.sites && (
                  <a className="button-link" href={`/${tenantKey}/standorte`}>
                    <Icon name="map-pin" /> Standort finden
                  </a>
                )}
                {results.some((entry) => /elektro/i.test(entry.name)) &&
                  features.recyclingAccessShowcase && (
                    <a href={`/${tenantKey}/services/recyclinghof-24-7`}>24/7-Abgabe ansehen →</a>
                  )}
              </div>
            </div>
          ) : (
            <div className="sorting-result__empty" aria-live="polite">
              <span className="sorting-result__number">01</span>
              <h3>
                {state === "analysing"
                  ? "Kommunale Regeln werden geprüft …"
                  : photoMode
                    ? "Foto lokal erkennen"
                    : selected.label}
              </h3>
              <p>
                {state === "error"
                  ? "Der Entsorgungsweg konnte gerade nicht geladen werden. Bitte erneut versuchen."
                  : state === "analysing"
                    ? "Die Auswahl wird mit dem kommunalen Demo-Abfall-ABC abgeglichen."
                    : photoMode
                      ? "Wählen Sie ein Foto. Nach Ihrer Bestätigung zeigen wir die passenden kommunalen Hinweise."
                      : "Wählen Sie ein Beispiel und starten Sie die transparente Demo-Zuordnung."}
              </p>
            </div>
          )}
        </Card>
      </div>

      <p className="sorting-showcase__disclaimer">
        <Icon name="info" />
        <span>
          Die drei Beispielfotos verwenden feste Demo-Zuordnungen. Eigene Fotos werden lokal
          ausgewertet und nicht versendet. Vorschläge müssen bestätigt werden; die Entsorgungsregeln
          stammen aus dem kommunalen Abfall-ABC.
        </span>
      </p>
    </section>
  );
}
