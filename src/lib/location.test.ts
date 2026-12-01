import { describe, expect, it } from "vitest";
import {
  formatDistance,
  googleMapsDirectionsLink,
  googleMapsEmbed,
  googleMapsLink,
  haversineDistanceKm,
  isProviderLocationStale,
  isValidCoordinate,
  osmEmbed,
  osmLink,
} from "./location";

describe("location helpers", () => {
  it("ตรวจสอบพิกัดที่ถูกต้อง", () => {
    expect(isValidCoordinate(13.7563, 100.5018)).toBe(true);
    expect(isValidCoordinate(91, 0)).toBe(false);
    expect(isValidCoordinate(0, 181)).toBe(false);
    expect(isValidCoordinate(null, 100)).toBe(false);
  });

  it("คำนวณระยะทางด้วย haversine", () => {
    const distance = haversineDistanceKm(13.7563, 100.5018, 13.746, 100.511);
    expect(distance).toBeGreaterThan(1);
    expect(distance).toBeLessThan(3);
  });

  it("จัดรูปแบบระยะทาง", () => {
    expect(formatDistance(0.25)).toBe("250 ม.");
    expect(formatDistance(4.27)).toBe("4.3 กม.");
  });

  it("สร้างลิงก์และ embed ของ OpenStreetMap", () => {
    expect(osmLink(13.7563, 100.5018, "บ้าน")).toContain("marker=13.7563,100.5018");
    expect(osmEmbed(13.7563, 100.5018)).toContain("export/embed.html");
  });

  it("สร้างลิงก์ Google Maps จากพิกัด", () => {
    expect(googleMapsLink(13.7563, 100.5018)).toBe(
      "https://www.google.com/maps/search/?api=1&query=13.7563%2C100.5018",
    );
  });

  it("สร้าง embed Google Maps โดยไม่ต้องใช้ API key", () => {
    expect(googleMapsEmbed(13.7563, 100.5018)).toBe(
      "https://maps.google.com/maps?q=13.7563%2C100.5018&z=15&output=embed",
    );
  });

  it("สร้างลิงก์เส้นทางจากตำแหน่งช่างไปจุดนัดหมาย", () => {
    const link = googleMapsDirectionsLink(13.7, 100.5, 13.8, 100.6);
    expect(link).toContain("https://www.google.com/maps/dir/");
    expect(link).toContain("origin=13.7%2C100.5");
    expect(link).toContain("destination=13.8%2C100.6");
  });

  it("ตรวจจับตำแหน่งช่างที่อัปเดตค้าง", () => {
    const now = new Date("2026-01-01T12:00:00.000Z").getTime();
    expect(isProviderLocationStale("2026-01-01T11:59:30.000Z", now)).toBe(false);
    expect(isProviderLocationStale("2026-01-01T11:57:00.000Z", now)).toBe(true);
    expect(isProviderLocationStale(null, now)).toBe(true);
  });
});
