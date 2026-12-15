import { describe, expect, it } from "vitest";
import {
  centsToMoney,
  centsToNumber,
  formatPen,
  moneyToCents,
} from "@/lib/finance/money";

describe("money decimal precision helpers", () => {
  it("converts strings and numbers to exact integer cents", () => {
    expect(moneyToCents("16.00")).toBe(1600);
    expect(moneyToCents("0.1")).toBe(10);
    expect(moneyToCents(18.5)).toBe(1850);
    expect(moneyToCents("0.00")).toBe(0);
  });

  it("avoids floating point rounding issues on totals", () => {
    const a = moneyToCents("0.10");
    const b = moneyToCents("0.20");
    expect(centsToMoney(a + b)).toBe("0.30");
    expect(centsToNumber(a + b)).toBe(0.3);
    expect(formatPen(centsToNumber(1600 + 200))).toBe("S/ 18.00");
  });

  it("rejects negative or malformed monetary values", () => {
    expect(() => moneyToCents("-1.00")).toThrow();
    expect(() => moneyToCents("12.345")).toThrow();
    expect(() => moneyToCents("abc")).toThrow();
    expect(() => centsToMoney(-1)).toThrow();
  });
});
