// ไอคอนบริการแบบภาพวาด (SVG) ใช้ร่วมกันทั้งเว็บและมือถือ
// แต่ละไอคอนเป็นภาพประกอบของบริการจริง แทนอีโมจิเดิมในฐานข้อมูล
// ค่าในฐานข้อมูลยังเก็บเป็นอีโมจิเพื่อความเข้ากันได้กับข้อมูลเดิม

export const SERVICE_ICON_SVG: Record<string, string> = {
  "aircon-cleaning": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <ellipse cx="24" cy="42" rx="15" ry="2.6" fill="#0f172a" opacity=".08"/>
  <rect x="4" y="12" width="40" height="15" rx="4.5" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.4"/>
  <rect x="7" y="22.5" width="34" height="2.4" rx="1.2" fill="#bfdbfe"/>
  <circle cx="40" cy="17.5" r="1.3" fill="#22c55e"/>
  <path d="M10 27.5c1.8 3 4.2 3 6 0M20 27.5c1.8 3 4.2 3 6 0M30 27.5c1.8 3 4.2 3 6 0" fill="none" stroke="#60a5fa" stroke-width="1.5" stroke-linecap="round" opacity=".85"/>
  <g stroke="#38bdf8" stroke-width="1.5" stroke-linecap="round">
    <path d="M24 3.5v7M21 5.2l6 3.6M27 5.2l-6 3.6"/>
  </g>
  <path d="M12 33c2 2 4 2 6 0s4-2 6 0 4 2 6 0 4-2 6 0" fill="none" stroke="#93c5fd" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M16.5 38c1.4 1.4 2.9 1.4 4.3 0s2.9-1.4 4.3 0 2.9 1.4 4.3 0" fill="none" stroke="#bfdbfe" stroke-width="1.6" stroke-linecap="round"/>
</svg>`,
  "house-cleaning": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <ellipse cx="24" cy="43" rx="13" ry="2.4" fill="#0f172a" opacity=".08"/>
  <rect x="16" y="15" width="15" height="26" rx="4.5" fill="#3b82f6"/>
  <rect x="16" y="15" width="15" height="8" rx="4" fill="#2563eb"/>
  <rect x="19" y="8" width="9" height="8" rx="2.4" fill="#1d4ed8"/>
  <path d="M23.5 8V5h5.5" fill="none" stroke="#334155" stroke-width="1.8" stroke-linecap="round"/>
  <rect x="19.5" y="23" width="8" height="9" rx="2" fill="#dbeafe"/>
  <path d="M23.5 25v5M21 27.5h5" stroke="#2563eb" stroke-width="1.4" stroke-linecap="round"/>
  <path d="M35 10l1.3 3.2 3.2 1.3-3.2 1.3L35 19l-1.3-3.2L30.5 14.5l3.2-1.3z" fill="#fbbf24"/>
  <circle cx="35.5" cy="24" r="1.7" fill="#bae6fd"/>
  <circle cx="40" cy="20" r="1" fill="#dbeafe"/>
  <circle cx="12" cy="31" r="2" fill="#bfdbfe"/>
  <circle cx="8" cy="25" r="1.2" fill="#dbeafe"/>
</svg>`,
  "car-battery": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <ellipse cx="24" cy="41" rx="16" ry="2.4" fill="#0f172a" opacity=".1"/>
  <rect x="6" y="16" width="36" height="23" rx="4" fill="#334155"/>
  <rect x="6" y="16" width="36" height="5.5" rx="2.6" fill="#475569"/>
  <rect x="10" y="10.5" width="8" height="6.5" rx="1.4" fill="#f59e0b"/>
  <rect x="30" y="10.5" width="8" height="6.5" rx="1.4" fill="#ef4444"/>
  <path d="M25 20l-6 10h4.6l-2.6 7.5L30 26h-4.8z" fill="#fde047" stroke="#facc15" stroke-width=".8"/>
  <rect x="10" y="28" width="7" height="3" rx="1.5" fill="#64748b"/>
  <rect x="31" y="28" width="7" height="3" rx="1.5" fill="#64748b"/>
  <path d="M12 20h4M34 20h4" stroke="#94a3b8" stroke-width="1.4" stroke-linecap="round"/>
</svg>`,
  "electrical-repair": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <rect x="11" y="8" width="26" height="21" rx="5" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.4"/>
  <circle cx="18.5" cy="18" r="2.3" fill="#475569"/>
  <circle cx="29.5" cy="18" r="2.3" fill="#475569"/>
  <path d="M18.5 22v4.5M29.5 22v4.5" stroke="#475569" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M24 29l-5.5 8.5h5l-2.5 6.5L30 34h-5.2z" fill="#f59e0b"/>
  <path d="M7 4l2.2 3M41 4l-2.2 3" stroke="#fbbf24" stroke-width="1.7" stroke-linecap="round"/>
  <path d="M6 18H3M45 18h-3" stroke="#fbbf24" stroke-width="1.7" stroke-linecap="round"/>
</svg>`,
  plumbing: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <path d="M8 10h11a7 7 0 017 7v9h-6.5v-8a2 2 0 00-2-2H8z" fill="#94a3b8"/>
  <path d="M8 16h9" stroke="#e2e8f0" stroke-width="2.4"/>
  <path d="M26 23l11 11" stroke="#f59e0b" stroke-width="6" stroke-linecap="round"/>
  <circle cx="38" cy="35" r="5" fill="#f59e0b"/>
  <circle cx="38" cy="35" r="2.1" fill="#fff7ed"/>
  <path d="M34 8c3.2 4.2 3.2 6.6 0 8.8-3.2-2.2-3.2-4.6 0-8.8z" fill="#38bdf8"/>
  <circle cx="12" cy="32" r="1.6" fill="#bae6fd"/>
  <circle cx="8" cy="27" r="1" fill="#dbeafe"/>
</svg>`,
  gardening: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <path d="M25 9c8.5 0 14 5.8 14 13.5-8.7 1.3-14-3.6-14-13.5z" fill="#22c55e"/>
  <path d="M25 22c3.2-5 6.4-8 11-10" fill="none" stroke="#15803d" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M25 22v17" stroke="#15803d" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M9 12l21 27" stroke="#a16207" stroke-width="3" stroke-linecap="round"/>
  <path d="M27 36h12M28.5 36v6M33.5 36v6M38.5 36v6" stroke="#64748b" stroke-width="2" stroke-linecap="round"/>
  <path d="M12 30c3 0 5 1.6 5 4-3 0-5-1.6-5-4z" fill="#4ade80"/>
</svg>`,
  moving: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <ellipse cx="24" cy="43" rx="17" ry="2.4" fill="#0f172a" opacity=".1"/>
  <rect x="6" y="25" width="18" height="14" rx="2" fill="#d97706"/>
  <rect x="20" y="14" width="21" height="16" rx="2" fill="#f59e0b"/>
  <path d="M20 21h21M6 32h18" stroke="#fef3c7" stroke-width="2"/>
  <path d="M31 14v16" stroke="#fbbf24" stroke-width="1.4"/>
  <circle cx="17" cy="41" r="3.2" fill="#334155"/>
  <circle cx="36" cy="41" r="3.2" fill="#334155"/>
  <path d="M40 30v11" stroke="#64748b" stroke-width="2.6" stroke-linecap="round"/>
</svg>`,
  "car-wash": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <ellipse cx="24" cy="39" rx="18" ry="2.6" fill="#0f172a" opacity=".1"/>
  <path d="M5 31v-6l4.5-8A4 4 0 0113 15h19a4 4 0 013.6 2.2L40 25v6z" fill="#3b82f6"/>
  <path d="M13 25l3.4-6.5a1.5 1.5 0 011.3-.8h12.6a1.5 1.5 0 011.3.8L35 25z" fill="#dbeafe"/>
  <path d="M5 26h35" stroke="#1d4ed8" stroke-width="1.4"/>
  <circle cx="14" cy="32" r="4.2" fill="#0f172a"/>
  <circle cx="14" cy="32" r="1.7" fill="#94a3b8"/>
  <circle cx="34" cy="32" r="4.2" fill="#0f172a"/>
  <circle cx="34" cy="32" r="1.7" fill="#94a3b8"/>
  <circle cx="33" cy="11" r="3.2" fill="#e0f2fe" stroke="#7dd3fc" stroke-width="1.2"/>
  <circle cx="39" cy="16" r="2" fill="#e0f2fe" stroke="#7dd3fc" stroke-width="1"/>
  <path d="M41 25c0 2-1.5 3.6-1.5 3.6S38 27 38 25a1.5 1.5 0 013 0z" fill="#38bdf8"/>
</svg>`,
  "pet-care": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <ellipse cx="24" cy="43" rx="12" ry="2.2" fill="#0f172a" opacity=".08"/>
  <g fill="#f59e0b">
    <ellipse cx="24" cy="30" rx="8.5" ry="7.5"/>
    <ellipse cx="12.5" cy="21" rx="4.2" ry="5.2" transform="rotate(-18 12.5 21)"/>
    <ellipse cx="19.5" cy="13.5" rx="4.2" ry="5.4"/>
    <ellipse cx="28.5" cy="13.5" rx="4.2" ry="5.4"/>
    <ellipse cx="35.5" cy="21" rx="4.2" ry="5.2" transform="rotate(18 35.5 21)"/>
  </g>
  <path d="M38 30c2.2 0 4 1.8 4 4 0 3-4 6-4 6s-4-3-4-6c0-2.2 1.8-4 4-4z" fill="#ef4444"/>
</svg>`,
  "it-support": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <rect x="7" y="10" width="34" height="23" rx="3.5" fill="#334155"/>
  <rect x="10" y="13" width="28" height="17" rx="2" fill="#0ea5e9"/>
  <path d="M18 18l-3.5 3.5L18 25M30 18l3.5 3.5L30 25M25.5 17l-3 9" fill="none" stroke="#e0f2fe" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M4 35h40l-3.5 4.5h-33z" fill="#94a3b8"/>
  <rect x="19.5" y="36.5" width="9" height="1.4" rx=".7" fill="#64748b"/>
</svg>`,
  "pest-control": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <circle cx="24" cy="24" r="17" fill="#fef3c7"/>
  <circle cx="24" cy="24" r="17" fill="none" stroke="#f59e0b" stroke-width="2"/>
  <ellipse cx="24" cy="27" rx="6.5" ry="8" fill="#b45309"/>
  <circle cx="24" cy="16.5" r="3.6" fill="#78350f"/>
  <path d="M24 19v16M18.5 22c-2.5 1-4 3-4 5M29.5 22c2.5 1 4 3 4 5" stroke="#92400e" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M21.5 13l-2.5-3.5M26.5 13l2.5-3.5" stroke="#78350f" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M12 36L36 12" stroke="#dc2626" stroke-width="3" stroke-linecap="round"/>
</svg>`,
  painting: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <rect x="9" y="10" width="24" height="10" rx="3" fill="#0ea5e9"/>
  <rect x="11.5" y="12" width="19" height="5.5" rx="2" fill="#bae6fd"/>
  <path d="M11 20v4.5a4 4 0 004 4h5" fill="none" stroke="#475569" stroke-width="3" stroke-linecap="round"/>
  <rect x="18" y="28" width="4" height="12" rx="2" fill="#64748b"/>
  <path d="M36 26c3 4 3 6.4 0 8.5-3-2.1-3-4.5 0-8.5z" fill="#38bdf8"/>
  <rect x="28" y="35" width="16" height="7" rx="2" fill="#cbd5e1"/>
  <rect x="30" y="36.5" width="12" height="2.4" rx="1.2" fill="#38bdf8"/>
  <circle cx="39" cy="20" r="1.4" fill="#7dd3fc"/>
</svg>`,
  "furniture-assembly": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <ellipse cx="24" cy="43" rx="16" ry="2.2" fill="#0f172a" opacity=".08"/>
  <rect x="8" y="23" width="32" height="13" rx="4" fill="#14b8a6"/>
  <rect x="11" y="18" width="26" height="9" rx="3.5" fill="#2dd4bf"/>
  <rect x="5" y="24" width="5.5" height="13" rx="2.2" fill="#0f766e"/>
  <rect x="37.5" y="24" width="5.5" height="13" rx="2.2" fill="#0f766e"/>
  <rect x="9" y="35" width="4" height="5" rx="1.2" fill="#334155"/>
  <rect x="35" y="35" width="4" height="5" rx="1.2" fill="#334155"/>
  <path d="M33 8l7 7M31 10.5l4.5 4.5" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/>
  <circle cx="32" cy="9" r="3" fill="none" stroke="#f59e0b" stroke-width="2"/>
</svg>`,
  "cctv-installation": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <rect x="4" y="15" width="27" height="13" rx="5.5" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.4"/>
  <path d="M31 20l7 3v7" fill="none" stroke="#64748b" stroke-width="3" stroke-linecap="round"/>
  <circle cx="14" cy="21.5" r="4.4" fill="#0f172a"/>
  <circle cx="14" cy="21.5" r="2.1" fill="#38bdf8"/>
  <circle cx="12.8" cy="20.2" r=".8" fill="#e0f2fe"/>
  <circle cx="37" cy="10" r="2" fill="#22c55e"/>
  <path d="M34 13c3.5 1.2 5.5 4 5.5 7.5M38.5 9c5 1.8 8 6 8 11" fill="none" stroke="#22c55e" stroke-width="1.7" stroke-linecap="round"/>
  <path d="M8 32h18" stroke="#cbd5e1" stroke-width="1.4"/>
</svg>`,
  "roof-repair": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <path d="M4 23L24 8l20 15v3.5H4z" fill="#dc2626"/>
  <path d="M24 8l20 15v3.5H24z" fill="#b91c1c"/>
  <rect x="10" y="26" width="28" height="15" rx="1.5" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.2"/>
  <rect x="21" y="32" width="7" height="9" rx="1" fill="#94a3b8"/>
  <path d="M26 26l-2 4.5 3 1.8-2 4.7" fill="none" stroke="#f59e0b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M10 36l-1.8 4.5M15 36l-1.8 4.5M32 36l-1.8 4.5M37 36l-1.8 4.5" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round"/>
</svg>`,
  "solar-cleaning": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <circle cx="38" cy="10" r="6" fill="#fbbf24"/>
  <path d="M38 1.5v2.4M38 16.1v2.4M29.5 10h2.4M44.1 10h2.4M32 4l1.7 1.7M42.3 14.3L44 16M44 4l-1.7 1.7M33.7 14.3L32 16" stroke="#f59e0b" stroke-width="1.5" stroke-linecap="round"/>
  <polygon points="5,18 35,18 32,34 2,34" fill="#1d4ed8"/>
  <path d="M13.5 18L11.5 34M21 18l-1.3 16M28.5 18l.7 16M4 23.5h30M3 29h30" fill="none" stroke="#bfdbfe" stroke-width="1.1"/>
  <path d="M14 37l-2 7M25 37l2 7" stroke="#64748b" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M9 15l1-2.5 2.5-1L10 10.5 9 8l-1 2.5-2.5 1L8 12.5z" fill="#e0f2fe"/>
  <circle cx="30" cy="13" r="1.2" fill="#bae6fd"/>
</svg>`,
  "sofa-cleaning": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <ellipse cx="24" cy="41" rx="16" ry="2.4" fill="#0f172a" opacity=".08"/>
  <rect x="12" y="14" width="24" height="11" rx="4" fill="#60a5fa"/>
  <rect x="9" y="21" width="30" height="13" rx="4.5" fill="#3b82f6"/>
  <rect x="6" y="25" width="7" height="15" rx="3" fill="#2563eb"/>
  <rect x="35" y="25" width="7" height="15" rx="3" fill="#2563eb"/>
  <path d="M15 38v3M33 38v3" stroke="#334155" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M37 8l1.4 3.3 3.3 1.4-3.3 1.4L37 17.4l-1.4-3.3-3.3-1.4 3.3-1.4z" fill="#fbbf24"/>
  <circle cx="8" cy="14" r="2.1" fill="#bfdbfe"/>
  <circle cx="12" cy="9" r="1.2" fill="#dbeafe"/>
</svg>`,
  "water-tank-cleaning": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <ellipse cx="24" cy="44" rx="13" ry="2" fill="#0f172a" opacity=".08"/>
  <rect x="13" y="9" width="22" height="28" rx="7" fill="#dbeafe" stroke="#60a5fa" stroke-width="1.6"/>
  <path d="M13 18h22M13 27h22" stroke="#93c5fd" stroke-width="1.4"/>
  <rect x="18" y="4" width="12" height="5" rx="2" fill="#3b82f6"/>
  <path d="M35 26h5" stroke="#3b82f6" stroke-width="3" stroke-linecap="round"/>
  <path d="M20 21c2.4 0 4 1.6 4 4-2.4 0-4-1.6-4-4z" fill="#38bdf8"/>
  <circle cx="27" cy="31" r="1.5" fill="#7dd3fc"/>
  <path d="M8 38c2 1.6 4 1.6 6 0s4-1.6 6 0 4 1.6 6 0 4-1.6 6 0" fill="none" stroke="#bfdbfe" stroke-width="1.8" stroke-linecap="round"/>
</svg>`,
  "curtain-installation": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <rect x="5" y="8" width="38" height="3.6" rx="1.8" fill="#64748b"/>
  <circle cx="8" cy="9.8" r="2.4" fill="#94a3b8"/>
  <circle cx="40" cy="9.8" r="2.4" fill="#94a3b8"/>
  <path d="M9 12.5c0 10-1.6 14.5-1.6 24.5h8.6c0-10 1.4-14.5 1.4-24.5z" fill="#3b82f6"/>
  <path d="M30.6 12.5c0 10 1.4 14.5 1.4 24.5h8.6c0-10-1.6-14.5-1.6-24.5z" fill="#60a5fa"/>
  <path d="M13 16c0 8 .3 13 .3 17M35 16c0 8-.3 13-.3 17" fill="none" stroke="#1d4ed8" stroke-width="1.2" opacity=".45"/>
  <path d="M8 41h32" stroke="#cbd5e1" stroke-width="1.6" stroke-linecap="round"/>
</svg>`,
  "wallpaper-installation": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <rect x="5" y="9" width="24" height="30" rx="2.5" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.4"/>
  <path d="M9 15h16M9 21h16M9 27h16M9 33h16" stroke="#bfdbfe" stroke-width="2.2" stroke-linecap="round"/>
  <rect x="30" y="14" width="10" height="25" rx="3.2" fill="#fbbf24"/>
  <ellipse cx="35" cy="14.5" rx="5" ry="2.2" fill="#fde68a"/>
  <rect x="30" y="27" width="10" height="3.6" rx="1.8" fill="#f59e0b"/>
  <circle cx="43" cy="11" r="1.6" fill="#7dd3fc"/>
  <circle cx="41" cy="18" r="1" fill="#bae6fd"/>
</svg>`,
  "aluminum-glass": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <rect x="6" y="6" width="36" height="36" rx="3" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.6"/>
  <rect x="11" y="11" width="14" height="26" rx="1.6" fill="#bae6fd"/>
  <rect x="29" y="11" width="8" height="26" rx="1.6" fill="#7dd3fc"/>
  <path d="M14.5 30l5.5-14M18.5 32l5.5-14" stroke="#f0f9ff" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M25 6v36M6 22h36" stroke="#cbd5e1" stroke-width="2"/>
  <path d="M9 9l2.6 2.6" stroke="#f8fafc" stroke-width="1.4" stroke-linecap="round"/>
</svg>`,
  "mosquito-screen": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <rect x="4" y="8" width="28" height="30" rx="2.5" fill="#e0f2fe" stroke="#94a3b8" stroke-width="1.6"/>
  <path d="M4 15h28M4 22h28M4 29h28M11 8v30M18 8v30M25 8v30" stroke="#93c5fd" stroke-width="1.1"/>
  <ellipse cx="37" cy="15" rx="3.2" ry="4.4" fill="#334155"/>
  <path d="M37 19.5v7M34 23l-3.4 2.4M40 23l3.4 2.4M34.6 11.5l-3.4-3M39.4 11.5l3.4-3" stroke="#334155" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M37 26.5l-2 3.5M37 26.5l2 3.5" stroke="#64748b" stroke-width="1.4" stroke-linecap="round"/>
</svg>`,
  "welding-fence": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <ellipse cx="22" cy="43" rx="14" ry="2" fill="#0f172a" opacity=".07"/>
  <path d="M5 19h26v4H5zM5 31h26v4H5z" fill="#94a3b8"/>
  <path d="M10 12v28M18 12v28M26 12v28" stroke="#64748b" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M29 34l7-7" stroke="#f59e0b" stroke-width="4" stroke-linecap="round"/>
  <circle cx="37" cy="26" r="2.6" fill="#fbbf24"/>
  <path d="M40 20l2.6-3M41.5 27h3.5M37 32.5l2 2.6M43 33l2 1.6" stroke="#fbbf24" stroke-width="1.6" stroke-linecap="round"/>
  <circle cx="31" cy="36" r="1.2" fill="#fde68a"/>
</svg>`,
  "tree-cutting": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <ellipse cx="21" cy="43" rx="13" ry="2.2" fill="#0f172a" opacity=".08"/>
  <path d="M19 43V24" stroke="#a16207" stroke-width="4" stroke-linecap="round"/>
  <circle cx="19" cy="16" r="9.5" fill="#22c55e"/>
  <circle cx="11.5" cy="21" r="5.6" fill="#4ade80"/>
  <circle cx="26.5" cy="21" r="5" fill="#16a34a"/>
  <path d="M33 27l9.5 9.5-2.6 2.6L30.4 29.6z" fill="#94a3b8"/>
  <path d="M33 27l1.6-3.2 2.6 2.6-3 1.6z" fill="#64748b"/>
  <path d="M36 31.5l1.6 1.6M38.4 33.9l1.6 1.6" stroke="#e2e8f0" stroke-width="1.2"/>
</svg>`,
  "appliance-repair": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <rect x="7" y="7" width="25" height="34" rx="4" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.5"/>
  <rect x="11" y="12" width="17" height="10" rx="2" fill="#bae6fd"/>
  <circle cx="15.5" cy="30" r="4.6" fill="none" stroke="#94a3b8" stroke-width="2.2"/>
  <path d="M15.5 25.4v4.6" stroke="#94a3b8" stroke-width="1.6"/>
  <path d="M9 36h4M9 40h4" stroke="#cbd5e1" stroke-width="1.6" stroke-linecap="round"/>
  <circle cx="38" cy="33" r="5" fill="none" stroke="#f59e0b" stroke-width="2.6"/>
  <circle cx="38" cy="33" r="1.8" fill="#f59e0b"/>
  <path d="M38 24.5v3M38 38.5v3M29.5 33h3M43.5 33h3M32 27l2 2M42 37l2 2M42 27l-2 2M32 37l-2 2" stroke="#f59e0b" stroke-width="1.8" stroke-linecap="round"/>
</svg>`,
  "pool-cleaning": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <ellipse cx="24" cy="26" rx="19" ry="13" fill="#7dd3fc"/>
  <ellipse cx="24" cy="24" rx="16" ry="10.5" fill="#0ea5e9" opacity=".5"/>
  <path d="M9 24c2.6 1.8 5.2 1.8 7.8 0s5.2-1.8 7.8 0 5.2 1.8 7.8 0 5.2-1.8 7.8 0" fill="none" stroke="#e0f2fe" stroke-width="2"/>
  <path d="M9 32c2.6 1.8 5.2 1.8 7.8 0s5.2-1.8 7.8 0 5.2 1.8 7.8 0 5.2-1.8 7.8 0" fill="none" stroke="#bae6fd" stroke-width="1.8"/>
  <path d="M30 5l10 10" stroke="#94a3b8" stroke-width="3" stroke-linecap="round"/>
  <rect x="22" y="9" width="10" height="7" rx="2" transform="rotate(45 27 12.5)" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.3"/>
  <circle cx="37" cy="38" r="1.4" fill="#e0f2fe"/>
</svg>`,
  default: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <path d="M31 9a9 9 0 00-11.7 11.7L8 32a4.5 4.5 0 006.4 6.4l11.3-11.3A9 9 0 0037.4 15l-5.6 5.6-5-1.4-1.4-5z" fill="#94a3b8"/>
  <circle cx="11.5" cy="35.5" r="2" fill="#e2e8f0"/>
</svg>`,
};

export const CATEGORY_ICON_SLUG: Record<string, string> = {
  "แอร์และเครื่องใช้ไฟฟ้า": "aircon-cleaning",
  "ทำความสะอาด": "house-cleaning",
  ช่างซ่อม: "plumbing",
  "สวนและภายนอก": "solar-cleaning",
  ขนย้าย: "moving",
  ยานพาหนะ: "car-wash",
  "บริการอื่นๆ": "pet-care",
  "ทาสีและตกแต่ง": "painting",
  "ติดตั้งและประกอบ": "furniture-assembly",
  ความปลอดภัย: "cctv-installation",
};

export function serviceIconSvg(slug?: string | null) {
  return (slug && SERVICE_ICON_SVG[slug]) || SERVICE_ICON_SVG.default;
}
