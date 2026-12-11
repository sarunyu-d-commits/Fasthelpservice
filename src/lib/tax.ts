/**
 * ภาษีมูลค่าเพิ่ม (VAT) สำหรับยอดรับชำระ
 *
 * - อัตราเริ่มต้น 7% ตามอัตราภาษีมูลค่าเพิ่มของประเทศไทย
 * - ราคาใน `bookings.price` ถือเป็น "ยอดรวม VAT แล้ว" (VAT-inclusive)
 *   เพื่อให้ยอดที่ลูกค้าจ่ายตรงกับ QR PromptPay โดยไม่ต้องแก้ข้อมูลเดิม
 * - ปรับอัตราได้ที่ค่าคงที่นี้ที่เดียว (ต้องตรงกับฝั่ง mobile ด้วย)
 */
export const VAT_RATE = 0.07;

export function roundTHB(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export type VatBreakdown = {
  /** ยอดรวมที่ลูกค้าจ่าย (รวม VAT) */
  gross: number;
  /** ยอดค่าบริการก่อน VAT */
  net: number;
  /** ภาษีมูลค่าเพิ่ม */
  vat: number;
  /** อัตราที่ใช้คำนวณ เช่น 0.07 */
  rate: number;
};

export function vatBreakdown(total: number, rate = VAT_RATE): VatBreakdown {
  const gross = roundTHB(Math.max(0, total || 0));
  const net = roundTHB(gross / (1 + rate));
  const vat = roundTHB(gross - net);
  return { gross, net, vat, rate };
}

export function vatRatePercent(rate = VAT_RATE) {
  return Math.round(rate * 100);
}
