-- /exchange/join: the exchange team's positions become the block `exchange.team`, edited by
-- the exchange officers (SCOPE and SCORE share the exchange team) and the EB, so a position can
-- be added, removed or reworded from the portal. No published copy yet, so the page keeps
-- showing the copy in src/content/schemas/exchangeTeam.js until someone publishes.

insert into public.content_blocks (key, editors)
values ('exchange.team', '{scope,score}')
on conflict (key) do nothing;
