type DestinationRecord = {
  name_en: string;
  lat: number | null;
  lng: number | null;
  mapsUrl?: string | null;
};

export type MapsDestination = { href: string; kind: "place" | "coordinates" };

function isGoogleMapsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    const host = url.hostname.toLowerCase();
    if (host === "maps.app.goo.gl") return true;
    return ["google.com", "www.google.com", "maps.google.com"].includes(host) && url.pathname.startsWith("/maps");
  } catch {
    return false;
  }
}

/** Prefer the supplied Maps place/pin link; use exact stored coordinates when no trusted link exists. */
export function mapsDestination(record: DestinationRecord): MapsDestination | null {
  if (record.mapsUrl && isGoogleMapsUrl(record.mapsUrl)) return { href: record.mapsUrl, kind: "place" };
  if (record.lat !== null && record.lng !== null && Number.isFinite(record.lat) && Number.isFinite(record.lng)
    && Math.abs(record.lat) <= 90 && Math.abs(record.lng) <= 180) {
    return { href: `https://www.google.com/maps/dir/?api=1&destination=${record.lat},${record.lng}`, kind: "coordinates" };
  }
  return null;
}
