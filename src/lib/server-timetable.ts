import { unstable_cache } from "next/cache";
import { isTimetableFeedStale, TIMETABLE_SERVER_REVALIDATE_SECONDS } from "@/src/lib/timetable-cache";
import { validateMasjids } from "@/src/lib/validation";
import type { Masjid } from "@/src/types/masjid";
import snapshot from "@/data/masjids.json";

export type LiveTimetable = {
  [key: string]: unknown;
  masjids: Masjid[];
  publishedAt: string;
  sourceStale: boolean;
};

type CachedFeed = { data: Record<string, unknown>; fetchedAt: number };

function publisherFailureKind(error: unknown): string {
  if (error instanceof Error && error.name === "TimeoutError") return "timeout";
  if (error instanceof Error && error.message === "Publisher unavailable") return "http_error";
  if (error instanceof Error && error.message === "Publisher response is not an object") return "invalid_response";
  if (error instanceof Error && error.message === "Publisher returned an invalid timetable") return "invalid_timetable";
  if (error instanceof SyntaxError) return "invalid_json";
  if (error instanceof TypeError) return "network_error";
  return "configuration_or_unknown_error";
}

const getCachedFeed = unstable_cache(
  async (endpoint: string): Promise<CachedFeed> => {
    const startedAt = Date.now();
    try {
      const response = await fetch(endpoint, { cache: "no-store", signal: AbortSignal.timeout(5_000) });
      if (!response.ok) throw new Error("Publisher unavailable");
      const data: unknown = await response.json();
      if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Publisher response is not an object");
      const payload = data as Record<string, unknown>;
      if (!validateMasjids(payload.masjids) || !payload.version || typeof payload.publishedAt !== "string" || !payload.publishedAt) {
        throw new Error("Publisher returned an invalid timetable");
      }
      console.info(JSON.stringify({ event: "timetable_publisher_available", durationMs: Date.now() - startedAt, masjidCount: payload.masjids.length }));
      return { data: payload, fetchedAt: Date.now() };
    } catch (error) {
      console.error(JSON.stringify({ event: "timetable_publisher_failed", reason: publisherFailureKind(error), durationMs: Date.now() - startedAt }));
      throw error;
    }
  },
  ["saffready-apps-script-timetable"],
  { revalidate: TIMETABLE_SERVER_REVALIDATE_SECONDS, tags: ["saff-timetable-feed"] },
);

export async function getLiveTimetable(endpoint = process.env.SHEETS_JSON_URL): Promise<LiveTimetable> {
  if (!endpoint) throw new Error("Timetable source is not configured");
  const cached = await getCachedFeed(endpoint);
  const cacheAgeSeconds = Math.max(0, Math.floor((Date.now() - cached.fetchedAt) / 1000));
  const stale = isTimetableFeedStale(cached.data.sourceStale, cached.fetchedAt);
  console.info(JSON.stringify({ event: "timetable_cache_served", cacheAgeSeconds, stale }));
  return {
    ...cached.data,
    masjids: cached.data.masjids as Masjid[],
    publishedAt: cached.data.publishedAt as string,
    sourceStale: stale,
  };
}

/** Shared server-side source policy used by the API and detail routes. */
export async function getTimetableWithFallback(endpoint = process.env.SHEETS_JSON_URL): Promise<LiveTimetable> {
  try {
    return await getLiveTimetable(endpoint);
  } catch (error) {
    const fallback = snapshot as LiveTimetable;
    if (!validateMasjids(fallback.masjids) || typeof fallback.publishedAt !== "string") {
      console.error(JSON.stringify({ event: "timetable_snapshot_invalid" }));
      throw new Error("No valid live timetable or bundled snapshot is available");
    }
    const ageSeconds = Math.max(0, Math.floor((Date.now() - Date.parse(fallback.publishedAt)) / 1000));
    console.warn(JSON.stringify({ event: "timetable_snapshot_fallback_activated", reason: publisherFailureKind(error), ageSeconds, stale: true }));
    return { ...fallback, sourceStale: true };
  }
}
