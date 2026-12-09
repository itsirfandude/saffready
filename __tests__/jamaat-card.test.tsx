import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { JamaatCard } from "@/components/JamaatCard";
import { NextIqamahHero } from "@/components/NextIqamahHero";
import { MasjidList } from "@/components/MasjidList";
import { PrayerTimetable } from "@/components/PrayerTimetable";
import type { Masjid } from "@/src/types/masjid";
import type { DailyIqamah } from "@/src/lib/scheduling";
import type { NextIqamah } from "@/src/lib/next-iqamah";

const { getLanguage } = vi.hoisted(() => ({ getLanguage: vi.fn() }));
vi.mock("@/components/PreferencesProvider", () => ({ usePreferences: () => ({ language: getLanguage() }) }));

const masjid: Masjid = { id: "test-masjid", name_ta: null, name_en: "Long Community Masjid Name", address_ta: null, lat: 11, lng: 76, prayers: [{ prayer: "isha", adhan: "19:00", iqamah: "19:35", observedOn: null, effectiveFrom: null, source: "noticeboard_photo", handwritten: false, unclear: false }] };
const at = new Date("2026-11-23T14:05:00Z");
const ongoing: DailyIqamah = { masjid, prayer: "isha", time: "19:35", at };
const next: NextIqamah = { ...ongoing, at: new Date(at.getTime() + 8 * 60_000 + 42_000), minutesRemaining: 9, tomorrow: false };

