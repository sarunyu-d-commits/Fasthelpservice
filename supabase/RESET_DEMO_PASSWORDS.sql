-- FastHelp: รีเซ็ตรหัสผ่านบัญชีเดโมทั้ง 3 บัญชี (admin / customer / provider)
-- วิธีรัน: Supabase Dashboard -> SQL Editor -> วางทั้งไฟล์ -> Run
-- ผลลัพธ์: อ่านรหัสผ่านใหม่ได้จากแท็บ "Messages"/"Notices" ด้านล่างผลลัพธ์
--
-- หมายเหตุความปลอดภัย:
-- - สคริปต์นี้สร้างรหัสผ่านสุ่มใหม่ ไม่เก็บรหัสจริงไว้ในไฟล์
-- - ถ้าต้องการรหัส admin แบบกำหนดเอง ให้ใช้ supabase/RESET_ADMIN_PASSWORD.sql แทน
-- - ถ้าต้องการรีเซ็ตเฉพาะบางบัญชี ให้ลบบรรทัดอีเมลที่ไม่ต้องการใน array ด้านล่าง
-- - รหัสผ่านเดิมจะใช้ไม่ได้ทันทีหลังรัน

create extension if not exists pgcrypto;

do $$
declare
  v_email text;
  v_user_id uuid;
  v_password text;
begin
  foreach v_email in array array[
    'admin.demo@example.com',
    'customer.demo@example.com',
    'provider.demo@example.com'
  ]
  loop
    select id into v_user_id from auth.users where email = v_email limit 1;

    if v_user_id is null then
      raise notice 'ไม่พบบัญชี: % (ข้าม)', v_email;
      continue;
    end if;

    v_password := 'Fh!' || translate(encode(gen_random_bytes(12), 'base64'), '/+=', 'xyz');

    update auth.users
    set encrypted_password = crypt(v_password, gen_salt('bf')),
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        confirmation_token = '',
        email_change = '',
        email_change_token_new = '',
        recovery_token = ''
    where id = v_user_id;

    -- ซ่อม identity อีเมลที่อาจขาด provider_id (สาเหตุ Database error querying schema)
    delete from auth.identities
    where user_id = v_user_id and provider = 'email' and provider_id is null;

    insert into auth.identities (
      id, user_id, provider, provider_id, identity_data,
      last_sign_in_at, created_at, updated_at
    )
    select
      gen_random_uuid(), v_user_id, 'email', v_user_id::text,
      jsonb_build_object(
        'sub', v_user_id::text,
        'email', v_email,
        'email_verified', true,
        'phone_verified', false
      ),
      now(), now(), now()
    where not exists (
      select 1 from auth.identities
      where user_id = v_user_id and provider = 'email'
    );

    raise notice 'บัญชี: % | รหัสผ่านใหม่: %', v_email, v_password;
  end loop;
end $$;

-- ตรวจสอบบัญชีที่มีอยู่
select u.email, p.role, p.full_name
from auth.users u
left join public.profiles p on p.id = u.id
where u.email in (
  'admin.demo@example.com',
  'customer.demo@example.com',
  'provider.demo@example.com'
)
order by u.email;
