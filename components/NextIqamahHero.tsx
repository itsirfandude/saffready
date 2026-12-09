import Link from "next/link";
import { PRAYER_AR, PRAYER_TA, PRAYER_EN } from "@/src/constants/prayers";
import { formatTime, type TimeFormat } from "@/src/lib/format-time";
import type { NextIqamah } from "@/src/lib/next-iqamah";
import { usePreferences } from "@/components/PreferencesProvider";
import { formatDuration } from "@/src/lib/format-duration";
import { copy } from "@/src/constants/strings";
import type { TravelEstimate } from "@/src/lib/travel";
import { masjidName } from "@/src/lib/masjid-name";
import { formatImmediateIqamahLabel, isImmediateIqamah } from "@/src/lib/format-iqamah";
import { masjidIdentityLabel } from "@/src/lib/masjid-directory";

export function NextIqamahHero({
  next, timeFormat, travel, mayMiss = false, showLocationHint = false, status,
}: {
  next: NextIqamah;
  timeFormat: TimeFormat;
  travel?: TravelEstimate | null;
  mayMiss?: boolean;
  showLocationHint?: boolean;
  status?: "ongoing" | "endingSoon";
}) {
  const { language } = usePreferences();
  const ta = language === "ta";
  const prayerName = ta ? PRAYER_TA[next.prayer] : PRAYER_EN[next.prayer];
  const name = masjidName(next.masjid, language);
  const identity = masjidIdentityLabel(next.masjid, language);
  const record = next.masjid.prayers.find((item) => item.prayer === next.prayer);
  const immediate = record ? isImmediateIqamah(record.iqamah) : Boolean(next.immediate);
  const immediateLabel = immediate ? formatImmediateIqamahLabel(language) : null;
  const travelText = travel ? copy("aboutWalk", language).replace("{n}", String(travel.walkMinutes)) : "";
  return <>
    <section className="rounded-2xl border border-[var(--accent)] bg-[var(--bg-raised)] p-4 shadow-[var(--raised-shadow)] sm:p-5">
      <p className={status ? "text-sm font-semibold text-[var(--accent)]" : "text-xs text-[var(--text-muted)]"}>{status === "ongoing" ? copy("ongoingContext", language) : status === "endingSoon" ? copy("endingSoonContext", language) : copy("nextIqamahLabel", language)}</p>
      <div className="mt-1 flex items-center justify-between gap-3">
        <div dir="ltr" className="min-w-0 flex-1">
          <p className="m-0 leading-[1.55]"><span dir="rtl" className="font-arabic-text inline-block text-left [unicode-bidi:isolate]">{PRAYER_AR[next.prayer as keyof typeof PRAYER_AR] ?? ""}</span></p>
          <p className={`whitespace-normal break-words ${ta ? "font-tamil-text text-base" : "text-sm font-medium"}`}>{prayerName}</p>
          <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <p className={`m-0 whitespace-normal break-words font-semibold leading-5 ${ta ? "font-tamil-text text-sm" : "text-sm"}`}>{name}</p>
            <p className="identity-tag max-w-full">{identity}</p>
          </div>
          {travel && <p className="mt-0.5 text-xs text-[var(--text-muted)]"><span aria-hidden="true">🚶 </span>{`${travelText} · ${Math.round(travel.adjustedDistanceKm * 1000)} m`}</p>}
          {mayMiss && <p className="mt-0.5 text-xs font-semibold stale-label">{copy("mayMiss", language)}</p>}
        </div>
        <div className="shrink-0 text-right">
          <p className="font-semibold tracking-tight text-3xl text-[var(--accent)] sm:text-4xl">{formatTime(next.time, timeFormat)}</p>
          {!status && <p className="mt-0.5 text-xs font-semibold text-[var(--accent)]">{next.tomorrow ? copy("tomorrow", language) : formatDuration(next.minutesRemaining, language)}</p>}
          {immediateLabel && <p className="mt-0.5 text-xs text-[var(--text-muted)]">{immediateLabel}</p>}
        </div>
      </div>
      <Link href={`/masjid/${next.masjid.id}`} className="mt-2 inline-flex min-h-11 items-center rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--bg)]">{ta ? "Timetable பார்க்க" : "View timetable"}</Link>
    </section>
    {showLocationHint && <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]" role="status">{copy("locationHint", language)}</p>}
  </>;
}
