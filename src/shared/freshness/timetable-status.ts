export const TIMETABLE_SERVER_REVALIDATE_SECONDS = 300;
export const TIMETABLE_SERVER_CACHE_MAX_AGE_MS = TIMETABLE_SERVER_REVALIDATE_SECONDS * 1000;

export function isTimetableFeedStale(sourceStale: unknown, fetchedAt: number, now = Date.now()): boolean {
  return sourceStale === true || now - fetchedAt >= TIMETABLE_SERVER_CACHE_MAX_AGE_MS;
}
