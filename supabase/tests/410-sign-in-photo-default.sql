-- The sign-in picture is the default photo (20261206220001, which undid 20261206190001): an
-- account that signs up with a picture on its sign-in account (a Google picture) gets a profile
-- with that person's name and that picture as avatar_url, until they choose a photo. The public
-- site never shows it (rpc/people_public hands out photo_path only).
begin;
select plan(2);

-- A fresh sign-up through the trigger, with the picture there from the start.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token,
  is_sso_user, is_anonymous
)
values (
  '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
  'google@pgtap.test', '', now(),
  '{"provider":"google","providers":["google"]}'::jsonb,
  '{"name":"Google Person","picture":"https://lh3.test/g.jpg","avatar_url":"https://lh3.test/g.jpg"}'::jsonb,
  now(), now(), '', '', '', '', '', '', '', '', false, false
);

select is(
  (select avatar_url from public.profiles where email = 'google@pgtap.test'),
  'https://lh3.test/g.jpg',
  'a new profile takes the sign-in account picture as its photo'
);
select is(
  (select full_name from public.profiles where email = 'google@pgtap.test'),
  'Google Person',
  'a new profile still takes the name of the sign-in account'
);

select * from finish();
rollback;
