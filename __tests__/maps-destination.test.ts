import { describe, expect, it } from "vitest";
import { mapsDestination } from "@/src/lib/maps-destination";

const olderMasjid = {
  name_en: "Masjidus Salaam",
  lat: 10.9805512,
  lng: 76.9691124,
  mapsUrl: "https://maps.app.goo.gl/zy4ecehZQHkNagYN8",
};

const recentMasjidulIhsaan = {
  name_en: "Masjidul Ihsaan",
  lat: 10.97741962,
  lng: 76.96398209,
  mapsUrl: "https://maps.app.goo.gl/EDoA7sKkWUS9k9KXA",
};

const recentMuthakeen = {
  name_en: "Jamaathul Muthakeen Masjid",
  lat: 10.98024765,
  lng: 76.96560622,
  mapsUrl: "https://maps.app.goo.gl/yZkpWtvQVYBNgcyq9",
};

describe("Google Maps destination selection", () => {
  it("preserves the older Masjid's supplied place link even when its coordinates also exist", () => {
    expect(mapsDestination(olderMasjid)).toEqual({ href: olderMasjid.mapsUrl, kind: "place" });
  });

  it("uses the original place links for recent records whose stored coordinates differ from the pinned place", () => {
    expect(recentMasjidulIhsaan).toMatchObject({ lat: 10.97741962, lng: 76.96398209 });
    expect(recentMuthakeen).toMatchObject({ lat: 10.98024765, lng: 76.96560622 });
    expect(mapsDestination(recentMasjidulIhsaan)).toEqual({ href: recentMasjidulIhsaan.mapsUrl, kind: "place" });
    expect(mapsDestination(recentMuthakeen)).toEqual({ href: recentMuthakeen.mapsUrl, kind: "place" });
  });

  it("uses the exact unrounded coordinate pair when there is no trusted Maps URL", () => {
    expect(mapsDestination({ ...recentMasjidulIhsaan, mapsUrl: null })).toEqual({
      href: "https://www.google.com/maps/dir/?api=1&destination=10.97741962,76.96398209",
      kind: "coordinates",
    });
    expect(mapsDestination({ ...olderMasjid, mapsUrl: "https://maps.example.test/place" })).toEqual({
      href: "https://www.google.com/maps/dir/?api=1&destination=10.9805512,76.9691124",
      kind: "coordinates",
    });
  });

  it("does not fabricate a place or search destination when neither coordinates nor a trusted Maps URL exists", () => {
    expect(mapsDestination({ name_en: "Location unknown", lat: null, lng: null, mapsUrl: null })).toBeNull();
  });
});
