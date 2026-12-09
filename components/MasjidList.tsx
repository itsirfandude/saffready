import type { TimeFormat } from "@/src/lib/format-time";
import type { NextIqamah, UnavailableIqamah } from "@/src/lib/next-iqamah";
import { useEffect, useMemo, useState } from "react";
import { JamaatCard } from "@/components/JamaatCard";
import type { DailyIqamah } from "@/src/lib/scheduling";
import { usePreferences } from "@/components/PreferencesProvider";
import type { UserLocation } from "@/src/lib/distance";
import { travelForMasjid } from "@/src/lib/travel";
import { copy } from "@/src/constants/strings";
import { formatDistance } from "@/src/lib/distance";
import type { LocationState } from "@/src/lib/location";
import { classifyJamaat } from "@/src/lib/scheduling";
import { filterMasjids, getDirectoryOptions, sortMasjids, type DirectorySort, masjidIdentityLabel } from "@/src/lib/masjid-directory";

const DIRECTORY_FILTERS_KEY = "saffready-directory-filters";

export function MasjidList({
  items, ongoing, endingSoon, timeFormat, sortMode, onNext, onDistance, onAlphabetical, onArea, onUseLocation, location, locationState, now,
}: {
  items: (NextIqamah | UnavailableIqamah)[];
  ongoing: DailyIqamah[];
  endingSoon: DailyIqamah[];
  timeFormat: TimeFormat;
  sortMode: DirectorySort;
  onNext: () => void;
  onDistance: () => void;
  onAlphabetical?: () => void;
  onArea?: () => void;
  onUseLocation: () => void;
  location: UserLocation | null;
  locationState: LocationState;
  now: Date;
}) {
  const { language } = usePreferences();
  const [ongoingOpen, setOngoingOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [area, setArea] = useState("");
  const [affiliation, setAffiliation] = useState("");
  const [filtersRestored, setFiltersRestored] = useState(false);
  const ta = language === "ta";
  const status = locationState === "loading" ? copy("locationLoading", language)
    : locationState === "permission-denied" ? copy("locationDenied", language)
      : locationState === "timeout" ? copy("locationTimedOut", language)
        : locationState === "unsupported" ? copy("locationUnsupported", language)
          : locationState === "error" ? copy("locationUnavailable", language) : "";
  const locationAction = locationState === "permission-denied" || locationState === "error" || locationState === "timeout" || locationState === "unsupported"
    ? copy("retryLocation", language) : copy("useLocation", language);
  const fallbackSortMessage = ta ? "பகுதி மற்றும் பெயர் வரிசை காட்டப்படுகிறது." : "Showing area and name order.";
  const locationMessage = sortMode === "distance" && !location
    ? [status, fallbackSortMessage].filter(Boolean).join(" ")
    : status || copy("locationHint", language);
  const masjids = useMemo(() => items.map((item) => item.masjid), [items]);
  const options = useMemo(() => getDirectoryOptions(masjids), [masjids]);
  const visibleItems = useMemo(() => {
    const filtered = filterMasjids(masjids, query, area, affiliation);
    const allowedIds = new Set(filtered.map((masjid) => masjid.id));
    return sortMasjids(items.filter((item) => allowedIds.has(item.masjid.id)), sortMode, location);
  }, [items, masjids, query, area, affiliation, sortMode, location]);
  const hasFilters = Boolean(query.trim() || area || affiliation);
  const showDirectory = sortMode !== "next" || hasFilters;

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(DIRECTORY_FILTERS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { query?: string; area?: string; affiliation?: string };
        setQuery(typeof parsed.query === "string" ? parsed.query : "");
        setArea(typeof parsed.area === "string" ? parsed.area : "");
        setAffiliation(typeof parsed.affiliation === "string" ? parsed.affiliation : "");
      }
    } catch { /* Keep the in-memory defaults when session storage is unavailable. */ }
    setFiltersRestored(true);
  }, []);

  useEffect(() => {
    if (!filtersRestored) return;
    try { sessionStorage.setItem(DIRECTORY_FILTERS_KEY, JSON.stringify({ query, area, affiliation })); } catch { /* Filtering still works without persistence. */ }
  }, [filtersRestored, query, area, affiliation]);

  const clearAll = () => { setQuery(""); setArea(""); setAffiliation(""); onNext(); };

  const renderItem = (item: NextIqamah | UnavailableIqamah) => {
    const travel = location ? travelForMasjid(location, item.masjid) : null;
    if ("unavailable" in item) return <div key={item.masjid.id} className="ink-card min-w-0 rounded-xl px-3 py-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1"><p className="break-words text-sm font-semibold">{item.masjid.name_en}</p><span className="identity-tag">{masjidIdentityLabel(item.masjid, language)}</span></div>
      <p className="text-xs text-[var(--text-muted)]">{ta ? "Timings கிடைக்கவில்லை" : "Timings unavailable"}</p>
    </div>;
    const active = showDirectory ? ongoing.find((daily) => daily.masjid.id === item.masjid.id) ?? endingSoon.find((daily) => daily.masjid.id === item.masjid.id) : undefined;
    const jamaatItem = active ? { ...active, minutesRemaining: 0, tomorrow: false } : item;
    const jamaatStatus = active ? classifyJamaat(active.at, now) : "next";
    const cardStatus = jamaatStatus === "ongoing" ? "ongoing" : jamaatStatus === "ending-soon" ? "ending-soon" : "next";
    const card = <JamaatCard item={jamaatItem} status={cardStatus} now={now} timeFormat={timeFormat} travel={travel} locationState={locationState} />;
    if (sortMode === "distance") return <div key={`${item.masjid.id}-${item.prayer}`} className="relative min-w-0">{card}{travel ? <span className="distance-detail">{formatDistance(travel.adjustedDistanceKm)}</span> : locationState === "ready" ? <span className="distance-detail">{copy("travelUnavailable", language)}</span> : null}</div>;
    return <div key={`${item.masjid.id}-${item.prayer}`} className="min-w-0">{card}</div>;
  };

  return <div className="mt-0 min-w-0">
    <div className="mb-2 flex items-end justify-between gap-3">
      <h2 className="text-lg font-semibold leading-7">{ta ? "மஸ்ஜித்கள்" : "Masjids"}</h2>
      <span className="text-xs tabular-nums text-[var(--text-muted)]" aria-live="polite" aria-label={`${visibleItems.length} matching masjids`}>{visibleItems.length} {ta ? "பொருத்தங்கள்" : "matching"}</span>
    </div>

    <div className="mb-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
      <label className="sr-only" htmlFor="masjid-directory-search">{ta ? "மஸ்ஜித்களைத் தேடு" : "Search Masjids"}</label>
      <div className="relative min-w-0">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7"/><path d="m16 16 4 4"/></svg>
        <input id="masjid-directory-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={ta ? "பெயர், பகுதி அல்லது இணைப்பு தேடுங்கள்" : "Search name, area or affiliation"} className="min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-card)] pl-9 pr-3 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]" />
      </div>
      <div className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="masjid-area-filter">{ta ? "பகுதி வடிகட்டி" : "Filter by area"}</label>
        <select id="masjid-area-filter" value={area} onChange={(event) => setArea(event.target.value)} className="min-h-11 min-w-28 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3 text-sm text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
          <option value="">{ta ? "அனைத்து பகுதிகள்" : "All areas"}</option>
          {options.areas.map((value) => <option key={value} value={value}>{value}</option>)}
          {options.hasUnclassifiedArea && <option value="__unclassified__">{ta ? "வகைப்படுத்தப்படாத பகுதி" : "Area unclassified"}</option>}
        </select>
        <label className="sr-only" htmlFor="masjid-affiliation-filter">{ta ? "இணைப்பு வடிகட்டி" : "Filter by affiliation"}</label>
        <select id="masjid-affiliation-filter" value={affiliation} onChange={(event) => setAffiliation(event.target.value)} className="min-h-11 min-w-32 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3 text-sm text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
          <option value="">{ta ? "அனைத்து இணைப்புகள்" : "All affiliations"}</option>
          {options.affiliations.map((value) => <option key={value} value={value}>{value}</option>)}
          {options.hasUnclassifiedAffiliation && <option value="__unclassified__">{ta ? "வகைப்படுத்தப்படாத இணைப்பு" : "Affiliation unclassified"}</option>}
        </select>
        {hasFilters && <button type="button" onClick={clearAll} className="min-h-11 rounded-xl px-3 text-sm font-semibold text-[var(--accent)] underline underline-offset-2">{ta ? "அனைத்தையும் அழி" : "Clear all"}</button>}
      </div>
    </div>

    <div role="group" aria-label={ta ? "வரிசை மற்றும் இருப்பிடக் கட்டுப்பாடுகள்" : "Sort and location controls"} className="mb-2 flex flex-wrap items-center gap-2 text-xs">
      {(["next", "distance", "alphabetical", "area"] as const).map((mode) => {
        const labels = ta ? { next: "அடுத்த இகாமத்", distance: "அருகில்", alphabetical: "பெயர்", area: "பகுதி" } : { next: "Next prayer", distance: "Closest", alphabetical: "Name A–Z", area: "Area" };
        const action = mode === "next" ? onNext : mode === "distance" ? onDistance : mode === "alphabetical" ? onAlphabetical ?? onNext : onArea ?? onNext;
        return <button key={mode} type="button" aria-pressed={sortMode === mode} onClick={action} disabled={mode === "distance" && locationState === "loading"} className={`min-h-11 rounded-lg px-3 disabled:opacity-60 ${sortMode === mode ? "border border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_10%,var(--bg-card))] font-semibold text-[var(--accent)]" : "border border-[var(--border)] text-[var(--text-muted)]"}`}>{labels[mode]}</button>;
      })}
      <button type="button" aria-label={locationAction} onClick={onUseLocation} disabled={locationState === "loading"} className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[var(--border)] px-3 text-[var(--text)] disabled:opacity-60">
        {locationState === "loading" ? <span aria-hidden="true" className="animate-pulse text-lg">…</span> : <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 21s7-5.1 7-12a7 7 0 1 0-14 0c0 6.9 7 12 7 12Z"/><circle cx="12" cy="9" r="2.3"/></svg>}
        <span>{locationState === "loading" ? copy("locationLoading", language) : locationAction}</span>
      </button>
    </div>
    {(status || !location) && <p role="status" aria-live="polite" className="mb-2 min-h-4 text-[11px] leading-5 text-[var(--text-muted)]">{locationMessage}</p>}

    {!showDirectory && ongoing.length > 0 && <section aria-labelledby="ongoing-heading" className="mb-5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 id="ongoing-heading" className="text-base font-semibold">{ta ? "நடைபெறும் Jamaat" : "Ongoing Jamaat"}</h2>
        {ongoing.length > 2 && <button type="button" aria-expanded={ongoingOpen} aria-controls="ongoing-jamaats" onClick={() => setOngoingOpen((open) => !open)} className="min-h-10 px-2 text-sm font-semibold text-[var(--accent)]">{ongoingOpen ? (ta ? "குறைவாகக் காட்டு" : "Show less") : `+${ongoing.length - 2} more ongoing`}</button>}
      </div>
      <div id="ongoing-jamaats" className="jamaat-grid grid grid-cols-1 gap-3">{(ongoingOpen ? ongoing : ongoing.slice(0, 2)).map((item) => <JamaatCard key={`${item.masjid.id}-${item.prayer}-${item.time}`} item={item} status="ongoing" now={now} timeFormat={timeFormat} travel={location ? travelForMasjid(location, item.masjid) : null} locationState={locationState} />)}</div>
    </section>}
    {!showDirectory && endingSoon.length > 0 && <section aria-labelledby="ending-soon-heading" className="mb-5">
      <h2 id="ending-soon-heading" className="mb-2 text-base font-semibold">{ta ? "முடிவடைய உள்ள Jamaat" : "Ending soon"}</h2>
      <div className="jamaat-grid grid grid-cols-1 gap-3">{endingSoon.map((item) => <JamaatCard key={`${item.masjid.id}-${item.prayer}-${item.time}`} item={item} status="ending-soon" now={now} timeFormat={timeFormat} travel={location ? travelForMasjid(location, item.masjid) : null} locationState={locationState} />)}</div>
    </section>}
    <section aria-label={ta ? "மஸ்ஜித் முடிவுகள்" : "Masjid results"} className="min-w-0">
      {!showDirectory && <h2 className="mb-2 text-base font-semibold">{ta ? "அடுத்த Jamaat" : "Next Jamaat"}</h2>}
      {visibleItems.length ? <div className="jamaat-grid grid grid-cols-1 gap-3">{visibleItems.map(renderItem)}</div> : <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg-card)] px-4 py-6 text-center">
        <p className="text-sm font-semibold">{ta ? "மஸ்ஜித்கள் எதுவும் பொருந்தவில்லை" : "No Masjids match"}</p>
        <p className="mt-1 text-xs text-[var(--text-muted)]">{ta ? "தேடல் அல்லது வடிகட்டிகளை மாற்றிப் பாருங்கள்." : "Try a different search or clear your filters."}</p>
        {(hasFilters || sortMode !== "next") && <button type="button" onClick={clearAll} className="mt-3 min-h-11 rounded-lg px-3 text-sm font-semibold text-[var(--accent)]">{ta ? "அனைத்தையும் அழி" : "Clear all"}</button>}
      </div>}
    </section>
  </div>;
}
