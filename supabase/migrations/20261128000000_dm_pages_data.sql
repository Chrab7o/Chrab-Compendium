-- DM pages can keep their own saved state: whatever the page sends back
-- through the site (renamed places on the map names page, for example).
--
-- The page itself never touches Supabase. It runs in a sandboxed iframe, so it
-- asks the site with postMessage and the site writes this column as the DM
-- (see src/pages/dm/DMPagesPage.jsx). Publishing a page again from the lab
-- replaces its html but leaves this data alone.
--
-- Run via `npx supabase db push --linked`.

alter table dm_pages add column if not exists data jsonb not null default '{}'::jsonb;
