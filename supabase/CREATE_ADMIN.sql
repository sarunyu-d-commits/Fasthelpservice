-- Create (or repair) the first FastHelp admin account.
-- Run in Supabase SQL Editor with Ctrl+A -> Run.
-- auth.uid() is NULL here, so prevent_role_change does not revert the role.
--
-- หมายเหตุความปลอดภัย: ไฟล์นี้ไม่เก็บรหัสผ่านจริงไว้ในโค้ด
-- รหัสผ่านจะถูกสุ่มใหม่ทุกครั้งที่รัน แล้วแสดงในแท็บ "Notices"/"Messages"
-- ของ SQL Editor (บรรทัด RAISE NOTICE ด้านล่าง) — จดเก็บไว้ทันที

create extension if not exists pgcrypto;

do $$
declare
  v_admin_id uuid;
  v_email text := 'admin.demo@example.com';
  -- สุ่มรหัสผ่านใหม่ (ไม่ hardcode ในไฟล์) แล้วแสดงด้วย RAISE NOTICE
  v_password text := 'Fh!' || translate(encode(gen_random_bytes(18), 'base64'), '/+=', 'xyz');
begin
  select id into v_admin_id from auth.users where email = v_email limit 1;

  if v_admin_id is null then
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
  else
    update auth.users
    set encrypted_password = crypt(v_password, gen_salt('bf')),
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        confirmation_token = '',
        email_change = '',
        email_change_token_new = '',
        recovery_token = ''
    where id = v_admin_id;
  end if;

  -- provider_id is NOT NULL on auth.identities (required for email login).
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

  -- handle_new_user() only creates 'customer'/'provider', so set admin here.
  update public.profiles
  set role = 'admin', full_name = 'FastHelp Admin'
  where id = v_admin_id;

  raise notice 'บัญชี admin: %  |  รหัสผ่านใหม่: %', v_email, v_password;
end $$;

-- Verify: should return exactly one row with role = admin.
select p.id, u.email, p.role
from public.profiles p
join auth.users u on u.id = p.id
where u.email = 'admin.demo@example.com';
