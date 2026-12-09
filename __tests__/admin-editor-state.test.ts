import { describe, expect, it } from "vitest";
import { closeAdminEditor, editorSaveStatus, savedDraftMatches } from "@/src/lib/admin-editor-state";

describe("admin editor state regressions", () => {
  it("closes the editor and review from both Directory and X without discarding a dirty draft", () => {
    expect(closeAdminEditor(true)).toEqual({ editorOpen: false, reviewOpen: false, dirty: true });
  });

  it("clears only the exact draft that the server confirmed was saved to Sheets", () => {
    const saved = { masjid: { id: "one", name_en: "Updated" }, timing: { fajr_adhan: "05:10" } };
    expect(savedDraftMatches(saved, saved, true)).toBe(true);
    expect(savedDraftMatches(saved, { ...saved, timing: { fajr_adhan: "05:15" } }, true)).toBe(false);
    expect(savedDraftMatches(saved, saved, false)).toBe(false);
  });

  it("shows saved and publishing pending after a Sheet save whose publication failed", () => {
    expect(editorSaveStatus(false, true, true)).toBe("Saved · publishing pending");
    expect(editorSaveStatus(false, true, false)).toBe("Saved");
    expect(editorSaveStatus(true, false, false)).toBe("Draft · saved on this device");
  });
});
