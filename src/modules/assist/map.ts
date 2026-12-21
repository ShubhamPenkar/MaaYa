export type Reading = {
  raw_text: string;
  vaccine_guess: string;
  dose_guess: string;
  date_given: string | null;
  confidence: number;
};
const aliases: Record<string, string> = {
  bcg: "bcg",
  hepb: "hepB",
  hepatitisb: "hepB",
  opv: "opv",
  bopv: "opv",
  penta: "penta",
  pentavalent: "penta",
  ipv: "ipv",
  fipv: "ipv",
  rvv: "rvv",
  rotavirus: "rvv",
  pcv: "pcv",
  mr: "mr",
  je: "je",
  dpt: "dpt",
  td: "td",
};
export function match(row: Reading, codes: string[]) {
  const key = aliases[row.vaccine_guess.toLowerCase().replace(/[^a-z]/g, "")];
  const label = row.dose_guess
    .toLowerCase()
    .replace(/booster/, "b")
    .replace(/dose|[\s-]/g, "");
  const code =
    key +
    "-" +
    (key === "bcg" || key === "hepB"
      ? "birth"
      : key === "opv" && label === "birth"
        ? "0"
        : label);
  return codes.includes(code) ? code : null;
}
