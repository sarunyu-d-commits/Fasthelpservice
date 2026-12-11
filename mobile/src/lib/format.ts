export function formatTHB(amount: number) {
  return new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
    maximumFractionDigits: 0,
  }).format(amount);
}

/** แสดงเงินแบบมีทศนิยม 2 ตำแหน่ง สำหรับยอดภาษี/ยอดก่อน VAT */
export function formatTHB2(amount: number) {
  return new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

const dateFormatter = new Intl.DateTimeFormat("th-TH", {
  dateStyle: "medium",
  timeZone: "Asia/Bangkok",
});

const dateTimeFormatter = new Intl.DateTimeFormat("th-TH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Bangkok",
});

const timeFormatter = new Intl.DateTimeFormat("th-TH", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Bangkok",
});

export function formatDate(value: string | Date) {
  return dateFormatter.format(new Date(value));
}

export function formatDateTime(value: string | Date) {
  return dateTimeFormatter.format(new Date(value));
}

export function formatTime(value: string | Date) {
  return timeFormatter.format(new Date(value));
}

/**
 * ชื่อที่ใช้แสดงในรายการจอง — ถ้าโปรไฟล์ยังไม่ได้ตั้งชื่อให้ใช้เบอร์โทรแทน
 * เพื่อไม่ให้ฝั่งตรงข้ามเห็นเป็นช่องว่างหรือ "-"
 */
export function personName(
  person: { full_name?: string | null; phone?: string | null } | null | undefined,
  fallback = "ไม่ระบุชื่อ",
) {
  return person?.full_name?.trim() || person?.phone?.trim() || fallback;
}
