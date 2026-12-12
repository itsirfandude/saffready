import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const expected = [
  "id", "name_en", "name_ta", "maps_name", "affiliation", "address", "latitude", "longitude",
  "maps_url", "active", "observed_on", "source", "notes", "locality",
];
const existingWorkbookHeaders = expected.slice(0, 13);

function appsScriptMasjidHeaders() {
  const script = readFileSync("google-sheets/Code.gs", "utf8");
  const match = script.match(/Masjids:\s*\[([^\]]+)\]/);
  if (!match) throw new Error("Could not find Apps Script Masjids schema");
  return [...match[1].matchAll(/'([^']+)'/g)].map((item) => item[1]);
}

describe("Masjids spreadsheet schema", () => {
  it("removes the four observance columns and places locality in N in code schemas", () => {
    const generator = readFileSync("google-sheets/generate_workbook.py", "utf8");
    const generatorHeaders = generator.match(/headers=\[([^\]]+)\]/)?.[1];
    if (!generatorHeaders) throw new Error("Could not find workbook generator Masjids headers");
    const parsedGeneratorHeaders = [...generatorHeaders.matchAll(/'([^']+)'/g)].map((item) => item[1]);
    const workbookHeaders = JSON.parse(execFileSync("python3", ["-c", "import json; from openpyxl import load_workbook; print(json.dumps(list(load_workbook('google-sheets/SaffReady_Timetable.xlsx', read_only=True, data_only=True)['Masjids'].values)[0]))"], { encoding: "utf8" }));
    const workbookTitle = execFileSync("python3", ["-c", "from openpyxl import load_workbook; print(load_workbook('google-sheets/SaffReady_Timetable.xlsx', read_only=True, data_only=True)['Read Me']['A1'].value)"], { encoding: "utf8" }).trim();

    for (const headers of [parsedGeneratorHeaders, appsScriptMasjidHeaders()]) {
      expect(headers).toEqual(expected);
      expect(headers[13]).toBe("locality");
    }
    expect(generator).not.toMatch(/'ishraq'|'sunrise'|'solar_noon'|'sunset'/);
    expect(readFileSync("google-sheets/Code.gs", "utf8")).not.toMatch(/'ishraq'|'sunrise'|'solar_noon'|'sunset'/);
    expect(workbookHeaders).toEqual(existingWorkbookHeaders);
    expect(workbookTitle).toBe("Saff timetable workbook");
  });
});
