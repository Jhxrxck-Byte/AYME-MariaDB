export function moneyToCents(value: string | number): number {
  const text = typeof value === "number" ? value.toFixed(2) : value.trim();
  const match = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) {
    throw new Error("Importe monetario no válido.");
  }
  const whole = Number(match[1]);
  const fractional = Number((match[2] ?? "").padEnd(2, "0"));
  const cents = whole * 100 + fractional;
  if (!Number.isSafeInteger(cents)) {
    throw new Error("Importe fuera de rango.");
  }
  return cents;
}

export function centsToMoney(cents: number): string {
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new Error("Importe fuera de rango.");
  }
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

export function centsToNumber(cents: number): number {
  return Number(centsToMoney(cents));
}

export function formatPen(amount: number): string {
  return `S/ ${amount.toFixed(2)}`;
}
