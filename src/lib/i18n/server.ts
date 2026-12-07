import { cookies } from "next/headers";
import {
  LANGUAGE_COOKIE_NAME,
  type AppLanguage,
} from "@/lib/i18n/dictionary";

export async function getServerLanguage(): Promise<AppLanguage> {
  const cookieStore = await cookies();
  const value = cookieStore.get(LANGUAGE_COOKIE_NAME)?.value;
  return value === "hi" ? "hi" : "en";
}
