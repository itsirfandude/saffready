export type AdminDraft = { masjid: Record<string, string>; timing: Record<string, string> };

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
