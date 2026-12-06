-- No stand-in photos: a person is shown by the photo they chose, or by a grey disc with their
-- first name (src/components/PersonDisc.jsx). User decision 2026-12-06.
--
-- Until now a new profile's avatar_url was copied from the account they sign in with (a Google
-- picture), and the portal showed that picture wherever it shows a person until they chose a
-- photo of their own. From now on:
--
--   app.handle_new_user()   no longer copies the sign-in picture; avatar_url starts empty
--   existing profiles       a profile with no chosen photo (photo_path null) loses the copied
--                           sign-in picture; profiles with a chosen photo are untouched
--
-- The portal's Remove photo button sets avatar_url to null as well (src/portal/queries.js).

create or replace function app.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')
  )
  on conflict (id) do nothing;

  begin
    perform app.claim_for_profile(new.id);
  exception when others then
    raise warning 'app.handle_new_user: claim failed for %: % (%)', new.id, sqlerrm, sqlstate;
  end;

  return new;
end
$$;

alter function app.handle_new_user() owner to postgres;
revoke execute on function app.handle_new_user() from public;

-- Re-runnable: a second run finds nothing left to change.
update public.profiles
set avatar_url = null
where photo_path is null
  and avatar_url is not null;
