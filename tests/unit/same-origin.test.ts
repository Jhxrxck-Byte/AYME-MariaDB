import { describe, expect, it } from "vitest";
import { isSameOriginRequest } from "@/lib/http/responses";

describe("CSRF same-origin request validation", () => {
  it("accepts matching Origin against Host even when internal server binds 0.0.0.0", () => {
    const req = new Request("http://0.0.0.0:3099/api/orders", {
      method: "POST",
      headers: {
        host: "127.0.0.1:3099",
        origin: "http://127.0.0.1:3099",
      },
    });
    expect(isSameOriginRequest(req)).toBe(true);
  });

  it("accepts reverse-proxied cPanel HTTPS requests via X-Forwarded headers", () => {
    const req = new Request("http://localhost:3000/api/orders", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        "x-forwarded-host": "ayme.com.pe",
        "x-forwarded-proto": "https",
        origin: "https://ayme.com.pe",
      },
    });
    expect(isSameOriginRequest(req)).toBe(true);
  });

  it("rejects cross-origin requests and missing Origin headers", () => {
    const evilReq = new Request("http://localhost:3000/api/orders", {
      method: "POST",
      headers: {
        host: "ayme.com.pe",
        origin: "https://evil.example",
      },
    });
    expect(isSameOriginRequest(evilReq)).toBe(false);

    const noOriginReq = new Request("http://localhost:3000/api/orders", {
      method: "POST",
      headers: { host: "ayme.com.pe" },
    });
    expect(isSameOriginRequest(noOriginReq)).toBe(false);
  });
});
