import { describe, expect, it } from "vitest";
import { vatBreakdown, vatRatePercent } from "./tax";

describe("vatBreakdown", () => {
  it("splits a VAT-inclusive amount into net and VAT", () => {
    const result = vatBreakdown(1070);
    expect(result.gross).toBe(1070);
    expect(result.net).toBe(1000);
    expect(result.vat).toBe(70);
  });

  it("keeps net + vat equal to the gross amount", () => {
    for (const total of [0, 600, 1234.5, 9999]) {
      const result = vatBreakdown(total);
      expect(result.net + result.vat).toBeCloseTo(result.gross, 2);
    }
  });

  it("rounds to satang", () => {
    const result = vatBreakdown(600);
    expect(result.net).toBe(560.75);
    expect(result.vat).toBe(39.25);
  });

  it("never returns negative values", () => {
    expect(vatBreakdown(-100)).toEqual({
      gross: 0,
      net: 0,
      vat: 0,
      rate: 0.07,
    });
  });

  it("supports a custom rate", () => {
    const result = vatBreakdown(110, 0.1);
    expect(result.net).toBe(100);
    expect(result.vat).toBe(10);
  });

  it("reports the rate as a percentage", () => {
    expect(vatRatePercent()).toBe(7);
  });
});
