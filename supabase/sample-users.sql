-- ============================================================
--  Fake registered users, so the Admins panel has rows to
--  promote and revoke while you test it.
--
--  These accounts CANNOT sign in — no password or identity row is
--  created. They exist only to appear in the panel. To test what a
--  real admin can and cannot do, make an actual account instead
--  (Dashboard -> Authentication -> Users -> Add user).
--
--  Run in the Supabase SQL editor.
-- ============================================================

-- profiles.id references auth.users(id), so the users must exist first.
-- The on_auth_user_created trigger from schema.sql then creates the
-- matching profiles row automatically, with no powers.
insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  email_confirmed_at,
  created_at,
  updated_at,
  raw_app_meta_data,
  raw_user_meta_data
)
select
  '00000000-0000-0000-0000-000000000000',
  gen_random_uuid(),
  'authenticated',
  'authenticated',
  v.email,
  now(),
  now(),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{}'::jsonb
from (values
  ('asha@pali.test'),
  ('rahul@pali.test'),
  ('deepa@pali.test'),
  ('imran@pali.test')
) as v(email)
where not exists (select 1 from auth.users u where u.email = v.email);


-- Check they landed, and with no powers:
--   select email, is_admin, is_owner from public.profiles order by created_at;


-- ============================================================
--  Clean up when you are done. Deleting the auth user cascades
--  to its profiles row.
--
--    delete from auth.users where email like '%@pali.test';
-- ============================================================
