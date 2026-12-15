export function jsonResponse(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function errorResponse(message: string, status: number) {
  return jsonResponse({ error: message }, status);
}

export async function readJsonBody(
  request: Request,
  maxBytes = 16_384,
): Promise<Record<string, unknown> | null> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) return null;

  const rawText = await request.text();
  if (new TextEncoder().encode(rawText).byteLength > maxBytes) return null;

  try {
    const parsed: unknown = JSON.parse(rawText);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function parseAllowedOrigins(raw: string | undefined): Set<string> {
  const origins = new Set<string>();
  if (!raw) return origins;
  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        origins.add(parsed.origin.toLowerCase());
      }
    } catch {
      // Ignora entradas malformadas en APP_ORIGIN.
    }
  }
  return origins;
}

export function isSameOriginRequest(request: Request): boolean {
  const configuredOrigins = parseAllowedOrigins(process.env.APP_ORIGIN);
  const requestUrl = new URL(request.url);
  const isProd = process.env.NODE_ENV === "production";

  const extractOrigin = (candidateHeader: string): string | null => {
    try {
      const candidate = new URL(candidateHeader);
      if (candidate.protocol !== "https:" && candidate.protocol !== "http:") {
        return null;
      }
      return candidate.origin.toLowerCase();
    } catch {
      return null;
    }
  };

  const matchesExpected = (candidateHeader: string): boolean => {
    const candidateOrigin = extractOrigin(candidateHeader);
    if (!candidateOrigin) return false;

    if (configuredOrigins.size > 0) {
      return configuredOrigins.has(candidateOrigin);
    }

    const candidateUrl = new URL(candidateOrigin);
    const hostHeader = request.headers.get("host")?.trim().toLowerCase();
    const expectedHost = hostHeader || requestUrl.host.toLowerCase();

    if (isProd) {
      return (
        candidateUrl.host.toLowerCase() === expectedHost &&
        candidateUrl.protocol === "https:"
      );
    }

    const forwardedHost = request.headers
      .get("x-forwarded-host")
      ?.split(",")[0]
      ?.trim()
      .toLowerCase();
    const devExpectedHost = forwardedHost || expectedHost;
    return candidateUrl.host.toLowerCase() === devExpectedHost;
  };

  const origin = request.headers.get("origin");
  if (origin) {
    return matchesExpected(origin);
  }

  const referer = request.headers.get("referer");
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (referer && secFetchSite === "same-origin") {
    return matchesExpected(referer);
  }

  return false;
}

export function logApiFailure(operation: string) {
  // No registra cuerpos de solicitud, parámetros SQL ni credenciales.
  console.error(`AYME API operation failed: ${operation}`);
}
