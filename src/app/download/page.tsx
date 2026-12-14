import type { Metadata } from "next";
import Link from "next/link";
import { DownloadQR } from "@/components/download-qr";
import {
  ArrowRightIcon,
  CheckIcon,
  ShieldIcon,
  SparklesIcon,
} from "@/components/icons";
import { MOBILE_APP } from "@/lib/mobile-app";

export const metadata: Metadata = {
  title: "โหลดแอป",
  description:
    "ดาวน์โหลดแอป FastHelp สำหรับ Android (ไฟล์ APK) หรือติดตั้งเป็นเว็บแอป (PWA) บน iPhone, iPad และคอมพิวเตอร์ จองช่าง ติดตามงาน และแชทกับช่างได้จากมือถือ",
  alternates: { canonical: "/download" },
  openGraph: {
    title: "โหลดแอป FastHelp",
    description:
      "ดาวน์โหลดแอป FastHelp สำหรับ Android (APK) หรือติดตั้งเป็นเว็บแอปบน iPhone และคอมพิวเตอร์",
    url: "/download",
  },
};

const ANDROID_STEPS = [
  "กดปุ่ม “ดาวน์โหลด APK สำหรับ Android” ไฟล์จะถูกบันทึกไว้ในโฟลเดอร์ Downloads",
  "เปิดไฟล์ fasthelp.apk จากการแจ้งเตือน หรือจากแอป Files / ดาวน์โหลด",
  "ถ้าเครื่องถาม ให้เปิด “อนุญาตติดตั้งแอปจากแหล่งนี้” (Install unknown apps) ให้ Chrome หรือ Files",
  "กด “ติดตั้ง” แล้วเปิดแอป FastHelp เพื่อเข้าสู่ระบบและเริ่มจองช่างได้ทันที",
];

const IPHONE_STEPS = [
  "เปิดเว็บไซต์ FastHelp ด้วย Safari (ยังไม่มีแอปบน App Store)",
  "กดปุ่มแชร์ (สี่เหลี่ยมมีลูกศรขึ้น) ที่แถบด้านล่าง",
  "เลือก “เพิ่มไปที่หน้าจอโฮม” (Add to Home Screen)",
  "ตั้งชื่อว่า FastHelp แล้วกด “เพิ่ม” จะได้ไอคอนแอปบนหน้าจอเหมือนแอปทั่วไป",
];

const DESKTOP_STEPS = [
  "เปิดเว็บไซต์ FastHelp ด้วย Chrome หรือ Edge",
  "กดไอคอนติดตั้ง (รูปจอมีลูกศรลง) ที่ปลายแถบที่อยู่",
  "กด “ติดตั้ง” เพื่อเปิดแอปในหน้าต่างแยก",
  "แอปจะอัปเดตอัตโนมัติทุกครั้งที่เว็บมีเวอร์ชันใหม่",
];

const FAQ = [
  {
    question: "ทำไมต้องติดตั้งจากไฟล์ APK ไม่ได้โหลดจาก Play Store?",
    answer:
      "แอป FastHelp เวอร์ชันนี้เผยแพร่สำหรับทดสอบและใช้งานจริงนอกสโตร์ จึงต้องดาวน์โหลดไฟล์ APK โดยตรงจาก GitHub Releases ทางการของโปรเจกต์เท่านั้น",
  },
  {
    question: "ระหว่างติดตั้งขึ้นเตือนว่า “ไฟล์อาจเป็นอันตราย” ต้องทำอย่างไร?",
    answer:
      "เป็นคำเตือนมาตรฐานของ Android สำหรับแอปที่ไม่ได้มาจาก Play Store ให้กด “ติดตั้งอยู่ดี” (Install anyway) ไฟล์มาจาก release ทางการของ FastHelp ทุกครั้ง",
  },
  {
    question: "ต้องอัปเดตแอปเองไหม?",
    answer:
      "ควรอัปเดตเมื่อมีเวอร์ชันใหม่ โดยกลับมาที่หน้านี้แล้วดาวน์โหลด APK ทับเวอร์ชันเดิม ข้อมูลบัญชีและการจองจะยังอยู่ครบ",
  },
];

function StepList({ steps }: { steps: string[] }) {
  return (
    <ol className="mt-4 space-y-3">
      {steps.map((step, index) => (
        <li key={step} className="flex gap-3 text-sm leading-6 text-slate-600">
          <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-blue-50 text-xs font-bold text-blue-700 ring-1 ring-blue-100">
            {index + 1}
          </span>
          <span>{step}</span>
        </li>
      ))}
    </ol>
  );
}

