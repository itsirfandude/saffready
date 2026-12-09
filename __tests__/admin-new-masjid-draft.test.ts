import { describe, expect, it } from "vitest";
import { copyPrayerSchedule, linkTimingDraftToMasjid } from "@/src/lib/admin-editor-state";

const prayers = ["fajr", "dhuhr", "asr", "maghrib", "isha", "jumuah"];

describe("new Masjid timing draft", () => {
  it("creates a local timing draft linked to the generated Masjid ID", () => {
    const masjid = { id: "masjidul-ihsaan-jih" };
    const timing = linkTimingDraftToMasjid(masjid, { timing_pattern: "unknown" });
    expect(timing).toMatchObject({ masjid_id: "masjidul-ihsaan-jih", timing_pattern: "unknown" });
  });

  it("copies the source schedule before save without its confirmations or provenance", () => {
    const source: Record<string, string> = { timing_pattern: "seasonal", updated_by: "admin@example.test", notes: "source note" };
    for (const prayer of prayers) {
      source[`${prayer}_adhan`] = "05:00";
      source[`${prayer}_iqamah`] = "05:20";
      source[`${prayer}_iqamah_type`] = "fixed";
      source[`${prayer}_iqamah_offset_min`] = "";
      source[`${prayer}_fixed`] = "TRUE";
      source[`${prayer}_fixed_basis`] = "Committee confirmation";
      source[`${prayer}_fixed_checked_on`] = "2026-12-09";
    }
    const copied = copyPrayerSchedule({ masjid_id: "masjidul-ihsaan-jih", fajr_fixed_basis: "" }, source);
    expect(copied).toMatchObject({ fajr_adhan: "05:00", fajr_iqamah: "05:20", timing_pattern: "seasonal" });
    expect(copied.fajr_fixed).toBeUndefined();
    expect(copied.fajr_fixed_basis).toBe("");
    expect(copied.fajr_fixed_checked_on).toBeUndefined();
    expect(copied.updated_by).toBeUndefined();
    expect(copied.notes).toBeUndefined();
  });
});
