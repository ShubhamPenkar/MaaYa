import { renderToStaticMarkup } from "react-dom/server";
import Landing from "../src/components/Landing";
import { locales } from "../src/i18n/locales";
export function pages() {
  return locales.map((lang) => ({
    lang,
    markup: renderToStaticMarkup(<Landing lang={lang} />),
  }));
}
