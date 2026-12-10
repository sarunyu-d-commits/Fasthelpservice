-- FastHelp: ระบบยืนยันตัวตนผู้ให้บริการ
-- รันไฟล์นี้ครั้งเดียวใน Supabase SQL Editor (รันซ้ำได้)
--
-- ขั้นตอนการใช้งาน
-- 1) ช่างส่งคำขอพร้อมชื่อ-นามสกุล เบอร์โทร และรูปบัตรประชาชนจากหน้าโปรไฟล์ช่าง
-- 2) แอดมินตรวจเอกสารในหน้า /admin แล้วกด "อนุมัติ" หรือ "ไม่อนุมัติ"
-- 3) เมื่ออนุมัติ ระบบจะตั้ง provider_profiles.is_verified = true ให้อัตโนมัติ
--    (trigger guard_provider_verification ยังกันไม่ให้ช่างยืนยันตัวเอง)

-- ---------------------------------------------------------------------------
-- ตารางคำขอยืนยันตัวตน
-- ---------------------------------------------------------------------------

create table if not exists public.provider_verifications (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.profiles (id) on delete cascade,
  legal_name text not null,
  phone text not null,
  id_card_path text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  note text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null
);

create index if not exists provider_verifications_provider_idx
  on public.provider_verifications (provider_id, submitted_at desc);

-- ให้มีคำขอที่รอตรวจสอบได้ครั้งละ 1 ใบต่อช่าง
create unique index if not exists provider_verifications_one_pending
  on public.provider_verifications (provider_id)
  where status = 'pending';

alter table public.provider_verifications enable row level security;

drop policy if exists "providers read own verifications" on public.provider_verifications;
create policy "providers read own verifications" on public.provider_verifications
  for select using (provider_id = auth.uid());

drop policy if exists "admins read verifications" on public.provider_verifications;
create policy "admins read verifications" on public.provider_verifications
  for select using (public.is_admin());

drop policy if exists "providers submit own verification" on public.provider_verifications;
create policy "providers submit own verification" on public.provider_verifications
  for insert with check (
    provider_id = auth.uid()
    and public.is_provider()
    and status = 'pending'
  );

drop policy if exists "admins update verifications" on public.provider_verifications;
create policy "admins update verifications" on public.provider_verifications
  for update using (public.is_admin()) with check (public.is_admin());

grant select, insert on public.provider_verifications to authenticated;
grant update on public.provider_verifications to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: เอกสารยืนยันตัวตน (private)
-- path: {provider_id}/{uuid}.{ext}
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'verification-docs', 'verification-docs', false, 5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- เจ้าของอ่านไฟล์ของตัวเองได้ / แอดมินอ่านได้ทุกไฟล์
drop policy if exists "verification docs owner or admin read" on storage.objects;
create policy "verification docs owner or admin read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'verification-docs'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );

drop policy if exists "verification docs owner upload" on storage.objects;
create policy "verification docs owner upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'verification-docs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "verification docs owner delete" on storage.objects;
create policy "verification docs owner delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'verification-docs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

notify pgrst, 'reload schema';
