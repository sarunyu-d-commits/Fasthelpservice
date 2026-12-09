import type { Metadata } from "next";
import { NotFoundPanel } from "@/components/not-found-panel";

export const metadata: Metadata = {
  title: "ไม่พบบริการ",
  robots: { index: false, follow: false },
};

// หน้าเป้าหมายของ rewrite ใน proxy.ts (สถานะ 404) เมื่อ slug บริการไม่มีจริง
export default function ServiceNotFoundPage() {
  return (
    <NotFoundPanel
      emoji="🔍"
      title="ไม่พบบริการนี้"
      description="บริการนี้อาจถูกลบ เปลี่ยนชื่อ หรือไม่มีอยู่ในระบบแล้ว"
    />
  );
}
