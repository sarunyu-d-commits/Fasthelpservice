export const LOCATION_SHARE_HOURS = 24;

export function isValidCoordinate(
  latitude: number | null | undefined,
  longitude: number | null | undefined,
): boolean {
  return (
    typeof latitude === "number" &&
    Number.isFinite(latitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    typeof longitude === "number" &&
    Number.isFinite(longitude) &&
    longitude >= -180 &&
    longitude <= 180
  );
}

export function locationExpiresAt(now: Date = new Date()): string {
  return new Date(
    now.getTime() + LOCATION_SHARE_HOURS * 60 * 60 * 1000,
  ).toISOString();
}

export function isLocationExpired(
  expiresAt: string | null | undefined,
  now: number = Date.now(),
): boolean {
  if (!expiresAt) return false;
  const time = new Date(expiresAt).getTime();
  return Number.isNaN(time) || time <= now;
}

export function haversineDistanceKm(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
): number {
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const dLat = toRadians(toLat - fromLat);
  const dLng = toRadians(toLng - fromLng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(fromLat)) *
      Math.cos(toRadians(toLat)) *
      Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} ม.`;
  return `${km.toFixed(1)} กม.`;
}

// ถ้าไม่มีตำแหน่งส่งมาต่อให้ถือว่าข้อมูลเก่า (เช่น ปิดหน้าเว็บไปแล้ว)
export const PROVIDER_LOCATION_STALE_MS = 2 * 60 * 1000;

export function isProviderLocationStale(
  updatedAt: string | null | undefined,
  now: number = Date.now(),
): boolean {
  if (!updatedAt) return true;
  const time = new Date(updatedAt).getTime();
  return Number.isNaN(time) || now - time > PROVIDER_LOCATION_STALE_MS;
}

export function osmLink(
  lat: number,
  lng: number,
  label?: string | null,
): string {
  const base = `https://www.openstreetmap.org/?marker=${lat},${lng}`;
  return label ? `${base}&text=${encodeURIComponent(label)}` : base;
}

export function osmEmbed(lat: number, lng: number, delta = 0.006): string {
  const bbox = [lng - delta, lat - delta, lng + delta, lat + delta]
    .map((value) => value.toFixed(5))
    .join(",");
  const params = new URLSearchParams({
    bbox,
    layer: "mapnik",
    marker: `${lat},${lng}`,
  });
  return `https://www.openstreetmap.org/export/embed.html?${params.toString()}`;
}

export function googleMapsApiKey(): string {
  return process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
}

export function googleMapsLink(lat: number, lng: number): string {
  const params = new URLSearchParams({ api: "1", query: `${lat},${lng}` });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

// ฝัง Google Maps ได้โดยไม่ต้องใช้ API key / billing
export function googleMapsEmbed(lat: number, lng: number, zoom = 15): string {
  const params = new URLSearchParams({
    q: `${lat},${lng}`,
    z: String(zoom),
    output: "embed",
  });
  return `https://maps.google.com/maps?${params.toString()}`;
}

// เส้นทางขับรถจากตำแหน่งช่างไปจุดนัดหมาย (ไม่ต้องใช้ API key)
export function googleMapsDirectionsLink(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
): string {
  const params = new URLSearchParams({
    api: "1",
    origin: `${fromLat},${fromLng}`,
    destination: `${toLat},${toLng}`,
    travelmode: "driving",
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
