-- FastHelp: quantity + ติดตามตำแหน่งช่างระหว่างเดินทาง
-- รันไฟล์นี้ใน Supabase SQL Editor ได้เลย (เขียนใหม่ได้หลายรอบปลอดภัย)
-- หมายเหตุ: รวม migration ของ quantity ไว้ด้วย เผยังไม่ได้รันมาก่อน

-- ---------------------------------------------------------------------------
-- 1) จำนวนบริการต่อการจอง (ฐานเดิมอาจยังไม่มีคอลัมน์นี้)
-- ---------------------------------------------------------------------------
alter table public.bookings
  add column if not exists quantity integer not null default 1;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.bookings'::regclass
      and conname = 'bookings_quantity_check'
  ) then
    alter table public.bookings
      add constraint bookings_quantity_check check (quantity between 1 and 20);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 2) ตำแหน่งสดของช่าง (1 booking = 1 row)
-- ---------------------------------------------------------------------------
create table if not exists public.provider_locations (
  booking_id uuid primary key references public.bookings (id) on delete cascade,
  provider_id uuid not null references public.profiles (id) on delete cascade,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  accuracy_m double precision,
  heading_deg double precision,
  speed_mps double precision,
  is_sharing boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint provider_locations_heading_check
    check (heading_deg is null or (heading_deg >= 0 and heading_deg < 360)),
  constraint provider_locations_speed_check
    check (speed_mps is null or speed_mps >= 0)
);

create index if not exists provider_locations_provider_idx
  on public.provider_locations (provider_id, updated_at desc);

alter table public.provider_locations enable row level security;

-- ช่างเขียนตำแหน่งได้เฉพาะงานที่ตัวเองรับและยังดำเนินการอยู่
create or replace function public.can_share_provider_location(p_booking_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.bookings b
    where b.id = p_booking_id
      and b.provider_id = auth.uid()
      and b.status in ('accepted', 'in_progress')
  );
$$;

-- เฉพาะลูกค้า/ช่างในงานนี้ หรือแอดมินเท่านั้นที่เห็นตำแหน่ง
drop policy if exists "participants read provider location" on public.provider_locations;
create policy "participants read provider location" on public.provider_locations
  for select using (
    public.is_booking_participant(booking_id)
    or public.is_admin()
  );

drop policy if exists "provider inserts own location" on public.provider_locations;
create policy "provider inserts own location" on public.provider_locations
  for insert with check (
    provider_id = auth.uid()
    and public.is_provider()
    and public.can_share_provider_location(booking_id)
  );

drop policy if exists "provider updates own location" on public.provider_locations;
create policy "provider updates own location" on public.provider_locations
  for update using (provider_id = auth.uid())
  with check (
    provider_id = auth.uid()
    and exists (
      select 1 from public.bookings b
      where b.id = provider_locations.booking_id
        and b.provider_id = auth.uid()
    )
  );

grant select, insert, update on public.provider_locations to authenticated;

-- ปิดการแชร์อัตโนมัติเมื่องานเสร็จหรือถูกยกเลิก
create or replace function public.stop_provider_tracking_on_close()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status in ('completed', 'cancelled') then
    update public.provider_locations
    set is_sharing = false,
        updated_at = now()
    where booking_id = new.id
      and is_sharing;
  end if;
  return new;
end $$;

drop trigger if exists bookings_stop_provider_tracking on public.bookings;
create trigger bookings_stop_provider_tracking
  after update of status on public.bookings
  for each row execute function public.stop_provider_tracking_on_close();

-- Realtime: ส่งตำแหน่งใหม่ให้ลูกค้าทันที
do $$
begin
  alter publication supabase_realtime add table public.provider_locations;
exception
  when duplicate_object then null;
end $$;

-- UPDATE ภายใต้ RLS ต้องการ OLD row → ใช้ replica identity full
alter table public.provider_locations replica identity full;

notify pgrst, 'reload schema';
