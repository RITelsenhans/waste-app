import { expect, test } from "vitest";
import { colorContrast } from "../src/municipalities";

test("evaluates light municipal surfaces against dark text without accepting malformed colors", () => {
  expect(colorContrast("#C8F1ED", "#536174")).toBeGreaterThanOrEqual(4.5);
  expect(colorContrast("#FFE36B", "#536174")).toBeGreaterThanOrEqual(4.5);
  expect(colorContrast("#000000", "#536174")).toBeLessThan(4.5);
  expect(colorContrast("#C8F1ED", "#536174")).toBe(colorContrast("#536174", "#C8F1ED"));
  expect(colorContrast("#abc", "#536174")).toBe(0);
  expect(colorContrast("url(example)", "#536174")).toBe(0);
});
