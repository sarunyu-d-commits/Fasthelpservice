# ตั้งค่าเทมเพลตอีเมลสำหรับลิงก์ยืนยัน / รีเซ็ตรหัสผ่าน

ค่าเริ่มต้นของ Supabase ใช้ `{{ .ConfirmationURL }}` ซึ่งเป็นลิงก์แบบ **PKCE**
ลิงก์ชนิดนี้จะใช้ได้เฉพาะในเบราว์เซอร์/อุปกรณ์เครื่องเดิมที่กดขอลิงก์เท่านั้น
(เพราะรหัสลับถูกเก็บไว้ใน cookie ของเครื่องนั้น) ทำให้ผู้ใช้ที่เปิดอีเมลบนมือถือ
แต่ขอลิงก์จากคอมพิวเตอร์ เจอ error ว่า "Email link is invalid or has expired"

ทางแก้คือเปลี่ยนเทมเพลตให้ส่ง `token_hash` มาที่ `/auth/callback` ของแอป
แล้วให้ฝั่งเซิร์ฟเวอร์เรียก `verifyOtp` เอง — วิธีนี้ทำงานได้ทุกอุปกรณ์
และยังกันกรณีที่ระบบสแกนอีเมล (เช่น Microsoft Safe Links) เปิดลิงก์ไปก่อนได้ด้วย

> ต้องอัปเดตเทมเพลตใน **Supabase Dashboard → Authentication → Email Templates**
> (ไฟล์นี้เป็นเอกสารประกอบ ไม่ได้ถูกนำไปใช้ตอน build)
>
> ⚠️ **ข้อจำกัดแพ็กเกจฟรี (สำคัญ):** โปรเจกต์ที่ใช้ **email provider พื้นฐานของ Supabase**
> จะ **แก้เทมเพลตอีเมลไม่ได้** (API จะตอบ `entitlement_required:
> Email template modification is not available for free tier projects using the
> default email provider`) ต้องตั้ง **Custom SMTP** ก่อน (ฟรี เช่น Brevo / Gmail
> app password) ที่ Authentication → SMTP Settings — วิธีนี้ช่วยเพิ่มโควต้าส่งเมล
> จาก 2 ฉบับ/ชั่วโมงด้วย
>
> โปรเจกต์นี้ตั้ง Brevo SMTP และแก้เทมเพลตผ่าน Management API เรียบร้อยแล้ว
> (โควต้าส่งเมล 30 ฉบับ/ชั่วโมง) — ถ้าเปลี่ยนโปรเจกต์/รีเซ็ตค่า ให้ทำตามหัวข้อ 1–3 ใหม่
>
> ถ้ายังใช้ provider พื้นฐาน ให้ใช้ flow ลิงก์แบบ `code` ซึ่งต้องเปิดในเบราว์เซอร์
> เดิมที่ขอลิงก์เท่านั้น — ตัวแอปจะแจ้งข้อความภาษาไทยให้ขอลิงก์ใหม่เมื่อเปิดคนละอุปกรณ์

## 1) Reset Password

แทนที่ลิงก์เดิมในเทมเพลต **Reset password** ด้วย:

```html
<p>
  <a
    href="{{ if eq .RedirectTo .SiteURL }}{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery{{ else }}{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=recovery{{ end }}"
  >
    ตั้งรหัสผ่านใหม่
  </a>
</p>
```

- `{{ .RedirectTo }}` คือ URL ที่แอปส่งมา ซึ่งจะหน้าตาเป็น
  `https://<โดเมน>/auth/callback?next=%2Freset-password`
  หรือ deep link ของแอปมือถือ `fasthelp://auth/callback?next=%2Freset-password`
  (มี `?` อยู่แล้ว จึงต่อด้วย `&token_hash=` ได้)
- `{{ if eq .RedirectTo .SiteURL }}` จำเป็นเพราะถ้า redirect URL ไม่อยู่ใน
  allow list Supabase จะแทนที่ด้วย **Site URL เปล่า ๆ** (ไม่มี path/query)
  ถ้าเอา `&token_hash=` ต่อท้าย Site URL ตรง ๆ จะได้ลิงก์ที่ผิดรูป
  สาขานี้จึงสร้าง `?token_hash=` ขึ้นใหม่แทน
