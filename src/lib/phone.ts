export type PhoneNormalizeResult =
  | { ok: true; value: string | null }
  | { ok: false; error: string };

/**
 * Normalises Indian mobile numbers to "+91XXXXXXXXXX" (+91 + 10 digits, no spaces).
 */
export function normalizeIndianPhone(raw: string): PhoneNormalizeResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true, value: null };
  }

  const digits = trimmed.replace(/\D/g, "");

  if (digits.length === 10) {
    return { ok: true, value: `+91${digits}` };
  }

  if (digits.length === 11 && digits.startsWith("0")) {
    return { ok: true, value: `+91${digits.slice(1)}` };
  }

  if (digits.length === 12 && digits.startsWith("91")) {
    return { ok: true, value: `+${digits}` };
  }

  return {
    ok: false,
    error: "Enter a valid 10-digit Indian mobile number (e.g. 9876543210).",
  };
}

/**
 * Strips '+' for wa.me/<digits> URLs.
 */
export function toWhatsAppDigits(normalizedPhone: string): string {
  return normalizedPhone.replace(/\D/g, "");
}

export function formatPhoneDisplay(phone: string | null): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  return phone;
}
