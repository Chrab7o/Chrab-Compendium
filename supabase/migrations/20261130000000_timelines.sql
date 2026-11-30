-- Timelines: eras of a world, separate from campaigns.
--
-- Until now a campaign doubled as a "timeline" on the world page, with one
-- default map (campaigns.default_map_id). A timeline is now its own thing:
--
--   map_ids       the maps the world page offers for it, in order. The first
--                 is the one it opens on; the rest show as tabs beside it.
--   campaign_ids  the campaigns played in it. Picking a campaign on the world
--                 page narrows the timeline picker to these; with no campaign
--                 picked, every timeline in the world is offered.
--
-- Both are plain uuid arrays (order matters for maps); ids of deleted maps or
-- campaigns are skipped by the site. Markers and regions stay tied to
-- campaigns (campaign_id), as before.
--
-- Seeded from campaigns.default_map_id: one timeline per distinct default map,
-- named after that map and holding the campaigns that used it. The column is
-- left in place but the site no longer reads it.
--
-- Run via `npx supabase db push --linked`.

create table if not exists timelines (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references worlds(id) on delete cascade,
  name text not null,
  slug text not null,
  description text,
  sort_order integer not null default 0,
  map_ids uuid[] not null default '{}',
  campaign_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (world_id, slug)
);

create index if not exists timelines_world_id_idx on timelines(world_id);

alter table timelines enable row level security;

drop policy if exists "timelines are publicly readable" on timelines;
create policy "timelines are publicly readable"
  on timelines for select
  using (true);

drop policy if exists "dm manages timelines" on timelines;
create policy "dm manages timelines"
  on timelines for all
  using (is_dm())
  with check (is_dm());

insert into timelines (world_id, name, slug, sort_order, map_ids, campaign_ids)
select m.world_id,
       m.name,
       trim(both '-' from regexp_replace(lower(m.name), '[^a-z0-9]+', '-', 'g')),
       (row_number() over (partition by m.world_id order by min(c.created_at)))::int - 1,
       array[m.id],
       array_agg(c.id order by c.created_at)
from campaigns c
join maps m on m.id = c.default_map_id
where not exists (select 1 from timelines t where t.world_id = m.world_id)
group by m.id, m.world_id, m.name
on conflict (world_id, slug) do nothing;
