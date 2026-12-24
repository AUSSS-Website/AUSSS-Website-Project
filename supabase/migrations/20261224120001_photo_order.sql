-- Editors put the photos of an album in order by dragging them (portal, Gallery, an album,
-- "Reorder photos"). gallery_public() already reads the photos by sort_order.
--
--   public.set_photo_order(album, photos)   writes one album's order in one go
--   audit on gallery_photos                 a change of nothing but the place is no longer
--                                           logged photo by photo: moving one photo to the
--                                           front of an album renumbers all the others. The
--                                           function logs the move as one REORDER entry.

-- `p_photos` is the album's photos, first to last. A photo of the album that is not named (the
-- featured one, which always comes first; one in the bin; one another editor has just added)
-- keeps its number. Ids that are not this album's are ignored.
create or replace function public.set_photo_order(p_album uuid, p_photos uuid[])
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_before jsonb;
  v_after jsonb;
begin
  if auth.uid() is null or not app.is_gallery_editor() then
    raise exception 'Only the PNSD officers and the Executive Board can do this.'
      using errcode = '42501';
  end if;
  -- two editors ordering one album take turns
  perform 1 from public.albums a where a.id = p_album for update;
  if not found then
    raise exception 'That album is no longer there.' using errcode = '22023';
  end if;

  select jsonb_agg(p.id order by p.sort_order, p.created_at, p.id) into v_before
  from public.gallery_photos p
  where p.album_id = p_album and p.id = any (p_photos);

  update public.gallery_photos p
  set sort_order = o.place
  from (
    select u.id, (min(u.n) - 1)::int as place
    from unnest(p_photos) with ordinality as u (id, n)
    group by u.id
  ) o
  where p.id = o.id and p.album_id = p_album and p.sort_order <> o.place;
  if not found then
    return;
  end if;

  select jsonb_agg(p.id order by p.sort_order, p.created_at, p.id) into v_after
  from public.gallery_photos p
  where p.album_id = p_album and p.id = any (p_photos);

  insert into public.audit_log (actor, table_name, row_id, action, before, after)
  values (
    auth.uid(), 'albums', p_album::text, 'REORDER',
    jsonb_build_object('photos', v_before),
    jsonb_build_object('photos', v_after)
  );
end
$$;

alter function public.set_photo_order(uuid, uuid[]) owner to postgres;
revoke execute on function public.set_photo_order(uuid, uuid[]) from public, anon;
grant execute on function public.set_photo_order(uuid, uuid[]) to authenticated;

-- The function is the only way to change a place, so that no new order goes unlogged. (A new
-- photo is still given its place when it is inserted.)
revoke update (sort_order) on public.gallery_photos from authenticated;

drop trigger if exists audit on public.gallery_photos;
create trigger audit after insert or delete on public.gallery_photos
  for each row execute function app.audit();
drop trigger if exists audit_update on public.gallery_photos;
create trigger audit_update after update on public.gallery_photos
  for each row
  when ((to_jsonb(old) - 'sort_order' - 'updated_at') is distinct from (to_jsonb(new) - 'sort_order' - 'updated_at'))
  execute function app.audit();
