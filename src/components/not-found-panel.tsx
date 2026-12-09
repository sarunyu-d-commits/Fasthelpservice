import Link from "next/link";

/**
 * กล่องข้อความกลางหน้าสำหรับกรณี "ไม่พบข้อมูล" ที่ต้องการข้อความเฉพาะทาง
 * (ไม่พบบริการ / ไม่พบช่าง) ใช้ร่วมกับหน้าใน route group (errors)
 */
export function NotFoundPanel({
  emoji,
  title,
  description,
}: {
  emoji: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center">
      <div className="grid size-24 place-items-center rounded-[2rem] bg-slate-50 text-4xl ring-1 ring-slate-100">
        {emoji}
      </div>
      <h1 className="mt-6 font-display text-2xl font-extrabold tracking-tight text-ink">
        {title}
      </h1>
      <p className="mt-1.5 text-sm text-slate-500">{description}</p>
      <div className="mt-7 flex flex-col gap-2 sm:flex-row">
        <Link
          href="/services"
          className="rounded-full bg-gradient-to-r from-blue-600 to-sky-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:from-blue-700 hover:to-sky-700"
        >
          ดูบริการทั้งหมด
        </Link>
        <Link
          href="/"
          className="rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          กลับหน้าแรก
        </Link>
      </div>
    </div>
  );
}
