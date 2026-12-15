export function greeting(hour: number) {
  return hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
}
export function cards(stages: string[] = []) {
  const first = ["planning", "pregnant", "parent"]
    .filter((k) => stages.includes(k))
    .map((k) => k + "Card");
  return [...first, "water", "time", "visit"].slice(0, 3);
}
