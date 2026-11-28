"use client";

import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { Card, Icon, StatusBadge } from "@waste/ui";
import { CLIENT_API_BASE_URL as API } from "../lib/client-api";

type AccessEvent = { eventType: string; label: string; occurredAt: string };
type AccessRequest = {
  reference: string;
  accessToken: string;
  siteName: string;
  plannedArrivalAt: string;
  accessWindowStart: string;
  accessWindowEnd: string;
  itemDescription: string;
  identificationMethod: "code" | "license-plate";
  credential: string | null;
  credentialHint: string;
  status: "authorized" | "entry-granted" | "on-site" | "exit-granted" | "completed";
  gateState: "closed" | "open-entry" | "open-exit";
  nextSimulationEvent: "arrival-scan" | "entry-confirmed" | "exit-scan" | "exit-confirmed" | null;
  events: AccessEvent[];
};

type SiteSummary = { id: string; name: string };

type StoredAccessState = {
  access: AccessRequest | null;
  credential: string;
  itemDescription: string;
  licensePlate: string;
  method: "code" | "license-plate";
  plannedArrival: string;
};

function storageKey(tenantKey: string) {
  return `waste-recycling-access-${tenantKey}`;
}

function isStoredAccessState(value: unknown): value is StoredAccessState {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<StoredAccessState>;
  return (
    (candidate.access === null ||
      (typeof candidate.access === "object" &&
        typeof candidate.access.reference === "string" &&
        typeof candidate.access.accessToken === "string" &&
        Array.isArray(candidate.access.events))) &&
    typeof candidate.credential === "string" &&
    typeof candidate.itemDescription === "string" &&
    typeof candidate.licensePlate === "string" &&
    (candidate.method === "code" || candidate.method === "license-plate") &&
    typeof candidate.plannedArrival === "string"
  );
}

const statusLabels: Record<AccessRequest["status"], string> = {
  authorized: "Zugang erteilt",
  "entry-granted": "Einfahrt offen",
  "on-site": "Fahrzeug auf dem Hof",
  "exit-granted": "Ausfahrt offen",
  completed: "Besuch abgeschlossen",
};

const actionLabels: Record<Exclude<AccessRequest["nextSimulationEvent"], null>, string> = {
  "arrival-scan": "Ankunft jetzt scannen",
  "entry-confirmed": "Einfahrt jetzt bestätigen",
  "exit-scan": "Ausfahrt jetzt freigeben",
  "exit-confirmed": "Ausfahrt jetzt abschließen",
};

const journeySteps = [
  {
    eventType: "arrival-scan",
    title: "Ankunft",
    description: "Scanner erkennt Kennzeichen oder Code.",
    icon: "scan",
    scene: "arrival",
  },
  {
    eventType: "entry-confirmed",
    title: "Einfahrt",
    description: "Schranke öffnet, Fahrzeug fährt ein.",
    icon: "gate",
    scene: "entry",
  },
  {
    eventType: "exit-scan",
    title: "Abgabe",
    description: "Fernseher wird am E-Schrott abgegeben.",
    icon: "television",
    scene: "dropoff",
  },
  {
    eventType: "exit-confirmed",
    title: "Ausfahrt",
    description: "Ausfahrt erkannt, Schranke schließt wieder.",
    icon: "car",
    scene: "exit",
  },
] as const;

function tomorrowAtTen() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(22, 0, 0, 0);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("de-DE", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

async function request<T>(path: string, options: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, options);
  if (!response.ok) {
    const problem = (await response.json().catch(() => null)) as { detail?: string } | null;
    throw new Error(problem?.detail ?? `Anfrage fehlgeschlagen (${response.status}).`);
  }
  return response.json() as Promise<T>;
}

