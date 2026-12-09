export type AdminDraft = { masjid: Record<string, string>; timing: Record<string, string> };

const prayers = ["fajr", "dhuhr", "asr", "maghrib", "isha", "jumuah"];
const scheduleFields = ["adhan", "iqamah", "iqamah_type", "iqamah_offset_min"];

/** Copies schedule values into a local draft without copying confirmations or provenance. */
export function copyPrayerSchedule(
  target: Record<string, string>,
  source: Record<string, string>,
) {
  const next = { ...target };
  for (const prayer of prayers) {
    for (const field of scheduleFields) {
      const key = `${prayer}_${field}`;
      next[key] = source[key] || "";
    }
  }
  next.timing_pattern = source.timing_pattern || "unknown";
  return next;
}

/** New Masjids have no server timing row yet; the draft ID links the two rows on save. */
export function linkTimingDraftToMasjid(masjid: Record<string, string>, timing: Record<string, string>) {
  return { ...timing, masjid_id: masjid.id || "" };
}

export function closeAdminEditor(dirty: boolean) {
  return { editorOpen: false, reviewOpen: false, dirty } as const;
}

export function savedDraftMatches(submitted: AdminDraft, current: AdminDraft, sheetSaved: boolean) {
  return sheetSaved && JSON.stringify(submitted.masjid) === JSON.stringify(current.masjid) &&
    JSON.stringify(submitted.timing) === JSON.stringify(current.timing);
}

export function editorSaveStatus(dirty: boolean, saved: boolean, publishingPending: boolean) {
  if (dirty) return "Draft · saved on this device";
  if (saved && publishingPending) return "Saved · publishing pending";
  if (saved) return "Saved";
  return "Changes save to Google Sheets";
}
