export type { IqamahValue, Masjid, PrayerKey, PrayerRecord, TimingPattern } from "./domain/masjid";
export { isDarkTheme, isTheme, THEME_COLORS, THEME_OPTIONS } from "./design/theme";
export type { Theme } from "./design/theme";
export { PRAYER_AR, PRAYER_EN, PRAYER_ORDER, PRAYER_TA } from "./domain/prayer";

export { validateMasjids } from "./validation/masjid";

export { classifyJamaat, getDailyIqamahs, iqamahDayOffset, resolveIqamah } from "./scheduling/prayer-times";
export type { DailyIqamah, JamaatStatus } from "./scheduling/prayer-times";
export { getAllNextIqamah, getNextIqamah } from "./scheduling/next-iqamah";
export type { NextIqamah, UnavailableIqamah } from "./scheduling/next-iqamah";
export { COUNTDOWN_REFRESH_MS, formatCountdown, minutesUntil } from "./scheduling/countdown";

export { formatTime } from "./formatting/time";
export type { TimeFormat } from "./formatting/time";
export { formatImmediateIqamahLabel, formatIqamahValue, isImmediateIqamah } from "./formatting/iqamah";

export { estimateTravel, haversineDistanceKm, isReachable, travelForMasjid } from "./directory/travel";
export type { TravelEstimate, UserLocation } from "./directory/travel";
export { formatDistance, sortByDistance } from "./directory/distance";
export type { DirectorySort } from "./directory/masjids";
export {
  filterMasjids,
  getDirectoryOptions,
  masjidAffiliationDisplay,
  masjidIdentityLabel,
  masjidLocalityDisplay,
  masjidSearchText,
  normalizeAffiliationDisplay,
  normalizeSearchText,
  sortMasjids,
} from "./directory/masjids";

export { daysSince, freshnessLabel } from "./freshness/date";
export { getObservationFreshness } from "./freshness/observation";
export { isTimetableFeedStale } from "./freshness/timetable-status";
