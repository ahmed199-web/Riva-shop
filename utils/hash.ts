import * as Crypto from "expo-crypto";

export async function hashPassword(password: string): Promise<string> {
  const digest = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    password + "riva_salt_2024"
  );
  return digest;
}

export function sanitizeInput(input: string): string {
  return input
    .replace(/[<>]/g, "")
    .replace(/javascript:/gi, "")
    .replace(/on\w+=/gi, "")
    .trim();
}

export function validatePhoneNumber(phone: string): boolean {
  const cleaned = phone.replace(/[^0-9+]/g, "");
  return cleaned.length >= 10 && cleaned.length <= 15;
}

export function validatePrice(price: number): boolean {
  return price >= 0 && price <= 99999999 && isFinite(price);
}
