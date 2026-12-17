import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const code = readFileSync(new URL("../google-sheets/Code.gs", import.meta.url), "utf8");
const prayers = ["fajr", "dhuhr", "asr", "maghrib", "isha", "jumuah"];

class Sheet {
  formats: Array<{ row: number; column: number; format: string }> = [];
  parent?: { getSheetByName: (name: string) => Sheet | undefined };
  constructor(public values: string[][], private name = "test sheet") {}
  getName() { return this.name; }
  getDataRange() { return { getDisplayValues: () => this.values.map(row => [...row]) }; }
  getLastRow() { return this.values.length; }
  getRange(row: number, column: number, rows = 1, columns = 1) {
    return {
      setValues: (values: string[][]) => values.forEach((value, ri) => {
        this.values[row - 1 + ri] ||= [];
        for (let ci = 0; ci < value.length; ci++) this.values[row - 1 + ri][column - 1 + ci] = value[ci];
      }),
      setValue: (value: string) => { this.values[row - 1] ||= []; this.values[row - 1][column - 1] = value; },
      setNumberFormat: (format: string) => { this.formats.push({ row, column, format }); },
      getDisplayValue: () => this.values[row - 1]?.[column - 1] || "",
    };
  }
  getParent() { return this.parent; }
  appendRow(value: string[]) { this.values.push([...value]); }
}

function makeMasjid(id: string) {
  return { id, name_en: "Masjid Test", name_ta: "", maps_name: "", affiliation: "", address: "", latitude: "", longitude: "", maps_url: "", active: "TRUE", observed_on: "", source: "noticeboard_photo", notes: "", locality: "" };
}

function makeTiming(id: string) {
  const timing: Record<string, string> = { masjid_id: id, timing_pattern: "unknown", effective_from: "", updated_at: "", updated_by: "", notes: "", handwritten_prayers: "", unclear_prayers: "" };
  for (const prayer of prayers) {
    timing[`${prayer}_adhan`] = prayer === "jumuah" ? "12:45" : "05:15";
    timing[`${prayer}_iqamah`] = prayer === "jumuah" ? "13:00" : prayer === "maghrib" ? "" : "05:45";
    timing[`${prayer}_iqamah_type`] = prayer === "maghrib" ? "after_adhan" : "fixed";
    timing[`${prayer}_iqamah_offset_min`] = prayer === "maghrib" ? "0" : "";
    timing[`${prayer}_fixed`] = "";
    timing[`${prayer}_fixed_basis`] = "";
    timing[`${prayer}_fixed_checked_on`] = "";
  }
  return timing;
}

function runSave(existing: boolean, changes?: Record<string, string>, affiliation = "") {
  const sheets: Record<string, Sheet> = {};
  const properties = { getProperty: (key: string) => key === "SPREADSHEET_ID" ? "test-sheet" : '{"masjids":[]}', setProperty: () => undefined };
  const ss = { getSheetByName: (name: string) => sheets[name] };
  const context: Record<string, any> = {
    LockService: { getDocumentLock: () => ({ tryLock: () => true, releaseLock: () => undefined }) },
    Session: { getActiveUser: () => ({ getEmail: () => "editor@example.test" }) },
    PropertiesService: { getScriptProperties: () => properties },
    SpreadsheetApp: { openById: () => ss },
    Utilities: { formatDate: () => "2026-12-09" },
  };
  runInNewContext(code, context);
  const required = runInNewContext("REQUIRED", context) as Record<string, string[]>;
  const id = "masjidul-format-test";
  const masjidRow = makeMasjid(id), timingRow = makeTiming(id);
  timingRow.updated_at = "2026-12-01T00:00:00.000Z";
  timingRow.updated_by = "Previous editor";
  const toRow = (headers: string[], record: Record<string, string>) => headers.map(key => record[key] || "");
  sheets.Masjids = new Sheet([required.Masjids, ...(existing ? [toRow(required.Masjids, masjidRow)] : [])], "Masjids");
  sheets["Prayer Timings"] = new Sheet([required["Prayer Timings"], ...(existing ? [toRow(required["Prayer Timings"], timingRow)] : [])], "Prayer Timings");
  sheets["Timing History"] = new Sheet([required["Timing History"]], "Timing History");
  sheets.Settings = new Sheet([required.Settings, ["data_version", "1"], ["last_published_at", ""], ["timezone", "Asia/Kolkata"]], "Settings");
  for (const sheet of Object.values(sheets)) sheet.parent = ss;
  const input = { masjid: { ...masjidRow, affiliation }, timing: { ...timingRow, ...changes }, expectedMasjid: null, expectedTiming: null, expectedUpdatedAt: null, editor: "Saff Admin (shared account)" };
  context.saveAdminRecord_({ ...input, action: "save" });
  return { context, sheets, id };
}

