import { isMunicipalityViewEnabled } from "@waste/api-client";
import { notFound } from "next/navigation";
import { CitizenPilot, type CitizenView } from "../../components/citizen-pilot";
import {
  getTenantConfig,
  TenantConfigNotFoundError,
  type TenantConfig,
} from "../../lib/tenant-config";

async function loadTenant(tenant: string): Promise<TenantConfig> {
  try {
    return await getTenantConfig(tenant);
  } catch (error) {
    if (error instanceof TenantConfigNotFoundError) notFound();
    throw error;
  }
}

export async function TenantViewPage({
  params,
  view,
  accessPage = "request",
}: {
  params: Promise<{ tenant: string }>;
  view: CitizenView;
  accessPage?: "request" | "pass" | "simulation";
}) {
  const { tenant } = await params;
  const config = await loadTenant(tenant);
  if (!isMunicipalityViewEnabled(config.enabledFeatures, view)) notFound();
  return (
    <CitizenPilot
      key={tenant}
      config={config}
      tenantKey={tenant}
      view={view}
      accessPage={accessPage}
    />
  );
}
