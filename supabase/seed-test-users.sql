-- สร้าง user ทดสอบ 2 คนโดยไม่ต้องส่งอีเมล (เลี่ยง email rate limit)
-- รันใน Supabase SQL Editor ของโปรเจกต์ oaowgicupetabfdxburr
--
-- ⚠️ บัญชี demo สำหรับทดสอบเท่านั้น
-- ไฟล์นี้ไม่เก็บรหัสผ่านจริงไว้ในโค้ด: เมื่อสร้าง user ใหม่จะสุ่มรหัสผ่าน
-- และแสดงในแท็บ "Notices"/"Messages" ของ SQL Editor — จดเก็บไว้ทันที
-- ถ้า user มีอยู่แล้ว สคริปต์จะไม่เปลี่ยนรหัสผ่านเดิม
-- แนะนำให้ลบ user ทั้งสองออกก่อนเปิดใช้งาน production จริง

create extension if not exists pgcrypto;

-- 1) ช่าง (provider)
do $$
declare
  v_id uuid;
  v_email text := 'provider.demo@example.com';
  v_password text := 'Fh!' || translate(encode(gen_random_bytes(12), 'base64'), '/+=', 'xyz');
begin
  if not exists (select 1 from auth.users where email = v_email) then
    v_id := gen_random_uuid();

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, confirmed_at,
      raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_id,
      'authenticated',
      'authenticated',
      v_email,
      crypt(v_password, gen_salt('bf', 10)),
      now(),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object(
        'full_name', 'ช่างทดสอบ',
        'phone', '0811111111',
        'role', 'provider'
      ),
      now(),
      now()
    );

    insert into auth.identities (
      id, user_id, provider_id, identity_data, provider,
      last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(),
      v_id,
      v_email,
      jsonb_build_object(
        'sub', v_id::text,
        'email', v_email,
        'email_verified', true
      ),
      'email',
      now(), now(), now()
    );

    raise notice 'สร้างบัญชี provider: %  |  รหัสผ่าน: %', v_email, v_password;
  else
    -- บัญชีมีอยู่แล้ว: เติมชื่อ/เบอร์ที่ว่างให้ (ไม่แตะรหัสผ่านเดิม)
    insert into public.profiles (id, full_name, phone, role)
    select
      u.id,
      coalesce(
        nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
        nullif(split_part(u.email, '@', 1), ''),
        'ผู้ใช้ ' || left(u.id::text, 8)
      ),
      nullif(trim(u.raw_user_meta_data ->> 'phone'), ''),
      case when u.raw_user_meta_data ->> 'role' = 'provider' then 'provider' else 'customer' end
    from auth.users u
    where u.email = v_email
    on conflict (id) do nothing;

    update public.profiles p
    set full_name = coalesce(
      nullif(trim(p.full_name), ''),
      nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(u.email, '@', 1), '')
    )
    from auth.users u
    where p.id = u.id
      and u.email = v_email
      and trim(coalesce(p.full_name, '')) = '';

    insert into public.provider_profiles (id)
    select u.id
    from auth.users u
    where u.email = v_email
      and u.raw_user_meta_data ->> 'role' = 'provider'
    on conflict (id) do nothing;

    raise notice 'มีบัญชีอยู่แล้ว: % (ไม่ได้เปลี่ยนรหัสผ่าน)', v_email;
  end if;
end $$;

-- 2) ผู้ใช้บริการ (customer)
do $$
declare
  v_id uuid;
  v_email text := 'customer.demo@example.com';
  v_password text := 'Fh!' || translate(encode(gen_random_bytes(12), 'base64'), '/+=', 'xyz');
begin
  if not exists (select 1 from auth.users where email = v_email) then
    v_id := gen_random_uuid();

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, confirmed_at,
      raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_id,
      'authenticated',
      'authenticated',
      v_email,
      crypt(v_password, gen_salt('bf', 10)),
      now(),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object(
        'full_name', 'ผู้ใช้ทดสอบ',
        'phone', '0822222222',
        'role', 'customer'
      ),
      now(),
      now()
    );

    insert into auth.identities (
      id, user_id, provider_id, identity_data, provider,
      last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(),
      v_id,
      v_email,
      jsonb_build_object(
        'sub', v_id::text,
        'email', v_email,
        'email_verified', true
      ),
      'email',
      now(), now(), now()
    );

    raise notice 'สร้างบัญชี customer: %  |  รหัสผ่าน: %', v_email, v_password;
  else
    -- บัญชีมีอยู่แล้ว: เติมชื่อ/เบอร์ที่ว่างให้ (ไม่แตะรหัสผ่านเดิม)
    insert into public.profiles (id, full_name, phone, role)
    select
      u.id,
      coalesce(
        nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
        nullif(split_part(u.email, '@', 1), ''),
        'ผู้ใช้ ' || left(u.id::text, 8)
      ),
      nullif(trim(u.raw_user_meta_data ->> 'phone'), ''),
      case when u.raw_user_meta_data ->> 'role' = 'provider' then 'provider' else 'customer' end
    from auth.users u
    where u.email = v_email
    on conflict (id) do nothing;

    update public.profiles p
    set full_name = coalesce(
      nullif(trim(p.full_name), ''),
      nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(u.email, '@', 1), '')
    )
    from auth.users u
    where p.id = u.id
      and u.email = v_email
      and trim(coalesce(p.full_name, '')) = '';

    insert into public.provider_profiles (id)
    select u.id
    from auth.users u
    where u.email = v_email
      and u.raw_user_meta_data ->> 'role' = 'provider'
    on conflict (id) do nothing;

    raise notice 'มีบัญชีอยู่แล้ว: % (ไม่ได้เปลี่ยนรหัสผ่าน)', v_email;
  end if;
end $$;

-- ตรวจผล
select
  u.email,
  u.raw_user_meta_data ->> 'role' as role,
  u.email_confirmed_at is not null as confirmed,
  p.id is not null as has_profile
from auth.users u
left join public.profiles p on p.id = u.id
where u.email in ('provider.demo@example.com', 'customer.demo@example.com');
