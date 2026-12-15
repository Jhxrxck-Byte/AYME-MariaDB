import { describe, expect, it } from "vitest";
import { hashPassword, isPasswordAllowed, verifyPassword } from "@/lib/auth/password";

describe("bcrypt password hashing", () => {
  it("hashes and verifies compliant passwords", async () => {
    const plain = "AymeRestaurante2026!";
    const hash = await hashPassword(plain);

    expect(hash.startsWith("$2")).toBe(true);
    expect(hash).not.toBe(plain);
    expect(await verifyPassword(plain, hash)).toBe(true);
    expect(await verifyPassword("WrongPassword123", hash)).toBe(false);
  });

  it("enforces password length and complexity boundaries", async () => {
    expect(isPasswordAllowed("short")).toBe(false);
    expect(isPasswordAllowed("a".repeat(129))).toBe(false);
    expect(isPasswordAllowed("aaaaaaaaaaaa")).toBe(false);
    expect(isPasswordAllowed("123456789012")).toBe(false);
    expect(isPasswordAllowed("password1234")).toBe(false);
    expect(isPasswordAllowed("AymeSecur3#2026")).toBe(true);
    await expect(hashPassword("short")).rejects.toThrow();
  });
});
