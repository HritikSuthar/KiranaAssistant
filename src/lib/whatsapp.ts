import { createClient } from "@/lib/supabase/client";
import { normalizeIndianPhone, toWhatsAppDigits } from "@/lib/phone";
import type {
  MessageLanguage,
  MessageLog,
  MessageType,
} from "@/types/database";

export interface SendWhatsAppParams {
  shopId: string;
  customerId?: string | null;
  phone: string | null;
  messageType: MessageType;
  language: MessageLanguage;
  text: string;
  saleId?: string | null;
}

export interface SendWhatsAppResult {
  waUrl: string;
  logEntry: MessageLog | null;
}

/**
 * Centralised WhatsApp dispatch helper.
 * Currently uses wa.me deep links with URL-encoded prefilled text and records
 * customer messages in `message_log`. Can be swapped to the WhatsApp Business
 * Cloud API inside this single function without changing UI callers.
 */
export async function sendWhatsApp(
  params: SendWhatsAppParams
): Promise<SendWhatsAppResult> {
  const { shopId, customerId, phone, messageType, language, text, saleId } =
    params;

  let digits = "";
  if (phone) {
    const normalized = normalizeIndianPhone(phone);
    if (!normalized.ok || !normalized.value) {
      throw new Error(
        normalized.ok
          ? "Customer phone number is missing."
          : normalized.error
      );
    }
    digits = toWhatsAppDigits(normalized.value);
  }

  if (!digits && customerId) {
    throw new Error("Add a valid +91 phone number for this customer first.");
  }

  const encodedText = encodeURIComponent(text);
  const waUrl = digits
    ? `https://wa.me/${digits}?text=${encodedText}`
    : `https://wa.me/?text=${encodedText}`;

  let logEntry: MessageLog | null = null;

  if (customerId) {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("message_log")
      .insert({
        shop_id: shopId,
        customer_id: customerId,
        sale_id: saleId ?? null,
        message_type: messageType,
        language,
        channel: "whatsapp_wa_me",
      })
      .select("*")
      .single();

    if (error) {
      throw new Error(`Could not log message: ${error.message}`);
    }
    logEntry = data as MessageLog;
  }

  if (typeof window !== "undefined") {
    window.open(waUrl, "_blank", "noopener,noreferrer");
  }

  return { waUrl, logEntry };
}
