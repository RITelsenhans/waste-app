import { Preferences } from "@capacitor/preferences";

const ADDRESS_QUERY_KEY = "pilot-address-query";

export async function loadAddressQuery(tenantId = "demo"): Promise<string | undefined> {
  const result = await Preferences.get({
    key: tenantId === "demo" ? ADDRESS_QUERY_KEY : `${ADDRESS_QUERY_KEY}-${tenantId}`,
  });
  return result.value?.trim() || undefined;
}

export async function saveAddressQuery(value: string, tenantId = "demo"): Promise<void> {
  await Preferences.set({
    key: tenantId === "demo" ? ADDRESS_QUERY_KEY : `${ADDRESS_QUERY_KEY}-${tenantId}`,
    value: value.trim(),
  });
}
