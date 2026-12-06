-- The sign-in account's picture is the default photo again (user decision 2026-12-06, a few
-- hours after 20261206190001 took it away: "lets use people's google photo's by default").
--
--   app.handle_new_user()   a new profile's avatar_url is the sign-in account's picture again
--   existing profiles       a profile with no chosen photo and no picture gets the sign-in
--                           account's picture back (20261206190001 cleared them; auth.users
--                           still holds them)
--
-- Still only in the portal: rpc/people_public hands out the chosen photo (photo_path) and
-- nothing else, so the public site never shows a sign-in picture, as the privacy page says.
-- Someone with neither shows as a grey disc with their first name.

create or replace function app.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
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

-- Re-runnable: a second run finds nothing left to fill in.
update public.profiles p
set avatar_url = coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture')
from auth.users u
where u.id = p.id
  and p.photo_path is null
  and p.avatar_url is null
  and coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture') is not null;
