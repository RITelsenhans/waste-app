export type AccessEvent = { eventType: string; label: string; occurredAt: string };
export type AccessRequest = {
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

export type AccessPage = "request" | "pass" | "simulation";
export type StoredAccessState = {
  access: AccessRequest | null;
  credential: string;
  itemDescription: string;
  licensePlate: string;
  method: "code" | "license-plate";
  plannedArrival: string;
};

const memory = new Map<string, StoredAccessState>();
const key = (tenant: string) => `waste-recycling-access-${tenant}`;
const isDate = (value: unknown): value is string =>
  typeof value === "string" && Number.isFinite(Date.parse(value));
const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object";

export function isAccessRequest(value: unknown): value is AccessRequest {
  if (!isObject(value)) return false;
  return (
    ["reference", "accessToken", "siteName", "itemDescription", "credentialHint"].every(
      (field) => typeof value[field] === "string" && value[field] !== "",
    ) &&
    ["plannedArrivalAt", "accessWindowStart", "accessWindowEnd"].every((field) =>
      isDate(value[field]),
    ) &&
    (value.identificationMethod === "code" || value.identificationMethod === "license-plate") &&
    (value.credential === null || typeof value.credential === "string") &&
    ["authorized", "entry-granted", "on-site", "exit-granted", "completed"].includes(
      String(value.status),
    ) &&
    ["closed", "open-entry", "open-exit"].includes(String(value.gateState)) &&
    (value.nextSimulationEvent === null ||
      ["arrival-scan", "entry-confirmed", "exit-scan", "exit-confirmed"].includes(
        String(value.nextSimulationEvent),
      )) &&
    Array.isArray(value.events) &&
    value.events.every(
      (event) =>
        isObject(event) &&
        typeof event.eventType === "string" &&
        typeof event.label === "string" &&
        isDate(event.occurredAt),
    )
  );
}

export function isStoredAccessState(value: unknown): value is StoredAccessState {
  if (!isObject(value)) return false;
  return (
    (value.access === null || isAccessRequest(value.access)) &&
    ["credential", "itemDescription", "licensePlate"].every(
      (field) => typeof value[field] === "string",
    ) &&
    (value.method === "code" || value.method === "license-plate") &&
    isDate(value.plannedArrival)
  );
}

// The in-memory fallback keeps client-side navigation usable if a WebView blocks storage.
// Tokens never enter a URL or leave the existing same-origin API.
export function readAccessState(tenant: string): StoredAccessState | null {
  const current = memory.get(tenant);
  if (current) return current;
  try {
    const value: unknown = JSON.parse(window.sessionStorage.getItem(key(tenant)) ?? "null");
    if (isStoredAccessState(value)) {
      memory.set(tenant, value);
      return value;
    }
    window.sessionStorage.removeItem(key(tenant));
  } catch {
    // Invalid or unavailable storage must not crash the page.
  }
  return null;
}

export function writeAccessState(tenant: string, state: StoredAccessState) {
  memory.set(tenant, state);
  try {
    window.sessionStorage.setItem(key(tenant), JSON.stringify(state));
  } catch {
    // Current session remains usable in memory; a reload may require a new demo access.
  }
}
