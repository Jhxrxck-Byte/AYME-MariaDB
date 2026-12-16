import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../../next.config";
import { getMariaDbConfig } from "@/lib/db/config";
import { isSameOriginRequest } from "@/lib/http/responses";

vi.mock("server-only", () => ({}));

describe("Security hardening controls", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("configures HTTP security headers and disables X-Powered-By", async () => {
    expect(nextConfig.poweredByHeader).toBe(false);
    const headerRules = await nextConfig.headers?.();
    expect(headerRules?.length).toBeGreaterThan(0);

    const globalRule = headerRules?.find((r) => r.source === "/:path*");
    const headers = globalRule?.headers ?? [];
    const map = new Map(headers.map((h) => [h.key.toLowerCase(), h.value]));
    expect(map.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(map.get("x-content-type-options")).toBe("nosniff");
    expect(map.get("x-frame-options")).toBe("DENY");
    expect(map.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(map.get("permissions-policy")).toContain("geolocation=()");

    const seqRule = headerRules?.find((r) => r.source === "/sequences/:path*");
    expect(seqRule?.headers[0]?.value).toContain("immutable");
  });

  it("enforces canonical APP_ORIGIN in CSRF validation and blocks forged forwarded hosts", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_ORIGIN", "https://ayme.com.pe");

    const validReq = new Request("http://127.0.0.1:3000/api/orders", {
      method: "POST",
      headers: {
        host: "127.0.0.1:3000",
        origin: "https://ayme.com.pe",
      },
    });
    expect(isSameOriginRequest(validReq)).toBe(true);

    const forgedReq = new Request("http://127.0.0.1:3000/api/orders", {
      method: "POST",
      headers: {
        host: "127.0.0.1:3000",
        "x-forwarded-host": "evil.example",
        "x-forwarded-proto": "https",
        origin: "https://evil.example",
      },
    });
    expect(isSameOriginRequest(forgedReq)).toBe(false);
  });

  it("never allows COOKIE_SECURE=false to weaken session cookies in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("COOKIE_SECURE", "false");
    const { buildSessionCookieOptions } = await import("@/lib/auth/session");
    const opts = buildSessionCookieOptions();
    expect(opts.httpOnly).toBe(true);
    expect(opts.secure).toBe(true);
    expect(opts.sameSite).toBe("lax");
    expect(opts.path).toBe("/ayme");
  });

  it("prefixes local assets and APIs with /ayme without duplicating or altering external URLs", async () => {
    const { withBasePath } = await import("@/lib/base-path");
    expect(withBasePath("/api/orders")).toBe("/ayme/api/orders");
    expect(withBasePath("/images/logo/ayme-logo.png")).toBe(
      "/ayme/images/logo/ayme-logo.png",
    );
    expect(withBasePath("/sequences/landing/menu/000.jpg")).toBe(
      "/ayme/sequences/landing/menu/000.jpg",
    );
    expect(withBasePath("/ayme/api/orders")).toBe("/ayme/api/orders");
    expect(withBasePath("https://wa.me/51955362234")).toBe(
      "https://wa.me/51955362234",
    );
    expect(withBasePath("data:image/png;base64,AAA")).toBe(
      "data:image/png;base64,AAA",
    );
  });

  it("rejects insecure remote MariaDB connections even if DB_ALLOW_INSECURE_REMOTE=true", () => {
    expect(() =>
      getMariaDbConfig({
        NODE_ENV: "production",
        DB_HOST: "51.195.88.200",
        DB_PORT: "3306",
        DB_USER: "rometeus_ayme_app",
        DB_PASSWORD: "secret",
        DB_NAME: "rometeus_ayme_produccion",
        DB_SSL: "disable",
        DB_ALLOW_INSECURE_REMOTE: "true",
      } as unknown as NodeJS.ProcessEnv),
    ).toThrow(/Conexión remota sin cifrar bloqueada/);
  });

  it("restricts daily closing and financial modules by role", async () => {
    const { canAccessModule } = await import("@/lib/auth/authorization");
    expect(canAccessModule("attendant", "reports")).toBe(false);
    expect(canAccessModule("attendant", "users")).toBe(false);
    expect(canAccessModule("kitchen", "cash")).toBe(false);
    expect(canAccessModule("kitchen", "sales")).toBe(false);
    expect(canAccessModule("kitchen", "orders")).toBe(false);
    expect(canAccessModule("kitchen", "reports")).toBe(false);
    expect(canAccessModule("kitchen", "kitchen")).toBe(true);
    expect(canAccessModule("administrator", "reports")).toBe(true);
  });
});
