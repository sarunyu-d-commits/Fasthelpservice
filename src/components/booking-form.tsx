"use client";

import { useActionState, useMemo, useState } from "react";
import {
  createBooking,
  type BookingFormState,
} from "@/app/actions/bookings";
import { formatTHB } from "@/lib/format";
import { vatRatePercent } from "@/lib/tax";
import type { Service } from "@/lib/types";
import { Alert, SubmitButton, inputClass, labelClass } from "./form";
import { PlusIcon } from "./icons";

const initialState: BookingFormState = {};

function toLocalInput(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function BookingForm({
  service,
  defaultAddress = "",
}: {
  service: Service;
  defaultAddress?: string;
}) {
  const [state, action] = useActionState(createBooking, initialState);
  const [min] = useState(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() + 60);
    return toLocalInput(now);
  });
  const [scheduledAt, setScheduledAt] = useState(() => {
    const suggested = new Date();
    suggested.setDate(suggested.getDate() + 1);
    suggested.setHours(9, 0, 0, 0);
    return toLocalInput(suggested);
  });
  const [quantity, setQuantity] = useState(1);
  const [location, setLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  function handleUseLocation() {
    if (!navigator.geolocation) {
      setLocationError("เบราว์เซอร์นี้ไม่รองรับการอ่านตำแหน่ง");
      return;
    }
    setLocationLoading(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocation({
          latitude: coords.latitude,
          longitude: coords.longitude,
        });
        setLocationLoading(false);
      },
      () => {
        setLocationError("ไม่อนุญาตเข้าถึงตำแหน่ง หรืออ่านตำแหน่งไม่สำเร็จ");
        setLocationLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  const total = useMemo(
    () => service.base_price * quantity,
    [service.base_price, quantity],
  );

  const scheduledAtIso = useMemo(() => {
    if (!scheduledAt) return "";
    const date = new Date(scheduledAt);
    return Number.isNaN(date.getTime()) ? "" : date.toISOString();
  }, [scheduledAt]);

  return (
    <form action={action} className="space-y-4">
      {state?.error ? <Alert>{state.error}</Alert> : null}

      <input type="hidden" name="service_id" value={service.id} />
      <input type="hidden" name="quantity" value={quantity} />
      <input type="hidden" name="scheduled_at_iso" value={scheduledAtIso} />
      <input
        type="hidden"
        name="latitude"
        value={location?.latitude ?? ""}
      />
      <input
        type="hidden"
        name="longitude"
        value={location?.longitude ?? ""}
      />
      <input
        type="hidden"
        name="location_label"
        value={location ? "ตำแหน่งที่ลูกค้าบันทึกตอนจอง" : ""}
      />

      <div>
        <label htmlFor="scheduled_at" className={labelClass}>
          วันและเวลานัดหมาย
        </label>
        <input
          id="scheduled_at"
          name="scheduled_at"
          type="datetime-local"
          required
          min={min || undefined}
          value={scheduledAt}
          onChange={(event) => setScheduledAt(event.target.value)}
          suppressHydrationWarning
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="address" className={labelClass}>
          ที่อยู่สำหรับให้บริการ
        </label>
        <textarea
          id="address"
          name="address"
          required
          rows={3}
          defaultValue={defaultAddress}
          placeholder="บ้านเลขที่ / อาคาร / ห้อง / จุดสังเกต"
          className={inputClass}
        />
      </div>

      <div>
        <span className={labelClass}>จำนวน ({service.unit})</span>
        <div className="inline-flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-2 py-1.5">
          <button
            type="button"
            onClick={() => setQuantity((value) => Math.max(1, value - 1))}
            disabled={quantity <= 1}
            aria-label="ลดจำนวน"
            className="grid size-8 place-items-center rounded-xl text-lg font-semibold text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            −
          </button>
          <span className="min-w-8 text-center font-display text-lg font-bold text-ink">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => setQuantity((value) => Math.min(20, value + 1))}
            disabled={quantity >= 20}
            aria-label="เพิ่มจำนวน"
            className="grid size-8 place-items-center rounded-xl text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <PlusIcon className="size-4" />
          </button>
        </div>
        <p className="mt-1.5 text-[11px] text-slate-400">
          เลือกได้สูงสุด 20 {service.unit} ต่อการจอง
        </p>
      </div>

      <div>
        <p className={labelClass}>พิกัดจุดนัดหมาย (ไม่บังคับ)</p>
        <button
          type="button"
          onClick={handleUseLocation}
          disabled={locationLoading}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
        >
          <span aria-hidden>📍</span>
          {locationLoading
            ? "กำลังอ่านตำแหน่ง..."
            : location
              ? "อัปเดตตำแหน่งปัจจุบัน"
              : "ใช้ตำแหน่งปัจจุบัน"}
        </button>
        {location ? (
          <p className="mt-1.5 text-xs text-emerald-700">
            บันทึกพิกัด {location.latitude.toFixed(5)},{" "}
            {location.longitude.toFixed(5)} แล้ว ช่างจะเห็นแผนที่ในหน้างาน
          </p>
        ) : null}
        {locationError ? (
          <p className="mt-1.5 text-xs text-rose-600">{locationError}</p>
        ) : null}
      </div>

      <div>
        <label htmlFor="notes" className={labelClass}>
          รายละเอียดเพิ่มเติม (ไม่บังคับ)
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={2}
          placeholder="เช่น ชั้นที่อยู่, รุ่นแอร์, เวลาที่สะดวก"
          className={inputClass}
        />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>ค่าบริการ {service.name}</span>
          <span>
            {formatTHB(service.base_price)} / {service.unit}
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between text-sm text-slate-600">
          <span>จำนวน</span>
          <span>
            {quantity} {service.unit} × {formatTHB(service.base_price)}
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-dashed border-slate-300 pt-2">
          <span className="font-semibold text-slate-900">ยอดรวม (ประมาณ)</span>
          <span className="text-lg font-bold text-blue-700">
            {formatTHB(total)}
          </span>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          * ราคาจริงอาจปรับตามหน้างาน โดยช่างจะยืนยันก่อนเริ่มให้บริการ
          ยอดนี้รวม VAT {vatRatePercent()}% แล้ว
        </p>
      </div>

      <SubmitButton pendingText="กำลังสร้างการจอง...">
        ยืนยันการจอง
      </SubmitButton>
    </form>
  );
}
