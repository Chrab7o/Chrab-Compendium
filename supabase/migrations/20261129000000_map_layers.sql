-- One zoomable world map instead of a map per continent.
--
-- map_regions.parent_id: a region inside another one (a kingdom inside its
--   continent). Children stay hidden until their parent (or a sibling) is
--   selected, so the world view shows continents and zooming into one shows
--   what's inside it. Replaces linking a region to a separate map for this.
--
-- map_markers.kind: what a settlement marker is (great city, city, castle,
--   town, village); markers with a kind are drawn as small coloured dots
--   instead of pins. Null keeps the plain pin.
-- map_markers.source_key: where an imported marker came from (the lab's
--   map-tokens.json id, "token:C12"), so re-running an import updates the
--   same markers instead of adding copies.
--
-- maps.tiles: a tile pyramid cut from the map image (by the lab's
--   scripts/map-tiles.mjs), so the browser loads only what's on screen
--   instead of the whole image: { "path": "tiles/<map id>/<stamp>",
--   "image": "<image_path it was cut from>", "minZoom": -5, "maxZoom": 0,
--   "size": 256, "ext": "webp" }. Ignored once image_path changes.
--
-- Run via `npx supabase db push --linked`.

alter table map_regions add column if not exists parent_id uuid references map_regions(id) on delete set null;
create index if not exists map_regions_parent_id_idx on map_regions(parent_id);

alter table map_markers add column if not exists kind text
  check (kind is null or kind in ('great', 'city', 'castle', 'town', 'village'));
alter table map_markers add column if not exists source_key text;
create unique index if not exists map_markers_source_key_idx on map_markers(map_id, source_key) where source_key is not null;

alter table maps add column if not exists tiles jsonb;