export default function DownloadPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="relative overflow-hidden rounded-[2rem] border border-blue-500/20 bg-gradient-to-br from-blue-700 via-blue-600 to-sky-500 p-7 text-white shadow-xl shadow-blue-900/20 sm:p-10">
          <div className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-10 size-56 rounded-full bg-sky-300/20 blur-2xl" />

          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
            <SparklesIcon className="size-3.5" />
            เวอร์ชัน {MOBILE_APP.version}
          </span>

          <h1 className="mt-4 font-display text-3xl font-extrabold leading-tight sm:text-4xl">
            โหลดแอป FastHelp
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-blue-50 sm:text-base">
            จองช่าง ติดตามสถานะงาน แชทกับช่าง และรับการแจ้งเตือนได้จากมือถือ
            พร้อมบริการกว่า 20 ประเภท ราคาชัดเจนรวม VAT
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href={MOBILE_APP.apkUrl}
              className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-blue-700 shadow-lg shadow-blue-950/20 transition hover:bg-blue-50"
            >
              <DownloadIcon />
              ดาวน์โหลด APK สำหรับ Android
            </a>
            <Link
              href={MOBILE_APP.releasesUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-white/30 px-4 py-3 text-sm font-semibold text-white/90 transition hover:bg-white/10"
            >
              ดูเวอร์ชันทั้งหมด
              <ArrowRightIcon className="size-4" />
            </Link>
          </div>

          <ul className="mt-6 grid gap-2 text-sm text-blue-50 sm:grid-cols-2">
            {[
              "ใช้ได้กับ " + MOBILE_APP.androidRequirement,
              "ติดตั้งฟรี ไม่ต้องผ่าน Play Store",
              "ไฟล์จาก release ทางการของโปรเจกต์",
              "อัปเดตทับได้โดยข้อมูลยังอยู่ครบ",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <CheckIcon className="mt-0.5 size-4 shrink-0 text-sky-200" />
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col items-center justify-center gap-4 rounded-[2rem] border border-slate-200/70 bg-white p-6 text-center shadow-card">
          <DownloadQR value={MOBILE_APP.apkUrl} />
          <div>
            <p className="font-display text-base font-bold text-ink">
              สแกนเพื่อโหลดบนมือถือ
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              เปิดกล้อง Android แล้วสแกน QR นี้
              จะเปิดหน้าดาวน์โหลดไฟล์ APK ทันที
            </p>
          </div>
          <dl className="grid w-full grid-cols-2 gap-2 text-left text-xs">
            <div className="rounded-xl bg-slate-50 px-3 py-2">
              <dt className="text-slate-500">เวอร์ชัน</dt>
              <dd className="mt-0.5 font-semibold text-ink">
                {MOBILE_APP.version}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2">
              <dt className="text-slate-500">ระบบ</dt>
              <dd className="mt-0.5 font-semibold text-ink">
                {MOBILE_APP.androidRequirement}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="mt-8 grid gap-4 lg:grid-cols-3">
        <article className="rounded-3xl border border-slate-200/70 bg-white p-6 shadow-card">
          <div className="flex items-center gap-2">
            <span className="grid size-10 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
              <AndroidIcon />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-ink">Android</h2>
              <p className="text-xs text-slate-500">ติดตั้งจากไฟล์ APK</p>
            </div>
          </div>
          <StepList steps={ANDROID_STEPS} />
        </article>

        <article className="rounded-3xl border border-slate-200/70 bg-white p-6 shadow-card">
          <div className="flex items-center gap-2">
            <span className="grid size-10 place-items-center rounded-2xl bg-slate-100 text-slate-700 ring-1 ring-slate-200">
              <AppleIcon />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                iPhone / iPad
              </h2>
              <p className="text-xs text-slate-500">ติดตั้งเป็นเว็บแอป (PWA)</p>
            </div>
          </div>
          <StepList steps={IPHONE_STEPS} />
        </article>

        <article className="rounded-3xl border border-slate-200/70 bg-white p-6 shadow-card">
          <div className="flex items-center gap-2">
            <span className="grid size-10 place-items-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
              <DesktopIcon />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                คอมพิวเตอร์
              </h2>
              <p className="text-xs text-slate-500">ติดตั้งเป็นแอปบนเดสก์ท็อป</p>
            </div>
          </div>
          <StepList steps={DESKTOP_STEPS} />
        </article>
      </section>

      <section className="mt-8 grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
        <div className="rounded-3xl border border-slate-200/70 bg-white p-6 shadow-card">
          <div className="flex items-center gap-2">
            <ShieldIcon className="size-5 text-blue-600" />
            <h2 className="font-display text-base font-bold text-ink">
              ความปลอดภัยในการติดตั้ง
            </h2>
          </div>
          <div className="mt-4 space-y-4">
            {FAQ.map((item) => (
              <div key={item.question}>
                <h3 className="text-sm font-semibold text-slate-800">
                  {item.question}
                </h3>
                <p className="mt-1 text-sm leading-6 text-slate-500">
                  {item.answer}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-blue-100 bg-blue-50/70 p-6">
          <h2 className="font-display text-base font-bold text-ink">
            เปิดในเบราว์เซอร์อื่นไม่ได้ติดตั้ง?
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            หากเปิดลิงก์จากแอป LINE หรือ Facebook ให้กด “เปิดในเบราว์เซอร์”
            แล้วใช้ Chrome (Android) หรือ Safari (iOS) เพื่อดาวน์โหลดหรือติดตั้งแอป
          </p>
          <Link
            href="/services"
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800"
          >
            ไปหน้าบริการทั้งหมด
            <ArrowRightIcon className="size-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}

function DownloadIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-4"
      aria-hidden
    >
      <path d="M12 3v12" />
      <path d="m7 11 5 5 5-5" />
      <path d="M5 21h14" />
    </svg>
  );
}

function AndroidIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5"
      aria-hidden
    >
      <path d="M6 10a6 6 0 0 1 12 0v6a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" />
      <path d="M8 5 6.5 3M16 5l1.5-2" />
      <path d="M9.5 14h.01M14.5 14h.01" />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className="size-5"
      aria-hidden
    >
      <path d="M16.4 12.7c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.9-.9-3.1-.8-1.6 0-3.1.9-3.9 2.4-1.7 2.9-.4 7.2 1.2 9.6.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.2-.8s1.9.8 3.1.8c1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8-.1 0-2.9-1.1-2.9-4z" />
      <path d="M14.1 5.5c.7-.8 1.1-1.9 1-3-1 .1-2.1.7-2.8 1.5-.6.7-1.1 1.8-1 2.9 1.1.1 2.1-.6 2.8-1.4z" />
    </svg>
  );
}

function DesktopIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5"
      aria-hidden
    >
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </svg>
  );
}