- ฝั่งเว็บ: [`src/app/auth/callback/route.ts`](../src/app/auth/callback/route.ts)
  และฝั่งมือถือ: [`mobile/src/app/auth/callback.tsx`](../mobile/src/app/auth/callback.tsx)
  รองรับทั้ง `token_hash` และ `code` แล้ว
- ถ้าลิงก์ไม่มี `next` และ `type=recovery` ฝั่งเซิร์ฟเวอร์จะพาไป `/reset-password` ให้เอง

## 2) Confirm sign up

> **สถานะปัจจุบันของโปรเจกต์:** ปิด "Confirm email" ไว้ (`mailer_autoconfirm = true`)
> สมัครแล้วได้ session ทันที ไม่มีการส่งอีเมลยืนยัน — เลือกแบบนี้เพราะการสาธิต
> ต้องไม่พึ่งความเร็ว/ความน่าเชื่อถือของอีเมล และ Brevo ฟรีจำกัด 30 ฉบับ/ชั่วโมง
>
> ถ้าจะเปิดใช้: ตั้งลิงก์ด้านล่างในเทมเพลต **Confirm signup** ให้เรียบร้อยก่อน
> แล้วค่อยเปิด Confirm email ที่ Authentication → Providers → Email
> (ลำดับสำคัญ: ตั้งเทมเพลตก่อน ไม่งั้นลิงก์ที่ส่งออกไปจะยังเป็นแบบ PKCE
> และเปิดข้ามอุปกรณ์ไม่ได้) จากนั้นทดสอบสมัครด้วยอีเมลจริงหนึ่งครั้ง

ถ้าเปิด "Confirm email" ไว้ ให้เปลี่ยนลิงก์ในเทมเพลต **Confirm signup** ด้วย:

```html
<p>
  <a
    href="{{ if eq .RedirectTo .SiteURL }}{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email{{ else }}{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email{{ end }}"
  >
    ยืนยันอีเมล
  </a>
</p>
```

## 3) Redirect URLs ที่ต้องอนุญาต

**Authentication → URL Configuration → Redirect URLs** ต้องมี:

```
https://fasthelp-kappa.vercel.app/**
https://fasthelp-project-plc.vercel.app/**
http://localhost:3000/**
fasthelp://**
exp://**
exp+fasthelp://**
```

> ใช้ `/**` ที่ท้าย เพราะ URL ที่แอปส่งมามี query string ต่อท้าย
> (`/auth/callback?next=%2Freset-password`) ถ้าใส่แบบไม่มี wildcard
> บางกรณีจะไม่ match แล้ว Supabase จะ fallback ไป Site URL

ถ้า URL ไม่อยู่ใน allow list Supabase จะ fallback ไปที่ Site URL
ทำให้ `next` หายและลิงก์อาจพาไปผิดหน้า (เทมเพลตด้านบนมี fallback รองรับไว้แล้ว)

## 4) หมายเหตุ

- ลิงก์แบบเดิม (`?code=`) ยังใช้งานได้ปกติในเบราว์เซอร์เดิม ไม่ต้องแก้อะไร
- ถ้าผู้ใช้ยังเจอ error หลังแก้เทมเพลต ให้ตรวจว่าได้กด **Save** ในเทมเพลต
  และลิงก์ในอีเมลฉบับใหม่มี `token_hash` (ไม่ใช่ `token=pkce_...`)
- อีเมลฉบับเก่าที่ส่งไปก่อนแก้ไขยังใช้ `code` และยังต้องเปิดในเบราว์เซอร์เดิม
- เทมเพลตจากเอกสาร Supabase บางเวอร์ชันชี้ไปที่ `/auth/confirm` — โปรเจกต์นี้มี
  route [`src/app/auth/confirm/route.ts`](../src/app/auth/confirm/route.ts) ที่รับแล้ว
  ส่งต่อไป `/auth/callback` โดยคง query string เดิมไว้ จึงใช้ได้ทั้งสองแบบ
