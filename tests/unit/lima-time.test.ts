import { describe, expect, it } from "vitest";
import {
  limaDateKey,
  limaRangeToUtcBounds,
  parseDbDate,
  parseDbTimestamp,
  shiftLimaDate,
} from "@/lib/time/lima";

describe("America/Lima business time helpers", () => {
  it("parses MariaDB DATETIME(3) strings without timezone suffix as UTC", () => {
    expect(parseDbTimestamp("2026-12-15 23:45:12.123")).toBe(
      "2026-12-15T23:45:12.123Z",
    );
    expect(parseDbDate("2026-12-15")).toBe("2026-12-15");
  });

  it("computes the exact America/Lima business date across UTC midnight boundaries", () => {
    // 2026-12-16 03:30:00Z is 2026-12-15 22:30:00 in Lima (UTC-5)
    expect(limaDateKey("2026-12-16 03:30:00.000")).toBe("2026-12-15");
    // 2026-12-16 05:00:00Z is 2026-12-16 00:00:00 in Lima (UTC-5)
    expect(limaDateKey("2026-12-16 05:00:00.000")).toBe("2026-12-16");
  });

  it("shifts dates and maps Lima date ranges to UTC bounds", () => {
    expect(shiftLimaDate("2026-12-15", -6)).toBe("2026-12-09");
    expect(limaRangeToUtcBounds("2026-12-15", "2026-12-15")).toEqual({
      startUtc: "2026-12-15 05:00:00.000",
      endExclusiveUtc: "2026-12-16 05:00:00.000",
    });
  });
});
