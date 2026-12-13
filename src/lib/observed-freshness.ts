import { copy, type Language } from "@/src/constants/strings";

export { getObservationFreshness } from "@/src/shared/freshness/observation";

export function observationFreshnessMessage(date: string | null, ageDays: number | null, language: Language): string {
  if (!date || ageDays === null) return copy("observationUnavailable", language);
  const display = new Intl.DateTimeFormat(language === "ta" ? "ta-IN" : "en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(new Date(`${date}T00:00:00+05:30`));
  const age = ageDays === 0 ? copy("observationToday", language) : `${ageDays} ${language === "ta" ? "நாட்களுக்கு முன்" : `day${ageDays === 1 ? "" : "s"} ago`}`;
  return copy("oldestObservationCompact", language).replace("{date}", display).replace("{age}", age);
}
