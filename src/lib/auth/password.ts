import bcrypt from "bcryptjs";

const BCRYPT_ROUNDS = 12;
const WEAK_SUBSTRINGS = ["123456", "password", "qwerty", "admin123", "ayme1234"];

export function isPasswordAllowed(password: unknown): password is string {
  if (typeof password !== "string") return false;
  if (password.length < 12 || password.length > 128) return false;
  if (/(.)\1{5,}/.test(password)) return false;

  const lower = password.toLowerCase();
  if (WEAK_SUBSTRINGS.some((weak) => lower.includes(weak))) return false;

  let classes = 0;
  if (/[a-z]/.test(password)) classes += 1;
  if (/[A-Z]/.test(password)) classes += 1;
  if (/\d/.test(password)) classes += 1;
  if (/[^A-Za-z0-9]/.test(password)) classes += 1;

  return classes >= 3;
}

export async function hashPassword(password: string): Promise<string> {
  if (!isPasswordAllowed(password)) {
    throw new Error(
      "La contraseña debe tener 12–128 caracteres y combinar al menos 3 tipos (mayúsculas, minúsculas, números o símbolos).",
    );
  }
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  if (typeof password !== "string" || typeof storedHash !== "string" || !storedHash) {
    return false;
  }
  try {
    return await bcrypt.compare(password, storedHash);
  } catch {
    return false;
  }
}
