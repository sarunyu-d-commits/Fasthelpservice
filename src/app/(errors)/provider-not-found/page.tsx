import type { Metadata } from "next";
import { NotFoundPanel } from "@/components/not-found-panel";

export const metadata: Metadata = {
  title: "ไม่พบช่าง",
  robots: { index: false, follow: false },
};

// หน้าเป้าหมายของ rewrite ใน proxy.ts (สถานะ 404) เมื่อไม่มีโปรไฟล์ช่างนี้จริง
export default function ProviderNotFoundPage() {
  return (
    <NotFoundPanel
      emoji="🧑‍🔧"
      title="ไม่พบผู้ให้บริการรายนี้"
      description="โปรไฟล์ช่างนี้อาจถูกลบ ปิดใช้งาน หรือไม่มีอยู่ในระบบแล้ว"
    />
  );
}
