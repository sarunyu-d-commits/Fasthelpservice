# การเข้ารหัสข้อมูล (Encryption)

เอกสารนี้อธิบายสิ่งที่ระบบเข้ารหัสอยู่จริง วิธีตั้งค่าคีย์ และข้อจำกัด เพื่อไม่ให้เข้าใจผิดว่าเป็น end-to-end encryption

## สรุปสั้น

| ข้อมูล | สถานะ |
| --- | --- |
| ข้อความแชท (`messages.body`, `messages.location_label`) | เข้ารหัส AES-256-GCM ก่อนบันทึก และถอดรหัสฝั่งเซิร์ฟเวอร์ก่อนแสดงผล |
| ข้อมูลบัตรประชาชน (`provider_verifications.legal_name`, `phone`, `note`) | เข้ารหัส AES-256-GCM |
| ไฟล์รูปบัตรประชาชน (`verification-docs` bucket) | เข้ารหัสทั้งไฟล์ก่อนอัปโหลด เก็บเป็น ciphertext (`.enc`) |
| รูปในแชท (`chat-images` bucket) | เข้ารหัสทั้งไฟล์ก่อนอัปโหลด และถอดรหัสผ่าน `/api/chat-image` |
| รหัสผ่านผู้ใช้ | Supabase Auth เก็บเป็น hash อยู่แล้ว (ไม่เกี่ยวกับคีย์นี้) |
| การรับส่งข้อมูลเว็บ | HTTPS + HSTS (`Strict-Transport-Security`) |
| ชื่อ/เบอร์โทรใน `profiles`, ที่อยู่ใน `bookings`, รีวิว | **ยังไม่เข้ารหัส** เพราะต้องใช้ค้นหา/เรียงลำดับ/แสดงผล และมือถืออ่านตรงจาก Supabase |

> ระดับการป้องกัน: ป้องกันกรณีฐานข้อมูล/ไฟล์ใน storage รั่ว หรือ anon key หลุด โดยไม่มีคีย์ ไม่ใช่ E2EE
> เซิร์ฟเวอร์ (Next.js) เป็นผู้ถือคีย์และถอดรหัสเพื่อแสดงผลเสมอ

## ตั้งค่าคีย์

1. สร้างคีย์ 32 ไบต์ (base64):

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

2. ใส่ใน `.env.local` (สำหรับ dev) และใน Vercel → Project → Settings → Environment Variables
   (Production / Preview / Development):

   ```
   DATA_ENCRYPTION_KEY=<ค่าที่สร้าง>
   ```

3. Redeploy

ถ้าไม่ตั้งคีย์ ระบบจะยังทำงานได้ แต่จะบันทึกข้อมูลใหม่เป็นข้อความธรรมดา และหน้า `/admin`
จะแสดงสถานะ "ยังไม่ตั้งค่าคีย์" เตือนไว้

ตรวจสอบได้เร็ว ๆ ทาง command line (ไม่ต้องล็อกอิน) — ถ้าคีย์ถูกโหลดจริงจะได้
`"enabled": true` พร้อม key id และ `commit` บอกว่า deployment ที่ให้บริการอยู่เป็นตัวไหน:

```bash
curl -s https://fasthelp-kappa.vercel.app/api/health
```

```json
{
  "ok": true,
  "commit": "128553a...",
  "environment": "production",
  "encryption": { "enabled": true, "keyId": "a1b2c3d4" }
}
```

ถ้า `enabled` ยังเป็น `false` แปลว่า env ไม่ถึง deployment (ยังไม่ redeploy / ไม่ได้ติ๊ก Production /
ชื่อตัวแปรผิด / คนละโปรเจกต์)

คีย์ต้องยาวอย่างน้อย 16 ตัวอักษร รองรับทั้ง base64, hex 64 ตัว และ passphrase
(ถ้าไม่ใช่ base64/hex ของ 32 ไบต์ ระบบจะ stretch ด้วย SHA-256 ให้)

## การหมุนคีย์ (Rotation)

1. ตั้ง `DATA_ENCRYPTION_KEY` เป็นคีย์ใหม่
2. ย้ายคีย์เดิมไปที่ `DATA_ENCRYPTION_KEY_PREVIOUS` (รองรับหลายคีย์ คั่นด้วย comma)
3. Redeploy — ข้อมูลเก่ายังอ่านได้ด้วยคีย์เดิม ข้อมูลใหม่เขียนด้วยคีย์ใหม่
4. อย่าลบคีย์เดิมจนกว่าข้อมูลเก่าจะถูกเขียนใหม่หรือไม่จำเป็นแล้ว

ข้อความที่เข้ารหัสจะระบุ key id ไว้ท้าย prefix ทำให้เลือกคีย์ถูกตัวอัตโนมัติ

## รูปแบบข้อมูล

- ฟิลด์ข้อความ: `enc:v1:<keyId>:<iv>:<ciphertext>` (AES-256-GCM, IV 12 ไบต์สุ่มทุกครั้ง)
- ไฟล์: JSON envelope `{ v: 1, kid, mime, iv, data }` เก็บเป็นไฟล์ `.enc`
- ค่าที่ไม่ขึ้นต้นด้วย `enc:v1:` ถือเป็น plaintext เดิม (legacy) และจะถูกอ่านได้ตามปกติ
  ทำให้ข้อมูลเก่าในฐานข้อมูลยังใช้งานได้ แต่จะยังไม่ถูกเข้ารหัสจนกว่าจะถูกบันทึกใหม่

## เส้นทางที่ถอดรหัส

- เว็บ: server action `loadMessages()` / `sendMessage()` และหน้าเพจที่เรียก `getMessages()`
- มือถือ: `GET/POST /api/chat/[bookingId]` (Bearer token ของผู้ใช้)
- รูปในแชท: `GET/POST /api/chat-image` (เว็บใช้ cookie, มือถือใช้ Bearer token)
- เอกสารยืนยันตัวตน: `GET /api/verifications/document?id=...` (เจ้าของหรือแอดมินเท่านั้น)
- API ใช้ anon key + สิทธิ์ของผู้ใช้ (RLS) ไม่ใช้ service-role key

## สิ่งที่ต้องทำเมื่อ deploy

- เพิ่ม `DATA_ENCRYPTION_KEY` ใน Vercel แล้ว redeploy
- มือถือ: ตั้ง `EXPO_PUBLIC_API_URL` (ค่าเริ่มต้น `https://fasthelp-kappa.vercel.app`)
  แล้ว build APK ใหม่ เพราะแชท/การยืนยันตัวตนเปลี่ยนไปเรียก API
- ถ้าคีย์หาย จะถอดรหัสข้อมูลที่เข้ารหัสไว้ไม่ได้ — ควรสำรองคีย์ใน password manager