function prayerTimeColumns(headers: string[]) {
  return prayers.flatMap(prayer => [headers.indexOf(`${prayer}_adhan`) + 1, headers.indexOf(`${prayer}_iqamah`) + 1]);
}

describe("Apps Script admin prayer time formatting", () => {
  it.each([{ existing: false, label: "new" }, { existing: true, label: "existing" }])("sets HH:mm on every prayer time cell when saving a $label timing row", ({ existing }) => {
    const { sheets } = runSave(existing);
    const timingSheet = sheets["Prayer Timings"];
    expect(timingSheet.formats.filter(format => format.format === "HH:mm")).toHaveLength(12);
    expect(timingSheet.formats.filter(format => format.format === "HH:mm")).toEqual(prayerTimeColumns(timingSheet.values[0]).map(column => ({ row: 2, column, format: "HH:mm" })));
  });

  it("publishes fixed and immediate prayer times as exact HH:mm strings", () => {
    const { context, id } = runSave(false);
    const feed = JSON.parse(JSON.stringify(context.buildDataset_()));
    const masjid = feed.masjids.find((record: { id: string }) => record.id === id);
    expect(masjid.updatedAt).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    expect(masjid.updatedBy).toBe("Saff Admin (shared account)");
    expect(masjid.prayers.find((prayer: { prayer: string }) => prayer.prayer === "fajr")).toMatchObject({ adhan: "05:15", iqamah: "05:45" });
    expect(masjid.prayers.find((prayer: { prayer: string }) => prayer.prayer === "maghrib")).toMatchObject({ adhan: "05:15", iqamah: { type: "after_adhan", offsetMin: 0 } });
  });

  it("persists an ISO timestamp and shared-account identity after an Admin timing change", () => {
    const { sheets } = runSave(true, { fajr_adhan: "05:20" });
    const headers = sheets["Prayer Timings"].values[0];
    const row = sheets["Prayer Timings"].values[1];
    expect(row[headers.indexOf("updated_at")]).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    expect(row[headers.indexOf("updated_by")]).toBe("Saff Admin (shared account)");
    expect(sheets["Prayer Timings"].formats).toContainEqual({ row: 2, column: 28, format: "@" });
  });

  it("does not advance timing metadata for an unchanged existing save", () => {
    const { sheets } = runSave(true);
    const headers = sheets["Prayer Timings"].values[0];
    const row = sheets["Prayer Timings"].values[1];
    expect(row[headers.indexOf("updated_at")]).toBe("2026-12-01T00:00:00.000Z");
    expect(row[headers.indexOf("updated_by")]).toBe("Previous editor");
  });

  it("recognizes and publishes a newly introduced source affiliation", () => {
    const { context, id } = runSave(false, undefined, "Community Group");
    const feed = JSON.parse(JSON.stringify(context.buildDataset_()));
    expect(feed.masjids.find((record: { id: string }) => record.id === id).affiliation).toBe("Community Group");
  });

  it("timestamps and identifies a single-cell sheet timing edit", () => {
    const { context, sheets } = runSave(true);
    const sheet = sheets["Prayer Timings"], headers = sheet.values[0];
    const column = headers.indexOf("fajr_adhan") + 1;
    sheet.values[1][column - 1] = "05:20";
    context.recordTimingHistory({ range: { getSheet: () => sheet, getRow: () => 2, getNumRows: () => 1, getNumColumns: () => 1, getColumn: () => column }, oldValue: "05:15", value: "05:20" });
    expect(sheet.values[1][headers.indexOf("updated_at")]).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    expect(sheet.values[1][headers.indexOf("updated_by")]).toBe("editor@example.test");
  });
});
