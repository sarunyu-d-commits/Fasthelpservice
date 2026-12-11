-- FastHelp: รีเซ็ตรหัสผ่านบัญชีแอดมินให้ใช้งานได้ทันที
-- วิธีรัน: Supabase Dashboard -> SQL Editor -> วางทั้งไฟล์ -> Run
--
-- ผลลัพธ์: ตาราง _admin_reset_result ด้านล่างจะมีอีเมลและ "รหัสผ่านใหม่"
-- ให้คัดลอกรหัสจากช่อง new_password ไปใช้ login
--
-- หมายเหตุ:
-- - สคริปต์สร้างรหัสผ่านสุ่มใหม่ทุกครั้งที่รัน รหัสเดิมจะใช้ไม่ได้ทันที
-- - ซ่อม identity/อีเมลยืนยัน และตั้ง role = admin ให้ด้วย
-- - ไม่เก็บรหัสผ่านจริงไว้ในไฟล์นี้

create extension if not exists pgcrypto;

drop table if exists _admin_reset_result;
create temp table _admin_reset_result (
  email text,
  new_password text
);

do $$
declare
  v_email text := 'admin.demo@example.com';
  v_admin_id uuid;
  v_password text;
begin
  select id into v_admin_id from auth.users where email = v_email limit 1;

  if v_admin_id is null then
    v_password := 'Fh!' || translate(encode(gen_random_bytes(18), 'base64'), '/+=', 'xyz');

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, confirmation_token, email_change,
      email_change_token_new, recovery_token,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at
    )
    values (
      '00000000-0000-0000-0000-000000000000', gen_random_uuid(),
      'authenticated', 'authenticated', v_email,
      crypt(v_password, gen_salt('bf')),
      now(), '', '', '', '',
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
      jsonb_build_object('full_name', 'FastHelp Admin'),
      now(), now()
    )
    returning id into v_admin_id;

    raise notice 'สร้างบัญชี admin ใหม่: %', v_email;
  else
    v_password := 'Fh!' || translate(encode(gen_random_bytes(18), 'base64'), '/+=', 'xyz');

    update auth.users
    set encrypted_password = crypt(v_password, gen_salt('bf')),
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        confirmation_token = '',
        email_change = '',
        email_change_token_new = '',
        recovery_token = ''
    where id = v_admin_id;

    raise notice 'รีเซ็ตรหัสผ่าน admin: %', v_email;
  end if;

  -- ลบ identity ที่เสีย (ถ้ามี) แล้วสร้างใหม่ให้ถูกต้อง
  delete from auth.identities
  where user_id = v_admin_id and provider = 'email' and provider_id is null;

  insert into auth.identities (
    id, user_id, provider, provider_id, identity_data,
    last_sign_in_at, created_at, updated_at
  )
  select
    gen_random_uuid(), v_admin_id, 'email', v_admin_id::text,
    jsonb_build_object(
      'sub', v_admin_id::text,
      'email', v_email,
      'email_verified', true,
      'phone_verified', false
    ),
    now(), now(), now()
  where not exists (
    select 1 from auth.identities
    where user_id = v_admin_id and provider = 'email'
  );

  -- ให้ role เป็น admin และมีชื่อโปรไฟล์
  insert into public.profiles (id, role, full_name)
  values (v_admin_id, 'admin', 'FastHelp Admin')
  on conflict (id) do update
    set role = 'admin',
        full_name = coalesce(nullif(public.profiles.full_name, ''), 'FastHelp Admin');

  insert into _admin_reset_result (email, new_password)
  values (v_email, v_password);
end $$;

-- อ่านรหัสผ่านใหม่จากตารางนี้
select email, new_password from _admin_reset_result;

-- ตรวจสอบสถานะบัญชี
select u.email, p.role, p.full_name
from auth.users u
left join public.profiles p on p.id = u.id
where u.email = 'admin.demo@example.com';
