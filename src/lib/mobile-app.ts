/**
 * ข้อมูลแอปมือถือที่เผยแพร่ให้ผู้ใช้ดาวน์โหลด
 *
 * ไฟล์ APK ถูกสร้างและอัปโหลดโดยอัตโนมัติจาก GitHub Actions
 * (.github/workflows/build-apk.yml) ไปที่ release ล่าสุดเสมอ
 * จึงใช้ลิงก์ /releases/latest/download/... ได้ตลอดโดยไม่ต้องแก้โค้ด
 */
const REPO = "sarunyu-d-commits/Fasthelpservice";
const RELEASES_URL = `https://github.com/${REPO}/releases`;
const DEFAULT_APK_URL = `${RELEASES_URL}/latest/download/fasthelp.apk`;

export const MOBILE_APP = {
  name: "FastHelp",
  version: "1.0.0",
  androidRequirement: "Android 7.0 ขึ้นไป",
  apkUrl: process.env.NEXT_PUBLIC_APK_URL?.trim() || DEFAULT_APK_URL,
  releasesUrl: RELEASES_URL,
  repoUrl: `https://github.com/${REPO}`,
} as const;