export function RecyclingAccessShowcase({
  tenantKey,
  site,
  simulation = false,
}: {
  tenantKey: string;
  site: SiteSummary | null;
  simulation?: boolean;
}) {
  const [plannedArrival, setPlannedArrival] = useState(tomorrowAtTen);
  const [method, setMethod] = useState<"code" | "license-plate">("license-plate");
  const [itemDescription, setItemDescription] = useState("Fernseher");
  const [licensePlate, setLicensePlate] = useState("DEMO-TV-22");
  const [access, setAccess] = useState<AccessRequest | null>(null);
  const [credential, setCredential] = useState("");
  const [message, setMessage] = useState("Noch keine Zufahrt beantragt.");
  const [pending, setPending] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const receiptRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (receiptOpen) receiptRef.current?.showModal();
    else receiptRef.current?.close();
  }, [receiptOpen]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const stored = window.sessionStorage.getItem(storageKey(tenantKey));
        if (!stored) return;
        const state = JSON.parse(stored) as unknown;
        if (!isStoredAccessState(state)) {
          window.sessionStorage.removeItem(storageKey(tenantKey));
          return;
        }
        setAccess(state.access);
        setCredential(state.credential);
        setItemDescription(state.itemDescription);
        setLicensePlate(state.licensePlate);
        setMethod(state.method);
        setPlannedArrival(state.plannedArrival);
        if (state.access) {
          setMessage(
            state.access.status === "completed"
              ? "Der zuletzt simulierte Besuch ist abgeschlossen."
              : `Zugang ${state.access.reference} wurde in dieser Sitzung wiederhergestellt.`,
          );
        }
      } catch {
        window.sessionStorage.removeItem(storageKey(tenantKey));
      } finally {
        setStorageReady(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [tenantKey]);

  useEffect(() => {
    if (!storageReady) return;
    const state: StoredAccessState = {
      access,
      credential,
      itemDescription,
      licensePlate,
      method,
      plannedArrival,
    };
    window.sessionStorage.setItem(storageKey(tenantKey), JSON.stringify(state));
  }, [
    access,
    credential,
    itemDescription,
    licensePlate,
    method,
    plannedArrival,
    storageReady,
    tenantKey,
  ]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!site) {
      setMessage("Der Demo-Recyclinghof ist noch nicht geladen.");
      return;
    }
    const form = event.currentTarget;
    const data = new FormData(form);
    setPending(true);
    try {
      const created = await request<AccessRequest>("/v1/recycling-access/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({
          tenantId: tenantKey,
          siteId: site.id,
          plannedArrivalAt: new Date(String(data.get("plannedArrivalAt"))).toISOString(),
          wasteType: "electronics",
          itemDescription,
          identificationMethod: method,
          syntheticLicensePlate: method === "license-plate" ? licensePlate : null,
          syntheticDataConfirmed: data.get("syntheticDataConfirmed") === "on",
        }),
      });
      const issuedCredential = created.credential ?? created.credentialHint;
      setAccess(created);
      setCredential(issuedCredential);
      setMessage(
        `Zugang ${created.reference} ist ausgestellt. Starten Sie jetzt die Hardware-Simulation.`,
      );
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setPending(false);
    }
  }

  async function simulateNext() {
    if (!access?.nextSimulationEvent) return;
    setPending(true);
    try {
      const updated = await request<AccessRequest>(
        `/v1/recycling-access/requests/${access.reference}/simulation-events`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
          body: JSON.stringify({
            accessToken: access.accessToken,
            eventType: access.nextSimulationEvent,
            credential,
          }),
        },
      );
      setAccess(updated);
      if (updated.status === "completed") setReceiptOpen(true);
      setMessage(updated.events.at(-1)?.label ?? "Simulationsschritt abgeschlossen.");
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setPending(false);
    }
  }

  function startNewSimulation() {
    setAccess(null);
    setCredential("");
    setReceiptOpen(false);
    setMessage("Noch keine Zufahrt beantragt.");
  }

  const gateOpen = access != null && access.gateState !== "closed";
  const currentJourneyStep = access?.nextSimulationEvent
    ? journeySteps.findIndex((step) => step.eventType === access.nextSimulationEvent)
    : access?.status === "completed"
      ? journeySteps.length
      : -1;
  const journeyProgress =
    currentJourneyStep < 0
      ? 0
      : Math.min(100, (currentJourneyStep / (journeySteps.length - 1)) * 100);
  const focusedJourneyIndex =
    currentJourneyStep === journeySteps.length
      ? journeySteps.length - 1
      : Math.max(0, currentJourneyStep);
  const focusedJourneyStep = journeySteps[focusedJourneyIndex];

  return (
    <section
      className={`home-section access-showcase ${simulation ? "access-showcase--simulation" : "access-showcase--request"}`}
      id="nachtzugang"
    >
      <div className="access-showcase__intro">
        <h2 className="section-title">
          <span>
            <Icon name="recycle" />
          </span>
          {simulation ? "24/7-Recyclinghof · Simulation" : "24/7-Zugang zum Recyclinghof"}
        </h2>

        <div className="simulation-disclaimer">
          <Icon name="info" />
          <p>
            <strong>Hardware-Simulation.</strong> Keine Kamera und keine Schranke sind verbunden.
            Verwenden Sie kein echtes Kennzeichen.
          </p>
        </div>
        {simulation && (
          <a className="access-back-link" href={`/${tenantKey}/services/recyclinghof-24-7`}>
            ← Zur Zufahrtskarte
          </a>
        )}
      </div>

      {!simulation && (
        <div className="access-showcase__grid">
          <Card as="article" className="access-request-card">
            <div className="access-step-label">1 · Zugang beantragen</div>
            <h3>Was möchten Sie abgeben?</h3>
            <form className="pilot-form" onSubmit={submit}>
              <label>
                Recyclinghof
                <input value={site?.name ?? "Wird geladen …"} readOnly />
              </label>
              <label>
                Gegenstand
                <select
                  name="itemDescription"
                  onChange={(event) => setItemDescription(event.target.value)}
                  required
                  value={itemDescription}
                >
                  <option>Fernseher</option>
                  <option>Computerbildschirm</option>
                  <option>Kleines Elektrogerät</option>
                </select>
              </label>
              <label>
                Gewünschte Ankunft
                <input
                  name="plannedArrivalAt"
                  onChange={(event) => setPlannedArrival(event.target.value)}
                  required
                  type="datetime-local"
                  value={plannedArrival}
                />
              </label>
              {method === "license-plate" && (
                <label>
                  Demo-Kennzeichen
                  <input
                    autoCapitalize="characters"
                    title="Nur synthetische Kennzeichen mit DEMO- verwenden."
                    name="licensePlate"
                    onChange={(event) => setLicensePlate(event.target.value)}
                    pattern="DEMO-[A-Za-z0-9-]{2,20}"
                    required
                    value={licensePlate}
                  />
                </label>
              )}
              <fieldset className="access-methods">
                <legend>Erkennung am Tor</legend>
                <label className={method === "license-plate" ? "is-selected" : undefined}>
                  <input
                    checked={method === "license-plate"}
                    name="identificationMethod"
                    onChange={() => setMethod("license-plate")}
                    type="radio"
                  />
                  <span>
                    <strong>Synthetisches Kennzeichen</strong>
                    <small>Der Scanner erkennt „DEMO-TV-22“ berührungslos.</small>
                  </span>
                  <Icon name="scan" />
                </label>
                <label className={method === "code" ? "is-selected" : undefined}>
                  <input
                    checked={method === "code"}
                    name="identificationMethod"
                    onChange={() => setMethod("code")}
                    type="radio"
                  />
                  <span>
                    <strong>Persönlicher Zugangscode</strong>
                    <small>Die datensparsame Alternative zur Fahrzeugerkennung.</small>
                  </span>
                  <Icon name="key" />
                </label>
              </fieldset>
              <label className="check-label">
                <input name="syntheticDataConfirmed" required type="checkbox" />
                Ich verwende ausschließlich synthetische Testdaten.
              </label>
              <button disabled={pending || !plannedArrival || !site} type="submit">
                {pending ? "Wird verarbeitet …" : "Zugang verbindlich simulieren"}
              </button>
            </form>
          </Card>

          <Card as="article" className="access-pass-card">
            <div className="access-step-label">2 · Digitale Zufahrtskarte</div>
            <p className="access-request-status" role="status">
              {message}
            </p>
            {access ? (
              <>
                <div className="access-pass-card__head">
                  <div>
                    <p className="eyebrow">{access.siteName}</p>
                    <h3>{access.itemDescription}</h3>
                  </div>
                  <StatusBadge tone={access.status === "completed" ? "success" : "info"}>
                    {statusLabels[access.status]}
                  </StatusBadge>
                </div>
                <dl className="access-pass-details">
                  <div>
                    <dt>Vorgang</dt>
                    <dd>{access.reference}</dd>
                  </div>
                  <div>
                    <dt>Zeitfenster</dt>
                    <dd>
                      {formatTime(access.accessWindowStart)}–
                      {new Intl.DateTimeFormat("de-DE", {
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(access.accessWindowEnd))}{" "}
                      Uhr
                    </dd>
                  </div>
                </dl>
                <div className="access-credential">
                  <small>
                    {access.identificationMethod === "license-plate"
                      ? "Synthetisches Kennzeichen"
                      : "Ihr einmaliger Demo-Code"}
                  </small>
                  <strong>{credential}</strong>
                </div>
                <p className="access-pass-note">
                  Am realen Tor würde dieses Medium durch eine zugelassene Gerätekomponente geprüft.
                </p>
                <a
                  className="button-link"
                  href={`/${tenantKey}/services/recyclinghof-24-7/simulation`}
                >
                  {access.status === "completed"
                    ? "Abgeschlossene Simulation ansehen"
                    : "Simulation starten"}
                </a>
                <button className="secondary-button" onClick={startNewSimulation} type="button">
                  Neuen Zugang beantragen
                </button>
              </>
            ) : (
              <div className="access-empty-state">
                <Icon name="sparkles" />
                <h3>Ihre Zufahrtskarte erscheint hier</h3>
                <p>Füllen Sie links den kurzen Demo-Antrag aus.</p>
              </div>
            )}
          </Card>
        </div>
      )}
      {simulation && storageReady && !access && (
        <Card as="article">
          <h3>Noch kein Zugang vorhanden</h3>
          <p>Bitte zuerst die Zufahrtskarte erstellen.</p>
          <a className="button-link" href={`/${tenantKey}/services/recyclinghof-24-7`}>
            Zugang beantragen
          </a>
        </Card>
      )}
      {simulation && access && (
        <Card as="article" className="access-journey" id="nachtzufahrt">
          <div className="access-journey__head">
            <div>
              <h3>Zufahrt Schritt für Schritt</h3>
            </div>
            <StatusBadge
              tone={gateOpen ? "warning" : access?.status === "completed" ? "success" : "neutral"}
            >
              {access?.status === "completed"
                ? "Besuch abgeschlossen"
                : gateOpen
                  ? "Schranke geöffnet"
                  : "Schranke geschlossen"}
            </StatusBadge>
          </div>

          <div
            aria-label="Horizontaler Zeitstrahl der simulierten Zufahrt"
            className="journey-scroll"
            tabIndex={0}
          >
            <div className="journey-progress" aria-label="Fortschritt der Zufahrt">
              <span className="journey-progress__track" aria-hidden="true">
                <i style={{ width: `${journeyProgress}%` }} />
              </span>
              {journeySteps.map((step, index) => {
                const completed =
                  currentJourneyStep === journeySteps.length || index < currentJourneyStep;
                const current = index === currentJourneyStep;
                return (
                  <div
                    className={`journey-progress__stop ${completed ? "is-complete" : ""} ${current ? "is-current" : ""}`}
                    key={step.eventType}
                  >
                    <span>{completed ? "✓" : index + 1}</span>
                    <small>{step.title}</small>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="journey-control" id="nachtzufahrt-aktion" aria-live="polite">
            <div
              aria-label={`Aktuelle Zeichentrickszene: ${focusedJourneyStep.description}`}
              className={`journey-control__scene journey-card__scene--${focusedJourneyStep.scene}`}
              role="img"
            >
              <span className="journey-control__label">
                Schritt {focusedJourneyIndex + 1} · {focusedJourneyStep.title}
              </span>
            </div>
            <div className="journey-control__panel">
              <h4>{focusedJourneyStep.description}</h4>
              <button
                className="journey-action"
                disabled={!access?.nextSimulationEvent || pending}
                onClick={() => void simulateNext()}
                type="button"
              >
                {pending
                  ? "Wird verarbeitet …"
                  : access?.nextSimulationEvent
                    ? actionLabels[access.nextSimulationEvent]
                    : access?.status === "completed"
                      ? "Simulation abgeschlossen"
                      : "Zuerst Zugang beantragen"}
              </button>
              <div className="journey-live-status">
                <span aria-hidden="true">
                  <Icon name={access?.status === "completed" ? "sparkles" : "info"} />
                </span>
                <p className="gate-message">
                  <strong>Unmittelbares Ergebnis</strong>
                  {message}
                </p>
              </div>
            </div>
          </div>

          {access && (
            <details className="access-log">
              <summary>Simulationsprotokoll ({access.events.length} Ereignisse)</summary>
              <ol className="access-timeline" aria-label="Protokoll der simulierten Zufahrt">
                {access.events.map((event, index) => (
                  <li key={`${event.eventType}-${event.occurredAt}`}>
                    <span>{index + 1}</span>
                    <div>
                      <strong>{event.label}</strong>
                      <small>
                        {new Intl.DateTimeFormat("de-DE", {
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        }).format(new Date(event.occurredAt))}{" "}
                        Uhr
                      </small>
                    </div>
                  </li>
                ))}
              </ol>
            </details>
          )}
          {access?.status === "completed" && (
            <button type="button" onClick={() => setReceiptOpen(true)}>
              Beispielrechnung ansehen
            </button>
          )}
        </Card>
      )}
      <dialog
        className="example-invoice"
        ref={receiptRef}
        onCancel={() => setReceiptOpen(false)}
        onClose={() => setReceiptOpen(false)}
        aria-labelledby="invoice-title"
      >
        <h2 id="invoice-title">Beispielrechnung</h2>
        <p>
          <strong>Demo-Beleg · keine Zahlungsforderung</strong>
        </p>
        <dl>
          <div>
            <dt>Belegnummer</dt>
            <dd>RE-{access?.reference}</dd>
          </div>
          <div>
            <dt>Leistung</dt>
            <dd>Nachtzugang · {access?.siteName}</dd>
          </div>
          <div>
            <dt>Abgabe</dt>
            <dd>{access?.itemDescription}</dd>
          </div>
        </dl>
        <table>
          <caption>Synthetische Beispielabrechnung</caption>
          <tbody>
            <tr>
              <th>Servicepauschale netto</th>
              <td>4,20 €</td>
            </tr>
            <tr>
              <th>Beispiel-Umsatzsteuer 19 %</th>
              <td>0,80 €</td>
            </tr>
            <tr>
              <th>Gesamt brutto</th>
              <td>
                <strong>5,00 €</strong>
              </td>
            </tr>
          </tbody>
        </table>
        <p className="invoice-integration">
          <strong>Vorgesehener Folgeprozess:</strong> Dieser Beleg wird über die
          RegioConnect-Schnittstelle als FI-Beleg nach SAP überführt. In dieser Demo wird die
          Übergabe nur dargestellt; es wird kein SAP-Beleg gebucht.
        </p>
        <button type="button" onClick={() => setReceiptOpen(false)}>
          Beispielrechnung schließen
        </button>
      </dialog>
    </section>
  );
}
