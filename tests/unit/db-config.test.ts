import { describe, expect, it } from "vitest";
import { getMariaDbConfig, isLoopbackHost } from "@/lib/db/config";

describe("MariaDB environment and TLS configuration guardrails", () => {
  it("recognizes loopback hosts safely", () => {
    expect(isLoopbackHost("127.0.0.1")).toBe(true);
    expect(isLoopbackHost("localhost")).toBe(true);
    expect(isLoopbackHost("::1")).toBe(true);
    expect(isLoopbackHost("51.195.88.200")).toBe(false);
  });

  it("allows DB_SSL=disable only for loopback hosts unless explicitly overridden", () => {
    const localCfg = getMariaDbConfig({
      NODE_ENV: "development",
      DB_HOST: "127.0.0.1",
      DB_PORT: "3306",
      DB_USER: "ayme_app",
      DB_PASSWORD: "secret",
      DB_NAME: "ayme_dev",
      DB_SSL: "disable",
    } as unknown as NodeJS.ProcessEnv);

    expect(localCfg.ssl).toBe(false);
    expect(localCfg.environment).toBe("development");

    expect(() =>
      getMariaDbConfig({
        NODE_ENV: "production",
        DB_HOST: "51.195.88.200",
        DB_PORT: "3306",
        DB_USER: "rometeus_ayme_app",
        DB_PASSWORD: "secret",
        DB_NAME: "rometeus_ayme_produccion",
        DB_SSL: "disable",
      } as unknown as NodeJS.ProcessEnv),
    ).toThrow(/Conexión remota sin cifrar bloqueada/);
  });

  it("never defaults production silently to ssl: false and enforces strict TLS when required", () => {
    const prodRemote = getMariaDbConfig({
      NODE_ENV: "production",
      DB_HOST: "51.195.88.200",
      DB_PORT: "3306",
      DB_USER: "rometeus_ayme_app",
      DB_PASSWORD: "secret",
      DB_NAME: "rometeus_ayme_produccion",
    } as unknown as NodeJS.ProcessEnv);

    expect(prodRemote.environment).toBe("production");
    expect(prodRemote.ssl).toEqual({ rejectUnauthorized: true });

    const prodCoLocated = getMariaDbConfig({
      NODE_ENV: "production",
      DB_HOST: "127.0.0.1",
      DB_PORT: "3306",
      DB_USER: "rometeus_ayme_app",
      DB_PASSWORD: "secret",
      DB_NAME: "rometeus_ayme_produccion",
      DB_SSL: "disable",
    } as unknown as NodeJS.ProcessEnv);

    expect(prodCoLocated.ssl).toBe(false);
  });
});
