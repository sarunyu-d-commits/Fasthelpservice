import { formatTHB, formatTHB2 } from "@/lib/format";
import { vatBreakdown, vatRatePercent } from "@/lib/tax";

export function PriceBreakdown({
  total,
  className = "",
  tone = "light",
}: {
  total: number;
  className?: string;
  tone?: "light" | "emerald";
}) {
  const { net, vat } = vatBreakdown(total);
  const labelClass = tone === "emerald" ? "text-emerald-700" : "text-slate-500";
  const valueClass = tone === "emerald" ? "text-emerald-800" : "text-slate-700";

  return (
    <dl className={`space-y-1.5 text-sm ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <dt className={labelClass}>ค่าบริการ (ก่อน VAT)</dt>
        <dd className={valueClass}>{formatTHB2(net)}</dd>
      </div>
      <div className="flex items-center justify-between gap-3">
        <dt className={labelClass}>ภาษีมูลค่าเพิ่ม {vatRatePercent()}%</dt>
        <dd className={valueClass}>{formatTHB2(vat)}</dd>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-slate-200/70 pt-1.5">
        <dt className="font-semibold text-slate-900">ยอดชำระรวม (รวม VAT)</dt>
        <dd className="font-display font-bold text-slate-900">
          {formatTHB(total)}
        </dd>
      </div>
    </dl>
  );
}
