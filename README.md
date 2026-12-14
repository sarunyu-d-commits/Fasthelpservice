# FastHelp

แอปเรียกช่างและบริการถึงบ้าน — ล้างแอร์ ทำความสะอาด เปลี่ยนแบตเตอรี่ ซ่อมไฟฟ้า และอื่น ๆ

สร้างด้วย Next.js 16 (App Router) + Tailwind CSS + Supabase และพร้อมต่อยอดเป็นแอป iOS/Android ผ่าน Capacitor

## ฟีเจอร์

- สมัคร/เข้าสู่ระบบด้วยอีเมล (Supabase Auth) แยกบทบาทลูกค้า/ผู้ให้บริการ
- แค็ตตาล็อกบริการ + หมวดหมู่ + หน้ารายละเอียด
- จองคิว เลือกวันเวลา ที่อยู่ และรายละเอียดงาน
- แดชบอร์ดช่าง: รับงาน อัปเดตสถานะ ดูข้อมูลลูกค้า
- แชทระหว่างลูกค้าและช่าง (Supabase Realtime)
- ชำระเงินด้วย PromptPay QR (เดโม: ยืนยันการชำระด้วยตนเอง)
- รีวิวและให้คะแนนผู้ให้บริการ
- PWA (ติดตั้งบนมือถือได้) + APK Android ให้ดาวน์โหลดที่หน้า `/download` + โครง Capacitor สำหรับ App Store / Play Store

## เริ่มต้นใช้งาน

```bash
npm install
cp .env.example .env.local
```

แก้ไข `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=xxxx
NEXT_PUBLIC_PROMPTPAY_ID=0812345678
NEXT_PUBLIC_PROMPTPAY_NAME=FastHelp
# คีย์เข้ารหัสข้อมูล (ไม่บังคับใน dev แต่ควรตั้งใน production)
DATA_ENCRYPTION_KEY=
```

จากนั้นรัน `npm run dev` เปิด http://localhost:3000

เว็บและแอป Expo (`mobile/`) ใช้โปรเจกต์ Supabase **ชุดเดียวกัน** — ใส่ URL และ anon key
ค่าเดียวกันทั้ง `NEXT_PUBLIC_*` (เว็บ) และ `EXPO_PUBLIC_*` (แอป) ข้อมูลบริการ การจอง
โปรไฟล์ช่าง และแชทจึงถูกแชร์ระหว่างสองแพลตฟอร์มทันที

## ตั้งค่า Supabase

1. สร้างโปรเจกต์ที่ https://supabase.com
2. เปิด **SQL Editor** แล้วรันไฟล์ [`supabase/schema.sql`](supabase/schema.sql) ทั้งไฟล์
   - สร้างตาราง, RLS policies, triggers, realtime และข้อมูลบริการเริ่มต้น
   - หากเคยรันไปแล้ว ให้รันซ้ำเพื่ออัปเดต policy/trigger ล่าสุด
   - โปรเจกต์เดิมที่ต้องการให้สถานะงานอัปเดตทันที ให้รัน
     [`supabase/ENABLE_BOOKINGS_REALTIME.sql`](supabase/ENABLE_BOOKINGS_REALTIME.sql) เพิ่ม
     (ไม่รันก็ยังใช้งานได้ เพราะหน้าเว็บ/แอปมี polling สำรองทุกไม่กี่วินาที)
   - เปิดระบบยืนยันตัวตนช่าง (อัปโหลดบัตรประชาชน + อนุมัติโดยแอดมิน) ให้รัน
     [`supabase/ADD_PROVIDER_VERIFICATION.sql`](supabase/ADD_PROVIDER_VERIFICATION.sql)
     หนึ่งครั้ง (หรือรัน `schema.sql` ใหม่ทั้งไฟล์)
3. ไปที่ **Project Settings → API** คัดลอก `Project URL` และ `anon public key` ใส่ `.env.local`
4. **Authentication → Providers → Email** — โปรเจกต์นี้ปิด "Confirm email"
   (`mailer_autoconfirm = true`) เพื่อให้สมัครแล้วเข้าใช้งานได้ทันทีโดยไม่ต้องรออีเมล
   เหมาะกับสภาพแวดล้อมสาธิต/สอบโครงงานที่โควต้าส่งเมลจำกัด (Brevo 30 ฉบับ/ชั่วโมง)
   - โค้ดรองรับทั้งสองโหมดแล้ว: ถ้าเปิด Confirm email หน้า `/register` จะขึ้นข้อความ
     "สมัครสำเร็จ! กรุณาตรวจสอบอีเมลเพื่อยืนยันบัญชี" แทนการพาเข้าใช้งานทันที
   - ถ้าต้องการเปิดเพื่อความปลอดภัยจริง ให้ทำข้อ 5 ให้เสร็จก่อน แล้วค่อยสลับเป็นเปิด
     (Authentication → Providers → Email → Confirm email) จากนั้นทดสอบสมัครใหม่หนึ่งครั้ง
