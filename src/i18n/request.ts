import { getRequestConfig } from "next-intl/server";
import { isLocale, messages } from "./locales";
export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = isLocale(requested) ? requested : "en";
  return { locale, messages: messages[locale] };
});
