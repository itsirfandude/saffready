import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as shared from "@/src/shared";

const sharedRoot = path.resolve(process.cwd(), "src/shared");

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(fullPath) : /\.(?:ts|tsx)$/.test(entry.name) ? [fullPath] : [];
  });
}

function moduleSpecifiers(source: string): string[] {
  const patterns = [
    /^\s*import\s*["']([^"']+)["']/gm,
    /\b(?:import|export)\s+(?:type\s+)?[\s\S]*?\bfrom\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
    /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  return patterns.flatMap((pattern) => [...source.matchAll(pattern)].map((match) => match[1]));
}

describe("portable shared domain boundary", () => {
  it("resolves every shared import within src/shared and rejects platform/server dependencies", () => {
    const files = sourceFiles(sharedRoot);
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      const source = readFileSync(file, "utf8");
      expect(source).not.toMatch(/\b(?:window|document|localStorage|sessionStorage|navigator|Buffer|process)\b|\brequire\s*\(/);

      for (const specifier of moduleSpecifiers(source)) {
        expect(specifier, `${path.relative(sharedRoot, file)} imports ${specifier}`).toMatch(/^\./);
        const resolved = path.resolve(path.dirname(file), specifier);
        expect(resolved.startsWith(`${sharedRoot}${path.sep}`) || resolved === sharedRoot).toBe(true);
        expect([resolved, `${resolved}.ts`, `${resolved}.tsx`, path.join(resolved, "index.ts")].some(existsSync), `${specifier} resolves from ${file}`).toBe(true);
        expect(specifier).not.toMatch(/^(?:next(?:\/|$)|node:|server-only$|fs(?:\/|$)|path$)/);
        expect(specifier).not.toMatch(/admin-auth|admin-security|google-sheets|server-timetable|admin-rate-limit/);
      }
    }
  });

  it("keeps the public entry point limited to the explicit portable API", () => {
    expect(Object.keys(shared).sort()).toEqual([
      "classifyJamaat",
      "COUNTDOWN_REFRESH_MS",
      "daysSince",
      "estimateTravel",
      "filterMasjids",
      "formatCountdown",
      "formatDistance",
      "formatImmediateIqamahLabel",
      "formatIqamahValue",
      "formatTime",
      "freshnessLabel",
      "getAllNextIqamah",
      "getDailyIqamahs",
      "getDirectoryOptions",
      "getNextIqamah",
      "getObservationFreshness",
      "haversineDistanceKm",
      "iqamahDayOffset",
      "isImmediateIqamah",
      "isReachable",
      "isTimetableFeedStale",
      "masjidAffiliationDisplay",
      "masjidIdentityLabel",
      "masjidLocalityDisplay",
      "masjidSearchText",
      "minutesUntil",
      "normalizeAffiliationDisplay",
      "normalizeSearchText",
      "PRAYER_AR",
      "PRAYER_EN",
      "PRAYER_ORDER",
      "PRAYER_TA",
      "resolveIqamah",
      "sortByDistance",
      "sortMasjids",
      "travelForMasjid",
      "THEME_COLORS",
      "THEME_OPTIONS",
      "isDarkTheme",
      "isTheme",
      "validateMasjids",
    ].sort());
  });

  it("makes representative portable behavior available from the shared entry point", () => {
    expect(shared.formatTime("00:05")).toBe("12:05 AM");
    expect(shared.getDailyIqamahs([], new Date("2026-11-23T00:00:00.000Z"))).toEqual({
      ongoing: [], endingSoon: [], completed: [], upcoming: [],
    });
    expect(shared.haversineDistanceKm({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 0 })).toBe(0);
    expect(shared.isTimetableFeedStale(true, Date.now())).toBe(true);
  });
});
