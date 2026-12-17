import { describe, expect, it } from "vitest";
import type { Masjid } from "@/src/types/masjid";
import { filterMasjids, getDirectoryOptions, masjidAffiliationDisplay, masjidIdentityLabel, normalizeAffiliationDisplay, sortMasjids } from "@/src/lib/masjid-directory";
import { locationFailureState } from "@/src/lib/location";

function fixture(overrides: Partial<Masjid> & Pick<Masjid, "id" | "name_en">): Masjid {
  const { id, name_en, ...rest } = overrides;
  return {
    id,
    name_en,
    name_ta: null,
    address_ta: null,
    lat: null,
    lng: null,
    affiliation: null,
    prayers: [],
    ...rest,
  };
}

const records = [
  fixture({ id: "salaam", name_en: "Masjidus Salaam", name_ta: "மஸ்ஜிதுஸ் ஸலாம்", mapsName: "Salaam Mosque", affiliation: "TNTJ", locality: "Ponvizha Nagar", address_ta: "Ponvizha Nagar, Ukkadam", lat: 11.01, lng: 76.96 }),
  fixture({ id: "huda", name_en: "Masjidul Huda", name_ta: "மஸ்ஜிதுல் ஹுதா", affiliation: "JAQH", locality: "Karumbukkadai", address_ta: "Karumbukadai, Coimbatore", lat: 11.02, lng: 76.97 }),
  fixture({ id: "gm", name_en: "GM Nagar Muslim Masjid", affiliation: "SUNNAT JAMAAT", locality: "G.M. Nagar", address_ta: "G.M. Nagar, Pulian Thoppu", lat: 10.98, lng: 76.95 }),
  fixture({ id: "unknown", name_en: "Unknown Masjid", address_ta: "Vincent Road, Coimbatore", affiliation: null }),
];

