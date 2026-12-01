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

export type LatLngTuple = [number, number];

export type DrivingRoute = {
  distanceKm: number;
  durationMin: number;
  // [latitude, longitude] สำหรับ Leaflet
  coordinates: LatLngTuple[];
  source: "osrm" | "fallback";
};

// ประมาณการเส้นทางขับรถด้วย OSRM (บริการสาธารณะ ใช้ฟรี ไม่ต้องมี API key)
// ถ้าเครือข่ายล่มหรือตอบช้า จะ fallback เป็นเส้นตรง + ความเร็วเฉลี่ยในเมือง
export async function fetchDrivingRoute(
  from: { latitude: number; longitude: number },
  to: { latitude: number; longitude: number },
  signal?: AbortSignal,
): Promise<DrivingRoute> {
  const fallback = (): DrivingRoute => {
    const straightKm = haversineDistanceKm(
      from.latitude,
      from.longitude,
      to.latitude,
      to.longitude,
    );
    // ระยะขับจริงมักยาวกว่าเส้นตรงราว 30%
    const distanceKm = straightKm * 1.3;
    return {
      distanceKm,
      durationMin: Math.max(1, Math.round((distanceKm / 24) * 60)),
      coordinates: [
        [from.latitude, from.longitude],
        [to.latitude, to.longitude],
      ],
      source: "fallback",
    };
  };

  const url =
    `https://router.project-osrm.org/route/v1/driving/` +
    `${from.longitude},${from.latitude};${to.longitude},${to.latitude}` +
    `?overview=full&geometries=geojson`;

  // กันเคส OSRM ค้างแล้วป้าย "กำลังคำนวณเส้นทาง" ติดอยู่ forever
  const requestController = new AbortController();
  const timeout = setTimeout(() => requestController.abort(), 8_000);
  const relayAbort = () => requestController.abort();
  if (signal?.aborted) requestController.abort();
  else signal?.addEventListener("abort", relayAbort, { once: true });

  try {
    const response = await fetch(url, {
      signal: requestController.signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return fallback();

    const data = (await response.json()) as {
      routes?: {
        distance?: number;
        duration?: number;
        geometry?: { coordinates?: [number, number][] };
      }[];
    };
    const route = data.routes?.[0];
    const coordinates = route?.geometry?.coordinates;
    if (!route || !coordinates?.length) return fallback();

    return {
      distanceKm: (route.distance ?? 0) / 1000,
      // เผื่อเวลาเล็กน้อยจากสภาพจราจร
      durationMin: Math.max(
        1,
        Math.round(((route.duration ?? 0) / 60) * 1.15),
      ),
      coordinates: coordinates.map(([lng, lat]) => [lat, lng]),
      source: "osrm",
    };
  } catch {
    return fallback();
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", relayAbort);
  }
}
