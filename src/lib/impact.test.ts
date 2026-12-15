import { describe, expect, it } from "vitest";
import { formatFigure, publicFigureText } from "./impact";

describe("formatFigure", () => {
  it("says no data yet for a missing value, never zero", () => {
    expect(formatFigure({ value: null, unit: "count" })).toBe("No data yet");
    expect(formatFigure({ value: null, unit: "percent" })).toBe("No data yet");
    expect(formatFigure({ value: 0, unit: "count" })).toBe("0");
  });
  it("formats each unit", () => {
    expect(formatFigure({ value: 66.7, unit: "percent" })).toBe("66.7%");
    expect(formatFigure({ value: 3.67, unit: "rating" })).toBe("3.67 / 5");
    expect(formatFigure({ value: 150.5, unit: "hours" })).toBe("150.5 h");
    expect(formatFigure({ value: 2500000, unit: "rwf" })).toBe("2,500,000 RWF");
  });
});

describe("public figures", () => {
  it("says there is no data rather than showing zero", () => {
    expect(publicFigureText({ value: null, unit: "count" })).toBe("No data yet");
    expect(publicFigureText({ value: 0, unit: "count" })).toBe("0");
    expect(publicFigureText({ value: 75, unit: "percent" })).toBe("75%");
    expect(publicFigureText({ value: 4.5, unit: "rating" })).toBe("4.5 of 5");
  });
});
