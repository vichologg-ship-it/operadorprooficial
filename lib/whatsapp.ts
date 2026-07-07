/**
 * Genera un link wa.me. Normaliza números chilenos: "9 1234 5678",
 * "+56 9 1234 5678", "56912345678" → https://wa.me/56912345678
 * En Fase 6+ esta interfaz se reimplementa sobre WhatsApp Business API
 * sin cambiar a quienes la llaman.
 */
export function waLink(phone: string, text?: string): string {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 9 && digits.startsWith("9")) digits = "56" + digits;
  if (digits.length === 8) digits = "569" + digits;
  const base = `https://wa.me/${digits}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
