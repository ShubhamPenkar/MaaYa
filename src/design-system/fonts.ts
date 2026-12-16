import localFont from "next/font/local";
const heading = localFont({
  variable: "--heading",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  src: [
    {
      path: "../../node_modules/@fontsource-variable/baloo-2/files/baloo-2-latin-wght-normal.woff2",
      weight: "400 800",
      style: "normal",
    },
  ],
});
const body = localFont({
  variable: "--body",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  src: [
    {
      path: "../../node_modules/@fontsource/mukta/files/mukta-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/mukta/files/mukta-latin-600-normal.woff2",
      weight: "600",
      style: "normal",
    },
  ],
});
const headingIndic = localFont({
  variable: "--headingIndic",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  src: [
    {
      path: "../../node_modules/@fontsource-variable/baloo-2/files/baloo-2-devanagari-wght-normal.woff2",
      weight: "400 800",
      style: "normal",
    },
  ],
});
const bodyIndic = localFont({
  variable: "--bodyIndic",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  src: [
    {
      path: "../../node_modules/@fontsource/mukta/files/mukta-devanagari-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/mukta/files/mukta-devanagari-600-normal.woff2",
      weight: "600",
      style: "normal",
    },
  ],
});
export const fonts = [heading, body, headingIndic, bodyIndic]
  .map((f) => f.variable)
  .join(" ");
