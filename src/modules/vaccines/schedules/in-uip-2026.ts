/**
 * MoHFW, Routine Immunization Manual for Health Workers, 2024, Unit 3,
 * National Immunization Schedule, Table 3.1, PDF pp. 42–43.
 * https://www.mohfw.gov.in/sites/default/files/Routine%20Immunization%20Manual%20For%20Health%20Workers.pdf
 * in-uip-2026 is the app snapshot ID, not the publication year.
 * Child vaccines only. Vitamin A is a supplement, not a vaccine.
 */
export const version = "in-uip-2026";
export type Age = { days: number } | { weeks: number } | { months: number };
const d = (days: number) => ({ days }),
  w = (weeks: number) => ({ weeks }),
  m = (months: number) => ({ months });
const names = {
  bcg: ["BCG", "बीसीजी", "बीसीजी"],
  hepB: ["Hepatitis B", "हेपेटाइटिस बी", "हिपॅटायटिस बी"],
  opv: ["Oral polio (bOPV)", "पोलियो (बीओपीवी)", "पोलिओ (बीओपीव्ही)"],
  rvv: ["Rotavirus", "रोटावायरस", "रोटाव्हायरस"],
  ipv: ["Fractional IPV", "फ्रैक्शनल आईपीवी", "फ्रॅक्शनल आयपीव्ही"],
  pcv: ["Pneumococcal (PCV)", "न्यूमोकोकल (पीसीवी)", "न्यूमोकोकल (पीसीव्ही)"],
  penta: ["Pentavalent", "पेंटावैलेंट", "पेंटाव्हॅलंट"],
  mr: ["Measles & rubella", "खसरा और रूबेला", "गोवर आणि रुबेला"],
  je: ["Japanese encephalitis", "जापानी इंसेफेलाइटिस", "जपानी मेंदूज्वर"],
  dpt: ["DPT", "डीपीटी", "डीपीटी"],
  td: ["Tetanus & diphtheria", "टिटनेस और डिप्थीरिया", "धनुर्वात आणि घटसर्प"],
} as const;
const labels = {
  birth: ["Birth", "जन्म", "जन्म"],
  "0": ["0", "०", "०"],
  "1": ["1", "१", "१"],
  "2": ["2", "२", "२"],
  "3": ["3", "३", "३"],
  b: ["Booster", "बूस्टर", "बूस्टर"],
  b1: ["Booster 1", "बूस्टर १", "बूस्टर १"],
  b2: ["Booster 2", "बूस्टर २", "बूस्टर २"],
  y10: ["10 years", "१० वर्ष", "१० वर्षे"],
  y16: ["16 years", "१६ वर्ष", "१६ वर्षे"],
};
const localized = ([en, hi, mr]: readonly string[]) => ({ en, hi, mr });
// Window end is exclusive. Max age is the printed limit (see Td below). Single target
// dates have no range. A date alone cannot establish 24 hours after birth.
function dose(
  page: 42 | 43,
  key: keyof typeof names,
  label: keyof typeof labels,
  due: Age,
  maxAge: Age,
  windowEnd: Age | null = null,
) {
  return {
    page,
    code: key + "-" + label,
    name: localized(names[key]),
    doseLabel: localized(labels[label]),
    due,
    windowEnd,
    maxAge,
    endemicOnly: key === "je",
  };
}
export const schedule = [
  dose(42, "bcg", "birth", d(0), m(12)),
  dose(42, "hepB", "birth", d(0), d(1)),
  dose(42, "opv", "0", d(0), d(15)),
  dose(42, "opv", "1", w(6), m(60)),
  dose(42, "penta", "1", w(6), m(12)),
  dose(42, "ipv", "1", w(6), m(12)),
  dose(42, "rvv", "1", w(6), m(12)),
  dose(42, "pcv", "1", w(6), m(12)),
  dose(42, "opv", "2", w(10), m(60)),
  dose(42, "penta", "2", w(10), m(12)),
  dose(42, "rvv", "2", w(10), m(12)),
  dose(42, "opv", "3", w(14), m(60)),
  dose(42, "penta", "3", w(14), m(12)),
  dose(42, "ipv", "2", w(14), m(12)),
  dose(42, "rvv", "3", w(14), m(12)),
  dose(42, "pcv", "2", w(14), m(12)),
  dose(43, "mr", "1", m(9), m(60), m(12)),
  dose(43, "je", "1", m(9), m(24), m(12)),
  dose(42, "pcv", "b", m(9), m(12), m(12)),
  dose(42, "ipv", "3", m(9), m(12), m(12)),
  dose(43, "mr", "2", m(16), m(60), m(24)),
  dose(43, "je", "2", m(16), m(24), m(24)),
  dose(43, "dpt", "b1", m(16), m(84), m(24)),
  dose(43, "opv", "b", m(16), m(60), m(24)),
  dose(43, "dpt", "b2", m(60), m(84), m(84)),
  // Td has a target at 16 itself. Include the completed age of 16.
  dose(43, "td", "y10", m(120), m(192), m(132)),
  dose(43, "td", "y16", m(192), m(192), m(204)),
];
