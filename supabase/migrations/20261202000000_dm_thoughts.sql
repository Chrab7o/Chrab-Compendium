-- The thought bucket (/dm/bucket): the DM types a thought and submits it, from
-- a phone or anywhere. One row per thought, insert-only from the page, so two
-- open tabs can never overwrite each other.
--
-- The lab's scripts/bucket.mjs pulls the rows it hasn't seen yet (setting
-- pulled_at), chops them up and processes them later.
--
-- Run via `npx supabase db push --linked`.

create table if not exists dm_thoughts (
  id uuid primary key default gen_random_uuid(),
  body text not null check (length(btrim(body)) > 0 and length(body) <= 20000),
  created_at timestamptz not null default now(),
  pulled_at timestamptz
);

create index if not exists dm_thoughts_unpulled on dm_thoughts (created_at) where pulled_at is null;

alter table dm_thoughts enable row level security;

drop policy if exists "dm manages thoughts" on dm_thoughts;
create policy "dm manages thoughts"
  on dm_thoughts for all
  using (is_dm())
  with check (is_dm());
