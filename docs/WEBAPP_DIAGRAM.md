# FastHelp Web App — Diagrams

Production: `https://fasthelp-kappa.vercel.app`
Stack: Next.js 16 (App Router) on Vercel + Supabase (`oaowgicupetabfdxburr`) + Expo/React Native mobile app.

> หมายเหตุความปลอดภัย: เฉพาะ publishable key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`) ที่ถูกส่งถึง browser/mobile ส่วน `VAPID_PRIVATE_KEY` และ `DATA_ENCRYPTION_KEY` อยู่ฝั่ง Vercel (Secret) เท่านั้น

---

## 1. Architecture

```mermaid
flowchart TB
  subgraph Clients["Clients"]
    subgraph Browser["Browser / PWA"]
      UI["App Router UI<br/>Server + Client Components"]
      CC["Client components<br/>ChatBox · BookingForm · GoogleMap · PushSubscribe"]
      SW["/sw.js<br/>push · notificationclick"]
    end
    subgraph Mobile["Mobile (Expo / Android APK)"]
      MUI["Expo Router screens"]
      MAPI["API client (Bearer token)"]
    end
  end

  subgraph Vercel["Vercel (Production)"]
    Proxy["proxy.ts<br/>cookie/session guard"]
    Pages["Pages<br/>/ · /services (ISR)<br/>/download · /profile · /bookings · /admin"]
    Actions["Server Actions<br/>auth · bookings · reviews<br/>admin · profile · push"]
    API["Route Handlers /api<br/>/health<br/>/chat/messages + /images<br/>/chat/uploads (signed URL)<br/>/verifications + /document"]
    Crypto["lib/crypto.ts<br/>AES-256-GCM<br/>DATA_ENCRYPTION_KEY"]
    PushLib["lib/push.ts<br/>web-push + VAPID private key"]
  end

  subgraph Supabase["Supabase"]
    Auth["Auth<br/>email/password · session"]
    DB[("Postgres + RLS<br/>profiles · services (26)<br/>bookings · messages<br/>reviews · provider_locations<br/>provider_documents<br/>push_subscriptions")]
    RT["Realtime<br/>postgres_changes (signal)"]
    Storage[("Storage (private)<br/>chat-images<br/>verification-docs")]
  end

  subgraph External["External services"]
    GMap["Google Maps JavaScript API"]
    PushSvc["Web Push Service"]
    GH["GitHub Actions<br/>Build APK + publish release"]
    Expo["Expo EAS (optional build)"]
    APK["GitHub Release<br/>fasthelp.apk (latest)"]
  end

  Browser -->|HTTPS| Proxy --> Pages
  CC --> Actions
  CC -->|fetch /api cookie| API
  MUI --> MAPI -->|fetch /api Bearer| API
  Actions --> Auth
  Actions --> DB
  Actions --> PushLib
  API --> Crypto
  Crypto --> DB
  Crypto --> Storage
  API --> Auth
  API --> DB
  API --> Storage
  RT -. signal refetch .-> CC
  RT -. signal refetch .-> MUI
  PushLib -->|VAPID signed| PushSvc --> SW
  CC --> GMap
  GH --> APK
  Expo -. optional .-> APK
  APK --> Pages