describe("Masjid directory search and classification", () => {
  it("searches English and Tamil names, alternative maps names, affiliation and locality with normalized spaces and case", () => {
    expect(filterMasjids(records, "  MASJIDUS   salaam ", "", "").map((m) => m.id)).toEqual(["salaam"]);
    expect(filterMasjids(records, "மஸ்ஜிதுல் ஹுதா", "", "").map((m) => m.id)).toEqual(["huda"]);
    expect(filterMasjids(records, "salaam mosque", "", "").map((m) => m.id)).toEqual(["salaam"]);
    expect(filterMasjids(records, "tntj", "", "").map((m) => m.id)).toEqual(["salaam"]);
    expect(filterMasjids(records, "ponvizha nagar", "", "").map((m) => m.id)).toEqual(["salaam"]);
  });

  it("combines area and affiliation filters using normalized display labels", () => {
    expect(filterMasjids(records, "", "Ponvizha Nagar", "TNTJ").map((m) => m.id)).toEqual(["salaam"]);
    expect(filterMasjids(records, "", "G.M. Nagar", "Sunnath Jamaath").map((m) => m.id)).toEqual(["gm"]);
  });

  it("sorts alphabetically, by area, and nearest first while placing missing coordinates last", () => {
    const items = records.map((masjid) => ({ masjid }));
    expect(sortMasjids(items, "alphabetical", null).map((x) => x.masjid.id)).toEqual(["gm", "huda", "salaam", "unknown"]);
    expect(sortMasjids(items, "area", null).map((x) => x.masjid.id)).toEqual(["gm", "huda", "salaam", "unknown"]);
    expect(sortMasjids(items, "distance", { latitude: 11.01, longitude: 76.96 }).map((x) => x.masjid.id)).toEqual(["salaam", "huda", "gm", "unknown"]);
    expect(sortMasjids(items, "distance", null).map((x) => x.masjid.id)).toEqual(["gm", "huda", "salaam", "unknown"]);
  });

  it("handles denied geolocation without losing a useful area/name fallback", () => {
    expect(locationFailureState(1)).toBe("permission-denied");
    const items = records.map((masjid) => ({ masjid }));
    expect(sortMasjids(items, "distance", null)[0].masjid.id).toBe("gm");
  });

  it("uses the explicit locality field and keeps an empty locality visibly unclassified", () => {
    const unknown = records[3];
    const ambiguous = fixture({ id: "ambiguous", name_en: "Ambiguous", affiliation: "Sunnat Jamat", address_ta: "Anbu Nagar, Rose Garden" });
    const unknownAffiliation = fixture({ id: "new-affiliation", name_en: "New", affiliation: "Community Group", address_ta: "G.M. Nagar" });
    expect(masjidIdentityLabel(ambiguous)).toBe("Area unclassified · Sunnath Jamaath");
    expect(normalizeAffiliationDisplay(unknown.affiliation)).toBeNull();
    expect(normalizeAffiliationDisplay(ambiguous.affiliation)).toBe("Sunnath Jamaath");
    expect(normalizeAffiliationDisplay(unknownAffiliation.affiliation)).toBe("Community Group");
    expect(masjidIdentityLabel(unknown)).toBe("Area unclassified · Affiliation unclassified");
    expect(getDirectoryOptions([unknown])).toMatchObject({ hasUnclassifiedArea: true, hasUnclassifiedAffiliation: true });
    expect(filterMasjids([unknown], "", "__unclassified__", "__unclassified__")).toEqual([unknown]);
    expect(getDirectoryOptions([unknownAffiliation])).toMatchObject({ affiliations: ["Community Group"], hasUnclassifiedAffiliation: false });
    expect(filterMasjids([unknownAffiliation], "", "", "Community Group")).toEqual([unknownAffiliation]);
    expect(normalizeAffiliationDisplay("\u0000invalid")).toBeNull();
  });

  it("searches locality labels without deriving them from the address", () => {
    const source = records[2];
    expect(normalizeAffiliationDisplay(source.affiliation)).toBe("Sunnath Jamaath");
    expect(source.affiliation).toBe("SUNNAT JAMAAT");
    expect(filterMasjids([fixture({ id: "address-only", name_en: "Address Only", address_ta: "GM Nagar, Coimbatore" })], "G.M. Nagar", "", "")).toEqual([]);
    expect(masjidIdentityLabel(records[0])).toBe("Ponvizha Nagar · TNTJ");
  });

  it("applies the confirmed Mohalla affiliation only to Arafa and Kousar", () => {
    const arafa = fixture({ id: "masjid-arafa", name_en: "Masjid Arafa", locality: "Rose Park", address_ta: "Kayidemillath Colony, Rose Garden", affiliation: null });
    const kousar = fixture({ id: "masjidul-kousar", name_en: "Masjidul Kousar", address_ta: "G.M. Nagar", affiliation: null });
    const salaam = records[0];

    expect(masjidAffiliationDisplay(arafa)).toBe("Mohalla");
    expect(masjidAffiliationDisplay(kousar)).toBe("Mohalla");
    expect(masjidAffiliationDisplay(salaam)).toBe("TNTJ");
    expect(masjidIdentityLabel(arafa)).toBe("Rose Park · Mohalla");
    expect(filterMasjids([arafa, kousar, salaam], "", "", "Mohalla").map((m) => m.id)).toEqual(["masjid-arafa", "masjidul-kousar"]);
    expect(arafa.affiliation).toBeNull();
    expect(kousar.affiliation).toBeNull();
    expect(masjidAffiliationDisplay({ ...arafa, affiliation: "Community Group" })).toBe("Community Group");
  });

  it("uses each of the eleven confirmed locality labels with LOCALITY · AFFILIATION order", () => {
    const confirmed = [
      [fixture({ id: "masjidul-quddus", name_en: "Masjidul Quddus", locality: "Anbu Nagar", affiliation: "YMJ", address_ta: "Anbu Nagar 9th Street, Rose Garden" }), "Anbu Nagar · YMJ"],
      [fixture({ id: "masjid-arafa", name_en: "Masjid Arafa", locality: "Rose Park", affiliation: null, address_ta: "Kayidemillath Colony, Rose Garden" }), "Rose Park · Mohalla"],
      [fixture({ id: "masjidul-akram", name_en: "Masjidul Akram", locality: "Ponvizha Nagar", affiliation: "NTF", address_ta: "Ponvizha Nagar Road, Anbu Nagar" }), "Ponvizha Nagar · NTF"],
      [fixture({ id: "masjid-aamina-binth-wahab", name_en: "Masjid Aamina Binth Wahab", locality: "Bilal Nagar", affiliation: "SUNNAT JAMAAT", address_ta: "Al-Ameen Colony, Bilal Nagar" }), "Bilal Nagar · Sunnath Jamaath"],
      [fixture({ id: "masjidul-muslimeen", name_en: "Masjidul Muslimeen", locality: "Vincent Road", affiliation: "JAQH", address_ta: "Vincent Road, Coimbatore" }), "Vincent Road · JAQH"],
      [fixture({ id: "masjidur-rahman", name_en: "Masjidur Rahman", locality: "Kottaipudur", affiliation: "TNTJ", address_ta: "Kottaipudur, G.M. Nagar" }), "Kottaipudur · TNTJ"],
      [fixture({ id: "al-masjid-al-tawheed", name_en: "Al-Masjid Al-Tawheed", locality: "Lorry Pettai Road", affiliation: "TNTJ", address_ta: "Lorry Pettai Road, Bilal Nagar" }), "Lorry Pettai Road · TNTJ"],
      [fixture({ id: "masjidul-ansar-jaqh", name_en: "Masjidul Ansar", locality: "Bismi Nagar", affiliation: "JAQH", address_ta: "Bismi Nagar, Saaramedu" }), "Bismi Nagar · JAQH"],
      [fixture({ id: "madrasathul-mubashshirin", name_en: "Madrasathul Mubashshirin", locality: "Kottaimedu", affiliation: "TNTJ", address_ta: "Appakkara Sandhu, Kottaimedu" }), "Kottaimedu · TNTJ"],
      [fixture({ id: "masjidul-ihsaan-jih", name_en: "Masjidul Ihsaan", locality: "Salamath Nagar", affiliation: "Jamaat-e-Islami Hind", address_ta: "Salamath Nagar, Karumbukkadai" }), "Salamath Nagar · Jamaat-e-Islami Hind"],
      [fixture({ id: "jamaathul-muthakeen-masjid", name_en: "Jamaathul Muthakeen", locality: "Fathima Nagar", affiliation: "SUNNAT JAMAAT", address_ta: "Fathima Nagar, Karumbukadai" }), "Fathima Nagar · Sunnath Jamaath"],
    ] as const;

    for (const [masjid, expected] of confirmed) expect(masjidIdentityLabel(masjid)).toBe(expected);
    expect(filterMasjids(confirmed.map(([masjid]) => masjid), "", "Rose Park", "Mohalla").map((m) => m.id)).toEqual(["masjid-arafa"]);
  });
});
