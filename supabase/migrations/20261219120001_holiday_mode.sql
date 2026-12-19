-- Holiday mode is edited in the portal's Site content (/portal/content/holiday): a switch and two dates.
--
-- They are one site setting, `holidayMode`:
--   {"on": true, "from": "2026-12-10", "until": "2027-01-07"}
-- Both dates are days in Cairo, both are included, and either may be null. The public site
-- works out from them whether to offer the theme today, so nothing has to run on the last day
-- for it to turn off.
--
-- Until now only the EB could write a site setting. This one key may also be written by the
-- officers of PNSD (its Division Director). Every other key stays the EB's alone, and only the
-- EB may remove a row.
--
-- The row is written here as off, so nothing shows until somebody switches it on.

insert into public.site_settings (key, value)
values ('holidayMode', '{"on": false, "from": null, "until": null}'::jsonb)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------------------------
-- Its shape. `is not distinct from` because a check that comes out null passes.
-- ---------------------------------------------------------------------------------------------

alter table public.site_settings drop constraint if exists site_settings_holiday_mode_check;
alter table public.site_settings add constraint site_settings_holiday_mode_check check (
  key <> 'holidayMode'
  or (
    jsonb_typeof(value -> 'on') is not distinct from 'boolean'
    and coalesce(value ->> 'from', '2000-01-01') ~ '^\d{4}-\d{2}-\d{2}$'
    and coalesce(value ->> 'until', '2000-01-01') ~ '^\d{4}-\d{2}-\d{2}$'
    and coalesce(value ->> 'from', '0000-00-00') <= coalesce(value ->> 'until', '9999-99-99')
  )
);

-- ---------------------------------------------------------------------------------------------
-- Who may write it
-- ---------------------------------------------------------------------------------------------

-- is_officer_of already includes is_eb.
create or replace function app.is_holiday_editor()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(app.is_officer_of(app.committee_id_by_slug('pnsd')), false)
$$;

alter function app.is_holiday_editor() owner to postgres;
revoke execute on function app.is_holiday_editor() from public;
grant execute on function app.is_holiday_editor() to authenticated;

drop policy if exists site_settings_insert on public.site_settings;
create policy site_settings_insert on public.site_settings
  for insert to authenticated
  with check (
    (select app.is_eb()) or (key = 'holidayMode' and (select app.is_holiday_editor()))
  );

drop policy if exists site_settings_update on public.site_settings;
create policy site_settings_update on public.site_settings
  for update to authenticated
  using (
    (select app.is_eb()) or (key = 'holidayMode' and (select app.is_holiday_editor()))
  )
  with check (
    (select app.is_eb()) or (key = 'holidayMode' and (select app.is_holiday_editor()))
  );
