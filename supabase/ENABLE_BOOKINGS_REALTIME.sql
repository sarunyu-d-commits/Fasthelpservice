-- เปิด realtime สำหรับสถานะการจองและรีวิว
-- รันไฟล์นี้ครั้งเดียวใน Supabase SQL Editor สำหรับโปรเจกต์ที่สร้างฐานข้อมูลไปแล้ว
-- (โปรเจกต์ใหม่ที่รัน schema.sql ครบจะได้การตั้งค่านี้ไปแล้ว)

do $$
begin
  alter publication supabase_realtime add table public.bookings;
exception
  when duplicate_object then null;
end;
$$;

do $$
begin
  alter publication supabase_realtime add table public.reviews;
exception
  when duplicate_object then null;
end;
$$;

-- UPDATE/DELETE บนตารางที่มี RLS ต้องใช้ OLD row ในการเช็คสิทธิ์
alter table public.bookings replica identity full;
alter table public.reviews replica identity full;

-- ตรวจสอบว่าอยู่ใน publication แล้ว
select schemaname, tablename
from pg_publication_tables
where pubname = 'supabase_realtime'
  and schemaname = 'public'
  and tablename in ('bookings', 'reviews')
order by tablename;
