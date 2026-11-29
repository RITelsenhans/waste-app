"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CLIENT_API_BASE_URL as API } from "../lib/client-api";
import type { TenantConfig } from "../lib/tenant-config";

type Municipality = {
  tenantId: string;
  name: string;
  city: string;
};

export function MunicipalitySwitcher({
  config,
  tenantKey,
}: {
  config: TenantConfig;
  tenantKey: string;
}) {
  const router = useRouter();
  const [municipalities, setMunicipalities] = useState<Municipality[]>([
    { tenantId: tenantKey, name: config.name, city: config.serviceArea.city },
  ]);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`${API}/v1/tenants`, { signal: controller.signal })
      .then((response) => (response.ok ? (response.json() as Promise<Municipality[]>) : []))
      .then((items) => {
        if (items.length) setMunicipalities(items);
      })
      .catch(() => {
        /* Current municipality remains usable while the list is unavailable. */
      });
    return () => controller.abort();
  }, []);

  if (municipalities.length < 2) return null;

  return (
    <label className="municipality-switcher">
      <small>Kommune</small>
      <select
        aria-label="Kommune auswählen"
        value={tenantKey}
        onChange={(event) => {
          const tenant = municipalities.find(
            (municipality) => municipality.tenantId === event.currentTarget.value,
          );
          if (tenant) router.push(`/${encodeURIComponent(tenant.tenantId)}`);
        }}
      >
        {municipalities.map((municipality) => (
          <option key={municipality.tenantId} value={municipality.tenantId}>
            {municipality.name}
          </option>
        ))}
      </select>
    </label>
  );
}
