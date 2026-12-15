export const LIMA_TIME_ZONE = "America/Lima";

/**
 * Obtiene la fecha comercial YYYY-MM-DD en la zona horaria America/Lima (UTC-5 permanente).
 */
export function limaDateKey(value: Date | string = new Date()): string {
  const date = value instanceof Date ? value : new Date(parseDbTimestamp(value));
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: LIMA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const lookup = (partType: string) =>
    parts.find((part) => part.type === partType)?.value ?? "00";

  return `${lookup("year")}-${lookup("month")}-${lookup("day")}`;
}

/**
 * Desplaza una fecha comercial YYYY-MM-DD en días calendario de Lima.
 */
export function shiftLimaDate(dateKey: string, days: number): string {
  const base = new Date(`${dateKey}T12:00:00-05:00`);
  base.setUTCDate(base.getUTCDate() + days);
  return limaDateKey(base);
}

/**
 * Convierte un Date de JavaScript a cadena DATETIME(3) UTC compatible con MariaDB ('YYYY-MM-DD HH:mm:ss.SSS').
 */
export function toUtcDateTimeString(date: Date = new Date()): string {
  return date.toISOString().replace("T", " ").replace("Z", "");
}

/**
 * Convierte una fecha/hora devuelta por MariaDB (sin sufijo Z cuando dateStrings=true) a ISO-8601 UTC.
 */
export function parseDbTimestamp(value: Date | string): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(trimmed)) {
    return `${trimmed.replace(" ", "T")}Z`;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return new Date(0).toISOString();
  }
  return parsed.toISOString();
}

/**
 * Convierte una columna DATE de MariaDB a 'YYYY-MM-DD'.
 */
export function parseDbDate(value: Date | string): string {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return value.trim().slice(0, 10);
}

/**
 * Calcula los límites UTC exactos [startUtc, endExclusiveUtc) para un rango de fechas comerciales en America/Lima.
 */
export function limaRangeToUtcBounds(fromDateKey: string, toDateKey: string) {
  const start = new Date(`${fromDateKey}T00:00:00.000-05:00`);
  const endNextDay = shiftLimaDate(toDateKey, 1);
  const endExclusive = new Date(`${endNextDay}T00:00:00.000-05:00`);
  return {
    startUtc: toUtcDateTimeString(start),
    endExclusiveUtc: toUtcDateTimeString(endExclusive),
  };
}
