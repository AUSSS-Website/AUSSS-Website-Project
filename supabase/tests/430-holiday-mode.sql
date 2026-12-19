-- Holiday mode: the EB and the PNSD Division Director write the site setting `holidayMode`;
-- the director writes no other setting and removes none; nobody else writes it; its shape is
-- checked; every visitor reads it.
begin;
select plan(13);

update public.terms set is_current = false where is_current;
insert into public.terms (label, starts_on, ends_on, is_current)
values ('pgtap', '2026-09-01', '2027-08-31', true)
on conflict (label) do update set is_current = true;

insert into public.committees (slug, name, abbr, kind)
values ('pnsd', 'Publications Support Division', 'PNSD', 'division'),
       ('cbsd', 'Capacity Building Support Division', 'CBSD', 'division')
on conflict (slug) do nothing;
insert into public.positions (key, committee_id, title, short_title, level)
values ('eb.president', null, 'President', 'President', 'eb'),
       ('pnsd.director', (select id from public.committees where slug = 'pnsd'), 'PNSD Director', 'PNSD', 'officer'),
       ('pnsd.assistant', (select id from public.committees where slug = 'pnsd'), 'Assistant', 'Assistant', 'assistant'),
       ('cbsd.director', (select id from public.committees where slug = 'cbsd'), 'CBSD Director', 'CBSD', 'officer')
on conflict do nothing;

select tests.create_user('eb@pgtap.test', 'EB Person');
select tests.create_user('pnsd@pgtap.test', 'Publications Director');
select tests.create_user('assistant@pgtap.test', 'Publications Assistant');
select tests.create_user('cbsd@pgtap.test', 'Other Director');
select tests.assign('eb@pgtap.test', 'eb.president');
select tests.assign('pnsd@pgtap.test', 'pnsd.director');
select tests.assign('assistant@pgtap.test', 'pnsd.assistant');
select tests.assign('cbsd@pgtap.test', 'cbsd.director');

delete from public.site_settings where key = 'holidayMode';
insert into public.site_settings (key, value) values ('pgtap.flag', 'false'::jsonb);

-- the director
select tests.authenticate_as('pnsd@pgtap.test');
select lives_ok(
  $$ insert into public.site_settings (key, value)
     values ('holidayMode', '{"on": true, "from": "2026-12-10", "until": "2027-01-07"}'::jsonb)
     on conflict (key) do update set value = excluded.value $$,
  'the PNSD director switches holiday mode on, with dates'
);
select lives_ok(
  $$ insert into public.site_settings (key, value)
     values ('holidayMode', '{"on": true, "from": null, "until": null}'::jsonb)
     on conflict (key) do update set value = excluded.value $$,
  'and changes it, with no dates'
);
select throws_ok(
  $$ insert into public.site_settings (key, value) values ('pgtap.other', 'true'::jsonb) $$,
  '42501', null,
  'the director cannot add another setting'
);
update public.site_settings set value = 'true'::jsonb where key = 'pgtap.flag';
select is(
  (select value from public.site_settings where key = 'pgtap.flag'), 'false'::jsonb,
  'nor change one'
);
select throws_ok(
  $$ update public.site_settings set key = 'pgtap.renamed' where key = 'holidayMode' $$,
  '42501', null,
  'nor turn this one into another'
);
delete from public.site_settings where key = 'holidayMode';
select is(
  (select count(*)::int from public.site_settings where key = 'holidayMode'), 1,
  'nor remove it'
);
select throws_ok(
  $$ update public.site_settings set value = '{"on": true, "from": "2027-01-07", "until": "2026-12-10"}'::jsonb where key = 'holidayMode' $$,
  '23514', null,
  'the last day cannot be before the first'
);
select throws_ok(
  $$ update public.site_settings set value = '{"from": null}'::jsonb where key = 'holidayMode' $$,
  '23514', null,
  'the switch cannot be missing'
);
select throws_ok(
  $$ update public.site_settings set value = '{"on": true, "until": "soon"}'::jsonb where key = 'holidayMode' $$,
  '23514', null,
  'a date must be a date'
);
select tests.clear_auth();

-- an assistant and another division's director
select tests.authenticate_as('assistant@pgtap.test');
update public.site_settings set value = '{"on": false}'::jsonb where key = 'holidayMode';
select tests.clear_auth();
select tests.authenticate_as('cbsd@pgtap.test');
update public.site_settings set value = '{"on": false}'::jsonb where key = 'holidayMode';
select throws_ok(
  $$ insert into public.site_settings (key, value) values ('holidayMode', '{"on": false}'::jsonb)
     on conflict (key) do update set value = excluded.value $$,
  '42501', null,
  'another division''s director cannot write it'
);
select tests.clear_auth();
select is(
  (select value ->> 'on' from public.site_settings where key = 'holidayMode'), 'true',
  'a PNSD assistant and another director change nothing'
);

-- the EB, and the visitor
select tests.authenticate_as('eb@pgtap.test');
select lives_ok(
  $$ update public.site_settings set value = '{"on": false, "from": null, "until": null}'::jsonb where key = 'holidayMode' $$,
  'the EB switches it off'
);
select tests.clear_auth();
select tests.authenticate_as_anon();
select is(
  (select value ->> 'on' from public.site_settings where key = 'holidayMode'), 'false',
  'every visitor reads it'
);
select tests.clear_auth();

select * from finish();
rollback;
