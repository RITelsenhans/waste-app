import { describe, expect, it } from "vitest";
import {
  PHOTO_MAX_BYTES,
  selectVisionMatch,
  validatePhoto,
  visionCandidates,
} from "../lib/local-vision";
const scores = (first: number, second: number) => [
  { label: visionCandidates[0].prompt, score: first },
  { label: visionCandidates[1].prompt, score: second },
];
describe("local photo recognition safeguards", () => {
  it("requires an unambiguous known suggestion", () => {
    expect(selectVisionMatch(scores(0.68, 0.12))?.query).toBe("Elektrogeräte");
    expect(selectVisionMatch(scores(0.23, 0.1))).toBeNull();
    expect(selectVisionMatch(scores(0.3, 0.28))).toBeNull();
    expect(selectVisionMatch([])).toBeNull();
    expect(selectVisionMatch(scores(NaN, Infinity))).toBeNull();
    expect(selectVisionMatch([{ label: "unknown model output", score: 0.99 }])).toBeNull();
    expect(selectVisionMatch([{ label: visionCandidates[11].prompt, score: 0.99 }])).toBeNull();
    expect(selectVisionMatch([{ label: visionCandidates[12].prompt, score: 0.99 }])).toBeNull();
  });
  it("rejects empty, oversized and unsupported files before decoding", () => {
    expect(validatePhoto({ type: "image/jpeg", size: 5000 })).toBeNull();
    expect(validatePhoto({ type: "image/png", size: PHOTO_MAX_BYTES })).toBeNull();
    expect(validatePhoto({ type: "image/webp", size: 0 })).toMatch(/8 MB/);
    expect(validatePhoto({ type: "image/jpeg", size: PHOTO_MAX_BYTES + 1 })).toMatch(/8 MB/);
    expect(validatePhoto({ type: "image/svg+xml", size: 500 })).toMatch(/JPEG/);
  });
});