5. ถ้าเปิดใช้ลิงก์ยืนยันอีเมล/รีเซ็ตรหัสผ่าน ให้ตั้งเทมเพลตอีเมลตาม
   [`supabase/EMAIL_TEMPLATES.md`](supabase/EMAIL_TEMPLATES.md) เพื่อให้ลิงก์
   ใช้งานได้แม้เปิดจากอุปกรณ์อื่น (ไม่ใช่เบราว์เซอร์เดิมที่ขอลิงก์)

### บทบาทผู้ใช้

- เลือก "ลูกค้า" หรือ "ผู้ให้บริการ" ตอนสมัคร
- ผู้ให้บริการควรไปที่ **โปรไฟล์ช่าง** เพื่อเลือกบริการที่รับและพื้นที่ให้บริการ

## การเข้ารหัสข้อมูล

ข้อความแชท ข้อมูลบัตรประชาชน และไฟล์เอกสารยืนยันตัวตนถูกเข้ารหัสด้วย
AES-256-GCM ก่อนบันทึก (ฝั่งเซิร์ฟเวอร์) ตั้งค่า `DATA_ENCRYPTION_KEY` ใน `.env.local`
และ Vercel ก่อนใช้งานจริง — ดูวิธีสร้าง/หมุนคีย์และข้อจำกัดได้ที่
[`docs/ENCRYPTION.md`](docs/ENCRYPTION.md)

## ชำระเงิน (เดโม)

- แสดง PromptPay QR จาก `NEXT_PUBLIC_PROMPTPAY_ID` และยอดเงินของการจอง
- ลูกค้ากด "ฉันชำระเงินแล้ว" เพื่อเปลี่ยนสถานะเป็นชำระแล้ว
- ยังไม่เชื่อมต่อเกตเวย์จริง หากต้องการต่อ Omise/Opn Payments หรือ Stripe
  ให้เพิ่ม API route และ webhook แล้วอัปเดต `payment_status` ในตาราง `bookings`

## ตรวจสอบโค้ด

```bash
npm run lint
npm run typecheck
npm run build
```

## Mobile app (Capacitor)

แอปนี้เป็น SSR จึงใช้ Capacitor เป็น wrapper โหลดเว็บที่ deploy แล้ว:

```bash
# ตั้ง URL ของเว็บที่ deploy (ต้องเป็น https)
$env:NEXT_PUBLIC_APP_URL="https://your-domain.com"

npm run cap:add:android   # ครั้งแรกครั้งเดียว
npm run cap:add:ios       # ครั้งแรกครั้งเดียว (ต้องใช้ macOS + Xcode)
npm run cap:sync
npm run cap:open:android  # เปิดใน Android Studio
npm run cap:open:ios      # เปิดใน Xcode
```

หรือติดตั้งเป็น PWA จากเบราว์เซอร์ (Add to Home Screen) ได้ทันที

## แอปมือถือ (Expo)

มีแอปเนทีฟใน `mobile/` ที่เชื่อม Supabase ชุดเดียวกับเว็บ:

```bash
cd mobile
npm install
cp .env.example .env
# ใส่ค่าเดียวกับ .env.local ของเว็บ แต่เปลี่ยน prefix เป็น EXPO_PUBLIC_
npm start
```

รัน `npm run lint` ใน `mobile/` เพื่อตรวจสอบโค้ดแอป

### ดาวน์โหลดแอป (APK)

หน้าเว็บ [`/download`](src/app/download/page.tsx) ให้ผู้ใช้ดาวน์โหลด APK และมีวิธีติดตั้ง
สำหรับ Android / iPhone / คอมพิวเตอร์ ลิงก์ดาวน์โหลดแบบถาวรคือ:

```
https://github.com/sarunyu-d-commits/Fasthelpservice/releases/latest/download/fasthelp.apk
```

ไฟล์ APK ถูก build และอัปโหลดเข้า GitHub Releases อัตโนมัติโดย
[`.github/workflows/build-apk.yml`](.github/workflows/build-apk.yml) ทุกครั้งที่แก้โค้ดใน
`mobile/` (หรือกด Run workflow เอง) — release จะถูกอัปเดตทับชื่อ `fasthelp.apk` เสมอ
จึงใช้ลิงก์เดิมได้ตลอด หากต้องการใช้ไฟล์จากที่อื่นให้ตั้ง `NEXT_PUBLIC_APK_URL` ตอน build เว็บ

หมายเหตุ: APK นี้เซ็นด้วย debug keystore ของโปรเจกต์ เหมาะกับการติดตั้งทดสอบ/แจกจ่ายตรง
ถ้าจะขึ้น Google Play ต้องสร้าง release keystore และเปลี่ยนเป็น `bundleRelease` (`.aab`)

## โครงสร้างหลัก

```
src/app/                 หน้าเว็บและ server actions
src/components/          UI components
src/lib/data.ts          การดึงข้อมูลจาก Supabase
src/lib/supabase/        client/server/proxy helpers
supabase/schema.sql      schema + RLS + seed data
mobile/                  แอป Expo (ใช้ Supabase โปรเจกต์เดียวกับเว็บ)
public/                  manifest, service worker, icons
capacitor.config.ts      config สำหรับ iOS/Android
```
