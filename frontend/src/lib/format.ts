/**
 * Display helpers. The API stores tidy machine formats (+447700900123, AB12CDE);
 * these turn them back into what people expect to read and tap.
 */

/** "+447700900123" -> "07700 900123"; non-UK numbers are shown as stored. */
export function formatPhone(stored: string): string {
  if (!stored.startsWith("+44") || stored.length !== 13) return stored;
  const national = `0${stored.slice(3)}`; // 11 digits
  const groups = (...sizes: number[]) => {
    const parts: string[] = [];
    let start = 0;
    for (const size of sizes) {
      parts.push(national.slice(start, start + size));
      start += size;
    }
    return parts.join(" ");
  };
  if (national.startsWith("07")) return groups(5, 6); // mobiles: 07700 900123
  if (national.startsWith("02")) return groups(3, 4, 4); // London etc: 020 7946 0018
  if (national.startsWith("01") && (national[2] === "1" || national[3] === "1")) {
    return groups(4, 3, 4); // big cities: 0151 123 4567
  }
  if (national.startsWith("01")) return groups(5, 6); // other areas: 01632 960123
  return groups(4, 3, 4); // 03, 08: 0300 123 4567
}

export const telHref = (phone: string) => `tel:${phone}`;
export const smsHref = (phone: string) => `sms:${phone}`;
export const whatsappHref = (phone: string) => `https://wa.me/${phone.replace(/^\+/, "")}`;

/** "AB12CDE" -> "AB12 CDE" for current-style UK plates; anything else unchanged. */
export function formatRegistration(label: string): string {
  return /^[A-Z]{2}\d{2}[A-Z]{3}$/.test(label) ? `${label.slice(0, 4)} ${label.slice(4)}` : label;
}

export function mapsHref(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

/** One-line address for showing and for map links; empty parts are skipped. */
export function addressLine(parts: (string | undefined)[]): string {
  return parts.filter((part) => part && part.trim()).join(", ");
}
