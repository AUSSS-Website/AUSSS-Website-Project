-- Verification queue: give the account's email to a member already on the roster (user request
-- 2026-12-06: "add a button to assign email to existing member").
--
-- A person lands in the queue when they sign in with an email the roster does not have. Often
-- they are on the roster already, under another email (an old address, a typo in the sheet).
-- rpc/link_verification_to_roster lets the Executive Board pick that roster member: the row's
-- email becomes the account's, the roster links the two the way it links any matching email
-- (app.sync_roster_entry -> app.claim_for_profile, which gives an unverified account the
-- member's status, tier and joining year), and the request is marked approved, keeping what the
-- member was before as decide_verification does.
--
-- The email edit is a portal edit like any other on the Roster page (portal_edited_at), so the
-- daily sheet pull keeps it until the Secretary General changes that member's email in the
-- sheet. undo_verification_decision already refuses an approval whose member the roster now
-- verifies, so the portal shows such a decision without Undo.

create or replace function public.link_verification_to_roster(request_id uuid, roster_entry uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_profile uuid;
  v_req_status text;
  v_email text;
  v_was_status text;
  v_was_tier text;
  v_was_year int;
  v_now_status text;
  v_row_profile uuid;
  v_found boolean;
begin
  if not app.is_eb() then
    raise exception 'Only the Executive Board can match a request to a roster member.'
      using errcode = '42501';
  end if;

  -- Same lock order as decide_verification: the request, then the member.
  select vr.profile_id, vr.status
    into v_profile, v_req_status
  from public.verification_requests vr
  where vr.id = link_verification_to_roster.request_id
  for update;

  if v_profile is null then
    raise exception 'verification request % not found', request_id using errcode = 'P0002';
  end if;
  if v_req_status <> 'pending' then
    -- Worded as decide_verification words it, so the page reads it the same way.
    raise exception 'verification request % is already %', request_id, v_req_status
      using errcode = '22023';
  end if;

  select p.email, p.membership_status, p.membership_tier, p.joined_year
    into v_email, v_was_status, v_was_tier, v_was_year
  from public.profiles p
  where p.id = v_profile
  for update;

  if v_email is null or btrim(v_email) = '' then
    raise exception 'This account has no email to give to a roster member.' using errcode = '22023';
  end if;
  if exists (select 1 from public.roster_entries r where r.profile_id = v_profile) then
    raise exception 'This account is already linked to a roster member.' using errcode = '22023';
  end if;

  select true, r.profile_id
    into v_found, v_row_profile
  from public.roster_entries r
  where r.id = link_verification_to_roster.roster_entry
  for update;

  if v_found is null then
    raise exception 'That roster member no longer exists.' using errcode = '22023';
  end if;
  if v_row_profile is not null then
    raise exception 'That roster member already has an account. Choose another member.'
      using errcode = '22023';
  end if;

  -- The roster's own triggers do the linking.
  update public.roster_entries
    set email = v_email
  where id = link_verification_to_roster.roster_entry;

  if not exists (
    select 1 from public.roster_entries r
    where r.id = link_verification_to_roster.roster_entry and r.profile_id = v_profile
  ) then
    raise exception 'The roster member could not be linked to this account.' using errcode = 'P0001';
  end if;

  select p.membership_status into v_now_status from public.profiles p where p.id = v_profile;

  update public.verification_requests
    set status = 'approved',
        decided_by = auth.uid(),
        decided_at = now(),
        member_status_before = v_was_status,
        member_tier_before = v_was_tier,
        member_joined_year_before = v_was_year,
        member_status_after = v_now_status
  where id = link_verification_to_roster.request_id;

  return v_now_status;
end
$$;

alter function public.link_verification_to_roster(uuid, uuid) owner to postgres;
revoke execute on function public.link_verification_to_roster(uuid, uuid) from public, anon;
grant execute on function public.link_verification_to_roster(uuid, uuid) to authenticated;
