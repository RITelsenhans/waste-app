export const visionCandidates = [
  {
    id: "toaster",
    prompt: "a toaster or small electrical household appliance",
    label: "Elektrogerät",
    query: "Elektrogeräte",
  },
  {
    id: "battery",
    prompt: "household batteries or rechargeable batteries",
    label: "Batterien / Akkus",
    query: "Batterien",
  },
  {
    id: "glass",
    prompt: "an empty glass bottle or a glass jar",
    label: "Verpackungsglas",
    query: "Altglas",
  },
  {
    id: "foam",
    prompt: "white expanded polystyrene foam packaging",
    label: "Styropor",
    query: "Styropor",
  },
  {
    id: "paper",
    prompt: "cardboard boxes, newspapers or paper waste",
    label: "Papier / Karton",
    query: "Papier",
  },
  {
    id: "plastic",
    prompt: "an empty plastic bottle, yogurt cup or food packaging",
    label: "Kunststoffverpackung",
    query: "Gelber Sack",
  },
  {
    id: "can",
    prompt: "an empty metal beverage can or food tin",
    label: "Metallverpackung",
    query: "Konservendose",
  },
  { id: "clothes", prompt: "clothing, shoes or textiles", label: "Textilien", query: "Textilien" },
  {
    id: "ceramic",
    prompt: "a ceramic mug, porcelain cup or plate",
    label: "Keramik / Porzellan",
    query: "Keramik",
  },
  {
    id: "green",
    prompt: "garden leaves, grass clippings or branches",
    label: "Grünschnitt",
    query: "Grünschnitt",
  },
  {
    id: "paint",
    prompt: "a can of paint, varnish or household chemicals",
    label: "Farbe / Chemikalie – genauer prüfen",
    query: "Lacke",
  },
  {
    id: "person",
    prompt: "a person, a face or a portrait photograph",
    label: "Kein Abfallgegenstand",
    query: null,
  },
  { id: "animal", prompt: "a living animal or a pet", label: "Kein Abfallgegenstand", query: null },
  {
    id: "other",
    prompt: "a landscape, building, document, mixed rubbish or an unrecognizable object",
    label: "Nicht eindeutig erkannt",
    query: null,
  },
] as const;
export type VisionMatch = { label: string; query: string };
export function selectVisionMatch(
  scores: Array<{ label: string; score: number }>,
): VisionMatch | null {
  const ranked = [...scores]
    .filter((item) => Number.isFinite(item.score))
    .sort((a, b) => b.score - a.score);
  const first = ranked[0];
  const candidate = visionCandidates.find((item) => item.prompt === first?.label);
  if (
    !candidate?.query ||
    !first ||
    first.score < 0.24 ||
    first.score - (ranked[1]?.score ?? 0) < 0.08
  )
    return null;
  return { label: candidate.label, query: candidate.query };
}
export const PHOTO_MAX_BYTES = 8 * 1024 * 1024;
export function validatePhoto(file: { type: string; size: number }) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    return "Bitte ein JPEG-, PNG- oder WebP-Foto auswählen.";
  if (!file.size || file.size > PHOTO_MAX_BYTES) return "Das Foto darf höchstens 8 MB groß sein.";
  return null;
}
