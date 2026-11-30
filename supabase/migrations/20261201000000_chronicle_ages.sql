-- Chronicle ages: a span of time with a start and an end date that the page
-- can collapse down to one entry or expand to show what happened inside it.
-- "Date marker" is gone - a marker was only an event with no summary - so
-- those rows become plain events and the kind is now 'event' or 'age'.
-- An age's start is the row's year/month/day; its end is end_year/_month/_day.
-- Run via `npx supabase db push`.

alter table chronicle_events drop constraint if exists chronicle_events_kind_check;
update chronicle_events set kind = 'event' where kind = 'date';
alter table chronicle_events add constraint chronicle_events_kind_check
  check (kind in ('event', 'age'));

alter table chronicle_events add column if not exists end_year integer;
alter table chronicle_events add column if not exists end_month integer
  check (end_month is null or end_month >= 1);
alter table chronicle_events add column if not exists end_day integer
  check (end_day is null or end_day >= 1);

alter table chronicle_events drop constraint if exists chronicle_events_age_has_end;
alter table chronicle_events add constraint chronicle_events_age_has_end
  check (kind <> 'age' or end_year is not null);
