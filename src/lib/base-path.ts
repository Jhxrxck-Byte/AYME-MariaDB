export const BASE_PATH = "/ayme";

/**
 * Prefija rutas locales con el basePath configurado sin duplicarlo
 * ni modificar URLs externas, data URIs o blob URIs.
 */
export function withBasePath(path: string): string {
  if (!path) return path;
  if (
    /^https?:\/\//i.test(path) ||
    path.startsWith("//") ||
    path.startsWith("data:") ||
    path.startsWith("blob:")
  ) {
    return path;
  }

  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (normalized === BASE_PATH || normalized.startsWith(`${BASE_PATH}/`)) {
    return normalized;
  }

  return `${BASE_PATH}${normalized}`;
}
