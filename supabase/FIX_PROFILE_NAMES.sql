-- เติมข้อมูลโปรไฟล์ที่ขาดหาย (รันใน Supabase SQL Editor)
--
-- ปัญหา: บัญชีที่สร้างไว้ก่อนมี trigger handle_new_user (หรือสร้างผ่าน seed รุ่นเก่า)
-- อาจมี full_name เป็นค่าว่าง หรือไม่มีแถวใน public.profiles เลย ทำให้อีกฝ่าย
-- เห็นชื่อผู้รับงาน/ชื่อลูกค้าเป็นช่องว่างหรือ "-" ในรายการจอง
--
-- สคริปต์นี้รันซ้ำได้ (idempotent) และไม่แตะรหัสผ่านหรือ role ของใคร

-- 1) เติมชื่อที่ว่างจาก metadata ก่อน ถ้าไม่มีใช้ชื่อหน้าก่อน @ ของอีเมล
update public.profiles p
set full_name = coalesce(
  nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
  nullif(split_part(u.email, '@', 1), ''),
  'ผู้ใช้ ' || left(p.id::text, 8)
)
from auth.users u
where u.id = p.id
  and trim(coalesce(p.full_name, '')) = '';

-- 2) สร้างโปรไฟล์ให้บัญชีที่ยังไม่มี (เช่น demo account รุ่นเก่า)
insert into public.profiles (id, full_name, phone, role)
select
  u.id,
  coalesce(
    nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(u.email, '@', 1), ''),
    'ผู้ใช้ ' || left(u.id::text, 8)
  ),
  nullif(trim(u.raw_user_meta_data ->> 'phone'), ''),
  case
    when u.raw_user_meta_data ->> 'role' in ('customer', 'provider', 'admin')
      then u.raw_user_meta_data ->> 'role'
    else 'customer'
  end
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null
on conflict (id) do nothing;

-- 3) ผู้ให้บริการต้องมีแถวใน provider_profiles ถึงจะรับงานได้
insert into public.provider_profiles (id)
select p.id
from public.profiles p
left join public.provider_profiles pp on pp.id = p.id
where p.role = 'provider'
  and pp.id is null
on conflict (id) do nothing;

-- 4) ตรวจผล: ดูรายการที่ยังไม่มีชื่อ (ควรได้ 0 แถว)
select id, role, full_name, phone
from public.profiles
where trim(coalesce(full_name, '')) = ''
order by role, id;
