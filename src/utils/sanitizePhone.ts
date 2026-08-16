// src/utils/sanitizePhone.ts
export function sanitizePhone(input: string): string {
  return (input || "").replace(/\D/g, "");
}
