import { beforeEach, expect, it, vi } from "vitest";
import { Preferences } from "@capacitor/preferences";
import { loadAddressQuery, saveAddressQuery } from "./preferences";
vi.mock("@capacitor/preferences", () => ({ Preferences: { get: vi.fn(), set: vi.fn() } }));
beforeEach(() => {
  vi.clearAllMocks();
});
it("keeps the old Aachen key and isolates another municipality", async () => {
  vi.mocked(Preferences.get).mockResolvedValue({ value: "Lindenweg" });
  await saveAddressQuery("Musterstraße", "demo");
  await saveAddressQuery("Lindenweg", "lindenstadt");
  expect(Preferences.set).toHaveBeenNthCalledWith(1, {
    key: "pilot-address-query",
    value: "Musterstraße",
  });
  expect(Preferences.set).toHaveBeenNthCalledWith(2, {
    key: "pilot-address-query-lindenstadt",
    value: "Lindenweg",
  });
  expect(await loadAddressQuery("lindenstadt")).toBe("Lindenweg");
  expect(Preferences.get).toHaveBeenCalledWith({ key: "pilot-address-query-lindenstadt" });
});