```

หมายเหตุ:
- Chat/verification/chat-image เข้ารหัสฝั่งเซิร์ฟเวอร์ก่อนเก็บ DB/Storage และถอดรหัสเฉพาะผู้มีสิทธิ์ผ่าน `/api/*`
- ตาราง `profiles/bookings/reviews` ยังเป็น plaintext (คุมด้วย RLS + HTTPS)
- `/download` ให้ลิงก์ APK คงที่ (`/releases/latest/download/fasthelp.apk`) และคู่มือ PWA

---

## 2. Routes

```mermaid
flowchart LR
  subgraph Public["Public"]
    home["/"]
    services["/services"]
    svc["/services/:slug"]
    download["/download"]
    login["/login"]
    reg["/register"]
    forgot["/forgot-password"]
    reset["/reset-password"]
  end

  subgraph Auth["Auth required"]
    bookNew["/book/:slug"]
    bookings["/bookings"]
    chat["/bookings/:id/chat"]
    profile["/profile"]
  end

  subgraph Admin["Admin role"]
    admin["/admin"]
  end

  home --> svc --> bookNew
  login --> bookings --> chat
  download --> APK["APK / PWA install"]
  admin --> adminSvc["จัดการบริการ"]
  admin --> adminBook["จัดการ booking"]
  admin --> adminProv["อนุมัติผู้ให้บริการ/ยืนยันตัวตน"]
```

Route Handlers (API): `/api/health`, `/api/chat/messages`, `/api/chat/uploads`, `/api/chat/images/[messageId]`, `/api/verifications`, `/api/verifications/document/[userId]`.

---

## 3. Data model (ER)

```mermaid
erDiagram
  profiles ||--o| provider_profiles : has
  profiles ||--o{ provider_services : offers
  services ||--o{ provider_services : offered_by
  profiles ||--o{ bookings : "customer"
  profiles ||--o{ bookings : "provider"
  services ||--o{ bookings : for
  bookings ||--o{ messages : has
  bookings ||--o| reviews : has
  profiles ||--o{ reviews : "customer/provider"
  profiles ||--o{ booking_reads : reads
  bookings ||--o{ booking_reads : has
  profiles ||--o{ push_subscriptions : owns
  profiles ||--o| provider_locations : tracks
  bookings ||--o| provider_locations : for
  profiles ||--o| provider_documents : verifies

  profiles { uuid id PK }
  services { uuid id PK string slug UK "26 services" }
  bookings { uuid id PK string status string payment_status }
  messages { uuid id PK text body "ciphertext enc:v1" }
  reviews { uuid id PK int rating_1_5 }
  provider_documents { uuid user_id PK text legal_name "ciphertext" text document_path }
  push_subscriptions { uuid user_id PK text endpoint PK }
  provider_locations { uuid provider_id PK uuid booking_id UK }
```

---

## 4. Booking + payment + review flow

```mermaid
sequenceDiagram
  actor C as Customer
  actor P as Provider
  participant W as Web/Mobile
  participant SA as Server Actions
  participant DB as Supabase (RLS)

  C->>W: /book/:slug กรอกฟอร์ม + ปักหมุด
  W->>SA: createBooking()
  SA->>DB: insert booking (pending, unpaid)
  SA->>DB: sendPushToRole("provider")

  C->>W: ชำระเงิน (PromptPay QR)
  W->>SA: markBookingPaid()
  SA->>DB: payment_status = paid

  P->>W: /bookings รับงาน
  W->>SA: acceptBooking()
  SA->>DB: guard booking still pending -> assign provider
  SA->>DB: sendPushToUser(customer)

  P->>W: เริ่มงาน / เสร็จสิ้น
  W->>SA: updateBookingStatus()
  SA->>DB: in_progress -> completed
  SA->>DB: sendPushToUser(customer)

  C->>W: ให้คะแนนรีวิว
  W->>SA: submitReview()
  SA->>DB: insert review (unique booking_id)
  DB-->>DB: trigger refresh_provider_rating
```

---

## 5. Chat (encrypted) + realtime flow

```mermaid
flowchart TB
  A["ผู้ใช้ส่งข้อความ/รูป/พิกัด"] --> B["Client POST /api/chat/messages\nหรือ /api/chat/uploads"]
  B --> C["API ตรวจ session/JWT + สิทธิ์ booking"]
  C --> D["lib/crypto.ts เข้ารหัส\nbody/location_label หรือไฟล์ (envelope)"]
  D --> E[("Supabase DB/Storage\nเก็บ ciphertext")]
  E --> F["Realtime postgres_changes (signal)"]
  F --> G["Client refetch GET /api/chat/messages"]
  G --> H["API ตรวจสิทธิ์ + ถอดรหัส"]
  H --> I["แสดงข้อความ/รูปที่ถอดรหัสแล้ว"]
```

---

## 6. Auth + password reset

```mermaid
sequenceDiagram
  actor U as User
  participant B as Browser
  participant SA as Server Action
  participant SB as Supabase Auth

  U->>B: Login/Register
  B->>SA: login()/register()
  SA->>SB: signInWithPassword / signUp
  SB-->>B: session cookie

  U->>B: Forgot password
  B->>SA: requestPasswordReset(email)
  SA->>SB: resetPasswordForEmail(redirect /auth/callback?next=/reset-password)
  SB-->>U: recovery email
  U->>B: /auth/callback?code=...
  B->>SA: exchangeCodeForSession(code)
  SA->>SB: verify OTP / exchange
  B-->>U: redirect /reset-password
  U->>SA: updatePassword()
  SA->>SB: updateUser({ password })
```

---

## 7. Download / APK distribution

```mermaid
flowchart LR
  Dev["push to main"] --> GHA["GitHub Actions\nbuild-apk.yml"]
  GHA --> APK["android/app/build/outputs/apk/release/app-release.apk"]
  APK --> Rel["GitHub Release mobile-latest\nfasthelp.apk"]
  Rel --> URL["Stable URL\n/releases/latest/download/fasthelp.apk"]
  URL --> Page["/download page + QR"]
  Page --> User["Android user installs APK"]
  Page --> PWA["iOS/Desktop install PWA"]
```

---

## 8. Notes

- Chat ส่งข้อความผ่าน `/api/chat/messages` (ไม่เขียน Supabase โดยตรงจาก browser) เพื่อเข้ารหัสฝั่งเซิร์ฟเวอร์
- Realtime ใช้เป็นสัญญาณให้ refetch ข้อความที่ถอดรหัสแล้ว
- ไฟล์ยืนยันตัวตน/รูปแชทเก็บใน private Storage และเปิดผ่าน signed URL ที่ออกโดย API หลังตรวจสิทธิ์
- `/api/health` ใช้ตรวจสถานะ deploy และการเปิดใช้ encryption (`encryption.enabled`, `keyId`)
