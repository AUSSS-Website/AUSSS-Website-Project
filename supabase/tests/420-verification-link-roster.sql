-- rpc/link_verification_to_roster (20261206210001): the Executive Board gives the email of an
-- account waiting in the verification queue to a member already on the roster. The roster row
-- takes the email and links to the account, the account gets the member's status, the request
-- is approved with what the member was before, and the row counts as edited in the portal.
-- Refused: anyone not on the board, a roster member who has an account already, an account
-- linked already, and a request decided already.
begin;
select plan(11);

update public.terms set is_current = false where is_current;
insert into public.terms (label, starts_on, ends_on, is_current)
values ('pgtap', '2026-09-01', '2027-08-31', true)
on conflict (label) do update set is_current = true;
insert into public.positions (key, committee_id, title, short_title, level)
values ('eb.president', null, 'President', 'President', 'eb')
on conflict do nothing;

select tests.work_email('board@pgtap.test', 'eb.president');
select tests.create_user('board@pgtap.test', 'Board Member');
select tests.assign('board@pgtap.test', 'eb.president');
select tests.create_user('newmail@pgtap.test', 'Sara Ali');
select tests.create_user('other@pgtap.test', 'Omar Adel');

insert into public.roster_entries (full_name, email, status, joined_year)
values ('Sara Ali', 'old.sara@example.com', 'Full Member', 2024),
       ('Taken Member', 'taken@example.com', 'Full Member', 2023);
update public.roster_entries set profile_id = tests.user_id('other@pgtap.test')
where full_name = 'Taken Member';

insert into public.verification_requests (id, profile_id, message) values
  ('aaaaaaaa-0000-0000-0000-000000000001', tests.user_id('newmail@pgtap.test'), 'I am on the roster'),
  ('aaaaaaaa-0000-0000-0000-000000000002', tests.user_id('other@pgtap.test'), null);

-- ---- refused ----------------------------------------------------------------------------------
select tests.authenticate_as('newmail@pgtap.test');
select throws_ok(
  $$ select public.link_verification_to_roster('aaaaaaaa-0000-0000-0000-000000000001',
       (select id from public.roster_entries where full_name = 'Sara Ali')) $$,
  '42501', 'Only the Executive Board can match a request to a roster member.',
  'a member cannot match their own request'
);

select tests.authenticate_as('board@pgtap.test');
select throws_ok(
  $$ select public.link_verification_to_roster('aaaaaaaa-0000-0000-0000-000000000001',
       (select id from public.roster_entries where full_name = 'Taken Member')) $$,
  '22023', 'That roster member already has an account. Choose another member.',
  'a roster member with an account is refused'
);
select throws_ok(
  $$ select public.link_verification_to_roster('aaaaaaaa-0000-0000-0000-000000000002',
       (select id from public.roster_entries where full_name = 'Sara Ali')) $$,
  '22023', 'This account is already linked to a roster member.',
  'an account linked already is refused'
);

-- ---- matched ----------------------------------------------------------------------------------
select is(
  public.link_verification_to_roster('aaaaaaaa-0000-0000-0000-000000000001',
    (select id from public.roster_entries where full_name = 'Sara Ali')),
  'active',
  'the match hands back the member''s new status'
);
select tests.clear_auth();

select is(
  (select email from public.roster_entries where full_name = 'Sara Ali'),
  'newmail@pgtap.test',
  'the roster member takes the account''s email'
);
select is(
  (select profile_id from public.roster_entries where full_name = 'Sara Ali'),
  tests.user_id('newmail@pgtap.test'),
  'the roster member is linked to the account'
);
select ok(
  (select portal_edited_at is not null from public.roster_entries where full_name = 'Sara Ali'),
  'the email counts as a portal edit, so the sheet pull keeps it'
);
select is(
  (select membership_status || '|' || joined_year from public.profiles where id = tests.user_id('newmail@pgtap.test')),
  'active|2024',
  'the account gets the member''s status and joining year'
);
select is(
  (select status || '|' || member_status_before || '|' || member_status_after || '|' || (decided_by = tests.user_id('board@pgtap.test'))::text
   from public.verification_requests where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'approved|unverified|active|true',
  'the request is approved by the board member, keeping what the member was'
);

select tests.authenticate_as('board@pgtap.test');
select throws_ok(
  $$ select public.link_verification_to_roster('aaaaaaaa-0000-0000-0000-000000000001',
       (select id from public.roster_entries where full_name = 'Sara Ali')) $$,
  '22023', 'verification request aaaaaaaa-0000-0000-0000-000000000001 is already approved',
  'a decided request cannot be matched again'
);
select throws_ok(
  $$ select public.undo_verification_decision('aaaaaaaa-0000-0000-0000-000000000001', 'approved') $$,
  '22023', 'This member is now on the roster or holds a position, which verifies them, so the approval cannot be undone.',
  'the match is not undone from the queue'
);
select tests.clear_auth();

select * from finish();
rollback;
