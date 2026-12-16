export const REVIEW_EVENT_FIELD = "full_record_review";
export const REVIEW_EVENT_VALUE = "confirmed";
export const REVIEW_EVENT_REASON = "Full record review v1";

export type FreshnessStatus = "current" | "due" | "overdue" | "unknown";
export type ReviewEvent = { id: string; timestamp: string; reviewer: string };

function localDayNumber(value: string, timeZone: string): number | null {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value);
  const year = part("year"), month = part("month"), day = part("day");
  if (![year, month, day].every(Number.isFinite)) return null;
  return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
}

export function reviewAgeDays(timestamp: string | null | undefined, now = new Date(), timeZone = "Asia/Kolkata"): number | null {
  if (!timestamp) return null;
  const reviewedAt = Date.parse(timestamp);
  if (!Number.isFinite(reviewedAt) || reviewedAt > now.getTime()) return null;
  const reviewDay = localDayNumber(timestamp, timeZone);
  const today = localDayNumber(now.toISOString(), timeZone);
  if (reviewDay === null || today === null || reviewDay > today) return null;
  return today - reviewDay;
}

export function freshnessStatus(timestamp: string | null | undefined, now = new Date(), timeZone = "Asia/Kolkata"): FreshnessStatus {
  const age = reviewAgeDays(timestamp, now, timeZone);
  if (age === null) return "unknown";
  if (age <= 7) return "current";
  if (age <= 14) return "due";
  return "overdue";
}

export function latestFullRecordReviews(
  headers: string[], rows: string[][],
): Map<string, ReviewEvent> {
  const indexes = ["masjid_id", "field_changed", "new_value", "changed_at", "changed_by", "reason"]
    .map((key) => headers.indexOf(key));
  if (indexes.some((index) => index < 0)) return new Map();
  const [idIndex, fieldIndex, valueIndex, timeIndex, reviewerIndex, reasonIndex] = indexes;
  const result = new Map<string, ReviewEvent>();
  for (const row of rows) {
    if (row[fieldIndex] !== REVIEW_EVENT_FIELD || row[valueIndex] !== REVIEW_EVENT_VALUE || row[reasonIndex] !== REVIEW_EVENT_REASON) continue;
    const id = row[idIndex]?.trim(), timestamp = row[timeIndex]?.trim();
    if (!id || !timestamp || !Number.isFinite(Date.parse(timestamp))) continue;
    const prior = result.get(id);
    if (!prior || Date.parse(timestamp) > Date.parse(prior.timestamp)) {
      result.set(id, { id, timestamp, reviewer: row[reviewerIndex]?.trim() || "Admin identity unavailable" });
    }
  }
  return result;
}

export function freshnessCounts(statuses: FreshnessStatus[]) {
  return statuses.reduce((counts, status) => ({ ...counts, [status]: counts[status] + 1 }), {
    current: 0, due: 0, overdue: 0, unknown: 0,
  });
}