describe("Jamaat cards", () => {
  beforeEach(() => getLanguage.mockReturnValue("ta"));
  it("shows a concise minute countdown and accessible walking information", () => {
    const html = renderToStaticMarkup(<JamaatCard item={next} status="next" now={at} timeFormat="12h" travel={{ distanceKm: .3, adjustedDistanceKm: .39, walkMinutes: 5, bikeMinutes: 2, mode: "walk", minutes: 5 }} />);
    expect(html).toContain("9 min");
    expect(html).not.toContain("08:42");
    expect(html).not.toContain("TIME LEFT TO IQAMAH");
    expect(html).toContain("7:35 PM");
    expect(html).toContain("5 min walk · 390 m");
    expect(html).toContain("5 min walk");
    expect(html).toContain("minute walk");
    expect(html).toContain('aria-live="off">9 min');
    expect(html).toContain("jamaat-card-next");
  });

  it("updates the countdown from the supplied current time and marks ongoing cards", () => {
    const html = renderToStaticMarkup(<JamaatCard item={ongoing} status="ongoing" now={at} timeFormat="12h" travel={null} />);
    expect(html).toContain("நடைபெறுகிறது");
    expect(html).not.toContain("TIME LEFT TO IQAMAH");
    expect(html).not.toContain("00:00");
    expect(html).toContain("jamaat-card-ongoing");
    expect(html).not.toContain("Walking time unavailable");
    const locationReadyWithoutMasjidCoordinates = renderToStaticMarkup(<JamaatCard item={ongoing} status="ongoing" now={at} timeFormat="12h" travel={null} locationState="ready" />);
    expect(locationReadyWithoutMasjidCoordinates).toContain("இந்த மஸ்ஜிதிற்கான தூரமும் நடை நேரமும் கிடைக்கவில்லை.");
    const nextHtml = renderToStaticMarkup(<JamaatCard item={next} status="next" now={new Date(at.getTime() + 1_000)} timeFormat="12h" travel={null} />);
    expect(nextHtml).toContain("9 min");
  });

  it("uses compact Salah badges and a Salah caption on cards and detail timetables", () => {
    const card = renderToStaticMarkup(<JamaatCard item={ongoing} status="ongoing" now={at} timeFormat="12h" travel={null} />);
    expect(card).toContain("நடைபெறுகிறது");
    expect(card).toContain("தொழுகை நிலை");
    expect(card).not.toContain("Iqamah status");
    const timetable = renderToStaticMarkup(<PrayerTimetable masjid={masjid} timeFormat="12h" statusByPrayer={{ isha: "ongoing" }} />);
    expect(timetable).toContain("நடைபெறுகிறது");
    expect(timetable).toContain("தொழுகை நிலை");
    expect(timetable).not.toContain("Iqamah status");
  });

  it("shows each contextual hero status once without repeating it below the time", () => {
    const ongoingHero = renderToStaticMarkup(<NextIqamahHero next={next} timeFormat="12h" status="ongoing" />);
    expect(ongoingHero.match(/தொழுகை நடைபெறுகிறது/g)).toHaveLength(1);
    const endingHero = renderToStaticMarkup(<NextIqamahHero next={next} timeFormat="12h" status="endingSoon" />);
    expect(endingHero.match(/தொழுகை முடிவடைய உள்ளது/g)).toHaveLength(1);
    expect(endingHero).not.toContain("இகாமத் நேரம்");
  });

  it("shows immediate Iqamah clock time, numerical countdown, and supporting labels", () => {
    const immediateMasjid = { ...masjid, prayers: [{ ...masjid.prayers[0], adhan: "17:55", iqamah: { type: "after_adhan" as const, offsetMin: 0 } }] };
    const immediateAt = new Date("2026-11-21T12:25:00Z");
    const beforeAdhan = new Date("2026-11-21T12:11:00Z");
    const immediateNext: NextIqamah = { ...next, masjid: immediateMasjid, time: "17:55", at: immediateAt, minutesRemaining: 14, immediate: true };
    const card = renderToStaticMarkup(<JamaatCard item={immediateNext} status="next" now={beforeAdhan} timeFormat="12h" travel={null} />);
    expect(card).toContain("5:55 PM");
    expect(card).toContain("14 min");
    expect(card).toContain("அதானுக்குப் பிறகு உடனே");
    expect(card).not.toContain("NaN");
    const hero = renderToStaticMarkup(<NextIqamahHero next={immediateNext} timeFormat="12h" />);
    expect(hero).toContain("5:55 PM");
    expect(hero).toContain("14 நிமி");
    expect(hero).toContain("அதானுக்குப் பிறகு உடனே");
    const timetable = renderToStaticMarkup(<PrayerTimetable masjid={immediateMasjid} timeFormat="12h" />);
    expect(timetable).toContain("5:55 PM");
    expect(timetable).toContain("அதானுக்குப் பிறகு உடனே");
  });

  it("shows the ending-soon status on cards and detail timetables", () => {
    const ending = { ...ongoing, at: new Date(at.getTime() - 6 * 60_000) };
    const card = renderToStaticMarkup(<JamaatCard item={ending} status="ending-soon" now={at} timeFormat="12h" travel={null} />);
    expect(card).toContain("முடிவடைய உள்ளது");
    expect(card).toContain("jamaat-card-ending-soon");
    const timetable = renderToStaticMarkup(<PrayerTimetable masjid={masjid} timeFormat="12h" statusByPrayer={{ isha: "ending-soon" }} />);
    expect(timetable).toContain("முடிவடைய உள்ளது");
  });

  it("renders full-width Next and Ongoing cards and initially limits Ongoing to two", () => {
    const manyOngoing = [ongoing, { ...ongoing, masjid: { ...masjid, id: "second" } }, { ...ongoing, masjid: { ...masjid, id: "third" } }];
    const nextItem = { ...next, masjid };
    const html = renderToStaticMarkup(<MasjidList items={[nextItem]} ongoing={manyOngoing} endingSoon={[]} timeFormat="12h" sortMode="next" onNext={() => {}} onDistance={() => {}} onUseLocation={() => {}} location={null} locationState="idle" now={at} />);
    expect(html).toContain("+1 more ongoing");
    expect((html.match(/jamaat-grid grid grid-cols-1 gap-3/g) ?? []).length).toBe(2);
    expect((html.match(/jamaat-card-ongoing/g) ?? []).length).toBe(2);
    expect(html).toContain("jamaat-card-next");
    expect(html).toContain('aria-label="என் இருப்பிடத்தைப் பயன்படுத்து"');
    expect(html).toContain("இருப்பிடம் விருப்பத்தேர்வு");
    expect(html).toContain("என் இருப்பிடத்தைப் பயன்படுத்து");
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("மஸ்ஜித்கள்");
  });

  it("keeps time sorting grouped and renders distance sorting as a flat nearest-first list", () => {
    const second = { ...masjid, id: "second", name_en: "Second Masjid", lat: 12, lng: 78 };
    const farther = { ...next, masjid: second };
    const near = { ...next, masjid };
    const shared = { items: [near, farther], ongoing: [ongoing], endingSoon: [], timeFormat: "12h" as const, onNext: () => {}, onDistance: () => {}, onUseLocation: () => {}, location: { latitude: 11, longitude: 76 }, locationState: "ready" as const, now: at };
    const timeHtml = renderToStaticMarkup(<MasjidList {...shared} sortMode="next" />);
    expect(timeHtml.indexOf("நடைபெறும் Jamaat")).toBeLessThan(timeHtml.indexOf("அடுத்த Jamaat"));
    const distanceHtml = renderToStaticMarkup(<MasjidList {...shared} sortMode="distance" />);
    expect(distanceHtml).not.toContain("Ongoing Jamaat");
    expect(distanceHtml).not.toContain("Next Jamaat</h2>");
    expect(distanceHtml.indexOf("Long Community Masjid Name")).toBeLessThan(distanceHtml.indexOf("Second Masjid"));
    expect(distanceHtml).toContain("jamaat-status-chip");
    expect(distanceHtml).toContain("aria-pressed=\"true\"");
    const deniedHtml = renderToStaticMarkup(<MasjidList {...shared} sortMode="distance" location={null} locationState="permission-denied" />);
    expect(deniedHtml).toContain("இருப்பிட அனுமதி தடுக்கப்பட்டுள்ளது");
    expect(deniedHtml).toContain("பகுதி மற்றும் பெயர் வரிசை காட்டப்படுகிறது.");
  });

  it("preserves hero prayer names, Masjid, scheduled time, timetable link, and walking distance", () => {
    const html = renderToStaticMarkup(<NextIqamahHero next={next} timeFormat="12h" travel={{ distanceKm: .3, adjustedDistanceKm: .39, walkMinutes: 5, bikeMinutes: 2, mode: "walk", minutes: 5 }} />);
    expect(html).toContain("அடுத்த இகாமத்");
    expect(html).toContain("Long Community Masjid Name");
    expect(html).toContain("7:35 PM");
    expect(html).toContain("சுமார் 5 நிமிட நடை · 390 m");
    expect(html).toContain("Timetable பார்க்க");
    expect(html).toContain("العشاء");
    const withoutLocation = renderToStaticMarkup(<NextIqamahHero next={next} timeFormat="12h" />);
    expect(withoutLocation).not.toContain("Walking details unavailable");
    expect(withoutLocation).not.toContain("நடை நேரம் கிடைக்கவில்லை");
  });

  it("keeps the hero identity badge compact and lets it wrap at narrow widths", () => {
    getLanguage.mockReturnValue("en");
    const identityMasjid = { ...masjid, affiliation: "TNTJ", locality: "Ponvizha Nagar", address_ta: "Ponvizha Nagar, Ukkadam" };
    const html = renderToStaticMarkup(<NextIqamahHero next={{ ...next, masjid: identityMasjid }} timeFormat="12h" />);
    expect(html).toContain("Ponvizha Nagar · TNTJ");
    expect(html).toContain("p-4 shadow-[var(--raised-shadow)] sm:p-5");
    expect(html).toContain("flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1");
    expect(html).toContain("identity-tag max-w-full");
    expect(html).toContain("text-sm");
    expect(html).toContain("7:35 PM");
  });

  it("shows one contextual Salah status in the hero and compact badge plus Salah status on cards", () => {
    const card=renderToStaticMarkup(<JamaatCard item={ongoing} status="ongoing" now={at} timeFormat="12h" travel={null}/>);
    const hero=renderToStaticMarkup(<NextIqamahHero next={next} timeFormat="12h" status="ongoing"/>);
    expect(card).toContain("நடைபெறுகிறது");expect(card).toContain("தொழுகை நிலை");
    expect(hero.match(/தொழுகை நடைபெறுகிறது/g)).toHaveLength(1);
  });

  it("keeps immediate-after-Adhan prayer in ongoing status with no redundant countdown", () => {
    getLanguage.mockReturnValue("en");
    const immediateMasjid={...masjid,prayers:[{...masjid.prayers[0],prayer:"maghrib" as const,adhan:"17:55",iqamah:{type:"after_adhan" as const,offsetMin:0}}]};
    const immediateAt=new Date("2026-11-21T12:25:00Z");
    const active:DailyIqamah={masjid:immediateMasjid,prayer:"maghrib",time:"17:55",at:immediateAt,immediate:true};
    const card=renderToStaticMarkup(<JamaatCard item={active} status="ongoing" now={new Date(immediateAt.getTime()+1_000)} timeFormat="12h" travel={null}/>);
    expect(card).toContain("jamaat-status-chip");expect(card).toContain("Salah status");expect(card).not.toContain("Until Adhan");expect(card).not.toContain("Until Iqamah");
  });
});
