"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./recycling-access.module.css";
import {
  isAccessRequest,
  readAccessState,
  writeAccessState,
  type AccessRequest,
} from "../lib/recycling-access-state";
import { RecyclingDocuments } from "./recycling-documents";
import type { FormEvent } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { Card, Icon, StatusBadge } from "@waste/ui";
import { CLIENT_API_BASE_URL as API } from "../lib/client-api";

type SiteSummary = { id: string; name: string };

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
    description: "Elektrogerät wird am E-Schrott abgegeben.",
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

async function request(
  path: string,
  options: RequestInit,
  controller: AbortController,
): Promise<AccessRequest> {
  const timeout = window.setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(`${API}${path}`, { ...options, signal: controller.signal });
    if (!response.ok) {
      const problem = (await response.json().catch(() => null)) as { detail?: string } | null;
      throw new Error(problem?.detail ?? `Anfrage fehlgeschlagen (${response.status}).`);
    }
    const result: unknown = await response.json();
    if (!isAccessRequest(result))
      throw new Error("Die Antwort konnte nicht gelesen werden. Bitte erneut versuchen.");
    return result;
  } catch (error) {
    if (controller.signal.aborted)
      throw new Error(
        "Die Verbindung antwortet nicht. Bitte erneut versuchen; der letzte bestätigte Schritt bleibt erhalten.",
      );
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

export function RecyclingAccessShowcase({
  tenantKey,
  site,
  page = "request",
}: {
  tenantKey: string;
  site: SiteSummary | null;
  page?: "request" | "pass" | "simulation";
}) {
  const [plannedArrival, setPlannedArrival] = useState(tomorrowAtTen);
  const [method, setMethod] = useState<"code" | "license-plate">("license-plate");
  const [itemDescription, setItemDescription] = useState("Fernseher");
  const [licensePlate, setLicensePlate] = useState("DEMO-TV-22");
  const [access, setAccess] = useState<AccessRequest | null>(null);
  const [credential, setCredential] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [bookingFinished, setBookingFinished] = useState(false);
  const bookingHeading = useRef<HTMLHeadingElement>(null);
  const router = useRouter();
  const sceneClipId = useId();
  const simulation = page === "simulation";
  const pendingRequest = useRef<AbortController | null>(null);
  const retry = useRef<{ payload: string; key: string } | null>(null);
  useEffect(() => () => pendingRequest.current?.abort(), []);
  useEffect(() => {
    if (bookingFinished) bookingHeading.current?.focus();
  }, [bookingFinished]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const state = readAccessState(tenantKey);
      if (state) {
        setAccess(state.access);
        setCredential(state.credential);
        setItemDescription(state.itemDescription);
        setLicensePlate(state.licensePlate);
        setMethod(state.method);
        setPlannedArrival(state.plannedArrival);
        if (state.access)
          setMessage(
            state.access.status === "completed"
              ? "Der zuletzt simulierte Besuch ist abgeschlossen."
              : `Zugang ${state.access.reference} wurde in dieser Sitzung wiederhergestellt.`,
          );
      }
      setStorageReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [tenantKey]);
  function save(nextAccess: AccessRequest | null, nextCredential = credential) {
    writeAccessState(tenantKey, {
      access: nextAccess,
      credential: nextCredential,
      itemDescription,
      licensePlate,
      method,
      plannedArrival,
    });
  }
  useEffect(() => {
    if (storageReady)
      writeAccessState(tenantKey, {
        access,
        credential,
        itemDescription,
        licensePlate,
        method,
        plannedArrival,
      });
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
  async function post(path: string, body: object) {
    const payload = JSON.stringify(body);
    const identity = `${path}:${payload}`;
    if (retry.current?.payload !== identity)
      retry.current = { payload: identity, key: crypto.randomUUID() };
    const controller = new AbortController();
    pendingRequest.current = controller;
    try {
      const result = await request(
        path,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "Idempotency-Key": retry.current.key },
          body: payload,
        },
        controller,
      );
      retry.current = null;
      return result;
    } finally {
      pendingRequest.current = null;
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRequest.current) return;
    if (!site) {
      setMessage("Der Demo-Recyclinghof ist noch nicht geladen.");
      return;
    }
    const form = event.currentTarget;
    const data = new FormData(form);
    setPending(true);
    try {
      const created = await post("/v1/recycling-access/requests", {
        tenantId: tenantKey,
        siteId: site.id,
        plannedArrivalAt: new Date(String(data.get("plannedArrivalAt"))).toISOString(),
        wasteType: "electronics",
        itemDescription,
        identificationMethod: method,
        syntheticLicensePlate: method === "license-plate" ? licensePlate : null,
        syntheticDataConfirmed: data.get("syntheticDataConfirmed") === "on",
      });
      const issuedCredential = created.credential ?? created.credentialHint;
      setAccess(created);
      setCredential(issuedCredential);
      save(created, issuedCredential);
      router.push(`/${tenantKey}/services/recyclinghof-24-7/zufahrtskarte`);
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
    if (!access?.nextSimulationEvent || pendingRequest.current) return;
    setPending(true);
    try {
      const updated = await post(
        `/v1/recycling-access/requests/${encodeURIComponent(access.reference)}/simulation-events`,
        {
          accessToken: access.accessToken,
          eventType: access.nextSimulationEvent,
          credential,
        },
      );
      setAccess(updated);
      save(updated);
      setMessage(updated.events.at(-1)?.label ?? "Simulationsschritt abgeschlossen.");
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setPending(false);
    }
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
      className={`home-section access-showcase ${simulation ? "access-showcase--simulation" : "access-showcase--request"} ${styles.showcase}`}
      id="nachtzugang"
    >
      <div className={`access-showcase__intro ${styles.intro}`}>
        <h2 className="section-title">
          <span>
            <Icon name="recycle" />
          </span>
          <strong className={styles.title}>
            {simulation ? "24/7-Recyclinghof · Simulation" : "24/7-Zugang zum Recyclinghof"}
          </strong>
        </h2>

        <nav className={styles.steps} aria-label="Schritte des 24/7-Zugangs">
          <ol>
            {(
              [
                ["request", "Antrag", ""],
                ["pass", "Zufahrtskarte", "/zufahrtskarte"],
                ["simulation", "Simulation", "/simulation"],
              ] as const
            ).map(([step, label, path], index) => (
              <li key={step}>
                {step === "request" || access ? (
                  <Link
                    prefetch={false}
                    aria-current={page === step ? "step" : undefined}
                    href={`/${tenantKey}/services/recyclinghof-24-7${path}`}
                  >
                    <span>{index + 1}</span>
                    {label}
                  </Link>
                ) : (
                  <span aria-current={page === step ? "step" : undefined}>
                    <span>{index + 1}</span>
                    {label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
        <div className="simulation-disclaimer">
          <Icon name="info" />
          <p>
            <strong>Hardware-Simulation.</strong> Keine Kamera und keine Schranke sind verbunden.
            Verwenden Sie kein echtes Kennzeichen.
          </p>
        </div>
      </div>

      {page === "request" && (
        <div className={styles.request}>
          <Card as="article" className="access-request-card">
            <h3>Was möchten Sie abgeben?</h3>
            <p className="access-request-status" role="status">
              {message}
            </p>
            {access && (
              <Link
                prefetch={false}
                href={`/${tenantKey}/services/recyclinghof-24-7/zufahrtskarte`}
              >
                Zur vorhandenen Zufahrtskarte
              </Link>
            )}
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
                {pending ? "Wird verarbeitet …" : "Zufahrtskarte erstellen"}
              </button>
            </form>
          </Card>
        </div>
      )}
      {page === "pass" && access && (
        <div className={styles.pass}>
          <Card as="article" className="access-pass-card">
            <h3 ref={bookingHeading} tabIndex={-1}>
              {bookingFinished ? "Demo-Buchung abgeschlossen" : "Ihre digitale Zufahrtskarte"}
            </h3>
            <p>
              {bookingFinished
                ? "Ihre Zufahrtskarte ist gespeichert. Sie können diese Seite jetzt verlassen."
                : "Ihre Demo-Buchung ist gespeichert. Sie können abschließen oder den Besuch freiwillig simulieren."}
            </p>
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
                <div className={styles.passActions}>
                  {bookingFinished ? (
                    <Link prefetch={false} className="button-link" href={`/${tenantKey}/services`}>
                      Zu den Services
                    </Link>
                  ) : (
                    <button type="button" onClick={() => setBookingFinished(true)}>
                      Buchung abschließen
                    </button>
                  )}
                  <Link
                    prefetch={false}
                    className="button-link secondary-button"
                    href={`/${tenantKey}/services/recyclinghof-24-7/simulation`}
                  >
                    {access.status === "completed"
                      ? "Abgeschlossene Simulation ansehen"
                      : "Simulation starten"}
                  </Link>
                </div>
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
      {page !== "request" && storageReady && !access && (
        <Card as="article">
          <h3>Noch kein Zugang vorhanden</h3>
          <p>Bitte zuerst die Zufahrtskarte erstellen.</p>
          <Link
            prefetch={false}
            className="button-link"
            href={`/${tenantKey}/services/recyclinghof-24-7`}
          >
            Zugang beantragen
          </Link>
        </Card>
      )}
      {simulation && access && (
        <div className={styles.workspace}>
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

            <div className={styles.control}>
              <figure className={styles.scene}>
                <svg
                  role="img"
                  aria-label={`${focusedJourneyStep.title}: ${focusedJourneyStep.description}`}
                  viewBox={`${focusedJourneyIndex * 25} 0 25 50`}
                  preserveAspectRatio="xMidYMid meet"
                >
                  <defs>
                    <clipPath id={sceneClipId}>
                      <rect x={focusedJourneyIndex * 25} y="0" width="25" height="50" />
                    </clipPath>
                  </defs>
                  <image
                    href="/recycling-access-storyboard.jpg"
                    width="100"
                    height="50"
                    clipPath={`url(#${sceneClipId})`}
                  />
                </svg>
                <figcaption>
                  Schritt {focusedJourneyIndex + 1} · {focusedJourneyStep.title}
                </figcaption>
              </figure>
              <div className={styles.controls}>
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
                  <p className="gate-message" role="status">
                    <strong>Unmittelbares Ergebnis</strong>
                    {message}
                  </p>
                </div>
              </div>
            </div>

            <div className={styles.journeyFooter}>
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
              <Link
                prefetch={false}
                href={`/${tenantKey}/services/recyclinghof-24-7/zufahrtskarte`}
              >
                Zur Zufahrtskarte
              </Link>
            </div>
          </Card>
          <RecyclingDocuments access={access} />
        </div>
      )}
    </section>
  );
}
