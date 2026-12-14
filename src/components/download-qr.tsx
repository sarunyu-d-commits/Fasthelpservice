"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function DownloadQR({ value }: { value: string }) {
  const [dataUrl, setDataUrl] = useState("");

  useEffect(() => {
    let cancelled = false;

    QRCode.toDataURL(value, {
      width: 260,
      margin: 1,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setDataUrl("");
      });

    return () => {
      cancelled = true;
    };
  }, [value]);

  return (
    <div className="grid size-[188px] place-items-center rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
      {dataUrl ? (
        <Image
          src={dataUrl}
          alt="QR Code ดาวน์โหลดแอป FastHelp"
          width={172}
          height={172}
          unoptimized
          className="size-[172px]"
        />
      ) : (
        <span className="text-xs text-slate-400">กำลังสร้าง QR…</span>
      )}
    </div>
  );
}
