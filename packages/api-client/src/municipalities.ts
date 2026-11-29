export const municipalityFeatures = [
  ["calendar", "Abfuhrkalender"],
  ["wasteGuide", "Abfall-ABC"],
  ["sites", "Standorte"],
  ["notices", "Aktuelle Hinweise"],
  ["defectCases", "Problem melden"],
  ["bulkWaste", "Sperrmüll"],
  ["recyclingAccessShowcase", "24/7-Zugang (Demo)"],
  ["sortingShowcase", "SortierKompass (Demo)"],
  ["containerShopShowcase", "Container-Shop (Demo)"],
] as const;

export const municipalityLogos = [
  ["/regio-it-logo.png", "regio iT"],
  ["/municipalities/lindenstadt.svg", "Lindenstadt · Demo"],
  ["/municipalities/kommune.svg", "Neutrales Kommunenlogo · Demo"],
] as const;

export function whiteContrast(color: string): number {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return 0;
  const [red, green, blue] = [1, 3, 5].map((offset) => {
    const value = parseInt(color.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (red * 0.2126 + green * 0.7152 + blue * 0.0722 + 0.05);
}

export function colorContrast(first: string, second: string): number {
  const firstContrast = whiteContrast(first);
  const secondContrast = whiteContrast(second);
  if (!firstContrast || !secondContrast) return 0;
  return Math.max(firstContrast, secondContrast) / Math.min(firstContrast, secondContrast);
}

const viewFeatures: Record<string, string> = {
  calendar: "calendar",
  guide: "wasteGuide",
  sites: "sites",
  complaint: "defectCases",
  bulk: "bulkWaste",
  access: "recyclingAccessShowcase",
  sorting: "sortingShowcase",
  containerShop: "containerShopShowcase",
};

export function isMunicipalityViewEnabled(
  features: Record<string, boolean>,
  view: string,
): boolean {
  if (view === "home") return true;
  if (view === "services")
    return ["complaint", "bulk", "access", "sorting", "containerShop"].some((item) =>
      isMunicipalityViewEnabled(features, item),
    );
  return features[viewFeatures[view]] === true;
}
