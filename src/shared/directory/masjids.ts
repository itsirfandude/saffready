import type { Masjid } from "../domain/masjid";
import { haversineDistanceKm, type UserLocation } from "./travel";

export type DirectorySort = "next" | "distance" | "alphabetical" | "area";

const confirmedAffiliationByMasjidId: Record<string, string> = {
  "masjid-arafa": "Mohalla",
  "masjidul-kousar": "Mohalla",
};

const affiliationAliases: Record<string, string> = {
  "sunnat jamaat": "Sunnath Jamaath",
  "sunnat jamat": "Sunnath Jamaath",
  "sunnath jamaat": "Sunnath Jamaath",
  "sunnath jamaath": "Sunnath Jamaath",
  "sunnath jamath": "Sunnath Jamaath",
  "tmmk trust": "TMMK Trust",
  "jamaat e islami hind": "Jamaat-e-Islami Hind",
  "jamaat-e-islami hind": "Jamaat-e-Islami Hind",
  "ahle hadees": "Ahle Hadees",
  tntj: "TNTJ",
  jaqh: "JAQH",
  ymj: "YMJ",
  ntf: "NTF",
};

function key(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
}

export function normalizeSearchText(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase().replace(/\s+/g, " ").trim();
}

export function normalizeAffiliationDisplay(value: string | null | undefined): string | null {
  const clean = value?.replace(/\s+/g, " ").trim();
  if (!clean || clean.length > 100 || /[\u0000-\u001f\u007f]/.test(clean)) return null;
  // The source data owns the affiliation vocabulary. Known aliases improve
  // presentation; new non-empty labels remain visible and filterable as-is.
  return affiliationAliases[key(clean)] ?? clean;
}

export function masjidLocalityDisplay(masjid: Masjid): string | null {
  const locality = masjid.locality?.replace(/\s+/g, " ").trim();
  return locality || null;
}

export function masjidAffiliationDisplay(masjid: Masjid): string | null {
  if (masjid.affiliation?.trim()) return normalizeAffiliationDisplay(masjid.affiliation);
  return confirmedAffiliationByMasjidId[masjid.id] ?? null;
}

export function masjidIdentityLabel(masjid: Masjid, language: "en" | "ta" = "en"): string {
  const locality = masjidLocalityDisplay(masjid);
  const affiliation = masjidAffiliationDisplay(masjid);
  const unknownArea = language === "ta" ? "பகுதி வகைப்படுத்தப்படவில்லை" : "Area unclassified";
  const unknownAffiliation = language === "ta" ? "இணைப்பு வகைப்படுத்தப்படவில்லை" : "Affiliation unclassified";
  return `${locality ?? unknownArea} · ${affiliation ?? unknownAffiliation}`;
}

export function masjidSearchText(masjid: Masjid): string {
  return normalizeSearchText([
    masjid.name_en,
    masjid.name_ta ?? "",
    masjid.mapsName ?? "",
    masjid.affiliation ?? "",
    masjidAffiliationDisplay(masjid) ?? "",
    masjid.address_ta ?? "",
    masjidLocalityDisplay(masjid) ?? "",
    masjid.locality ?? "",
  ].join(" "));
}

export function getDirectoryOptions(masjids: Masjid[]) {
  const areas = new Set<string>();
  const affiliations = new Set<string>();
  let hasUnclassifiedArea = false;
  let hasUnclassifiedAffiliation = false;
  for (const masjid of masjids) {
    const area = masjidLocalityDisplay(masjid);
    const affiliation = masjidAffiliationDisplay(masjid);
    if (area) areas.add(area); else hasUnclassifiedArea = true;
    if (affiliation) affiliations.add(affiliation); else hasUnclassifiedAffiliation = true;
  }
  return {
    areas: [...areas].sort((a, b) => a.localeCompare(b)),
    affiliations: [...affiliations].sort((a, b) => a.localeCompare(b)),
    hasUnclassifiedArea,
    hasUnclassifiedAffiliation,
  };
}

export function filterMasjids(masjids: Masjid[], query: string, area: string, affiliation: string): Masjid[] {
  const normalizedQuery = normalizeSearchText(query);
  return masjids.filter((masjid) => {
    if (normalizedQuery && !masjidSearchText(masjid).includes(normalizedQuery)) return false;
    if (area) {
      const label = masjidLocalityDisplay(masjid);
      if (area === "__unclassified__" ? Boolean(label) : label !== area) return false;
    }
    if (affiliation) {
      const label = masjidAffiliationDisplay(masjid);
      if (affiliation === "__unclassified__" ? Boolean(label) : label !== affiliation) return false;
    }
    return true;
  });
}

function validCoordinates(masjid: Masjid): boolean {
  return typeof masjid.lat === "number" && Number.isFinite(masjid.lat) && masjid.lat >= -90 && masjid.lat <= 90
    && typeof masjid.lng === "number" && Number.isFinite(masjid.lng) && masjid.lng >= -180 && masjid.lng <= 180;
}

export function sortMasjids<T extends { masjid: Masjid }>(items: T[], mode: DirectorySort, location: UserLocation | null): T[] {
  const copy = [...items];
  if (mode === "next") return copy;
  if (mode === "alphabetical") return copy.sort((a, b) => a.masjid.name_en.localeCompare(b.masjid.name_en));
  if (mode === "area" || !location) {
    return copy.sort((a, b) => (masjidLocalityDisplay(a.masjid) ?? "\uffff").localeCompare(masjidLocalityDisplay(b.masjid) ?? "\uffff") || a.masjid.name_en.localeCompare(b.masjid.name_en));
  }
  return copy.sort((a, b) => {
    if (validCoordinates(a.masjid) !== validCoordinates(b.masjid)) return validCoordinates(a.masjid) ? -1 : 1;
    if (!validCoordinates(a.masjid) || !validCoordinates(b.masjid)) return a.masjid.name_en.localeCompare(b.masjid.name_en);
    return haversineDistanceKm(location, { latitude: a.masjid.lat!, longitude: a.masjid.lng! }) - haversineDistanceKm(location, { latitude: b.masjid.lat!, longitude: b.masjid.lng! }) || a.masjid.name_en.localeCompare(b.masjid.name_en);
  });
}
