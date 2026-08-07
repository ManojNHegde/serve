-- ============================================================
--  Sample people, purely for previewing the UI.
--  Run in the Supabase SQL editor. Delete them again with the
--  statement at the bottom when you are done looking.
--
--  By default this fills your FIRST list. To target a different
--  one, replace the `target` query with:
--      select id from public.lists where title = 'Meal Serve'
-- ============================================================

-- The people below are attached to a list, so there has to be one.
-- Without this the insert silently adds nothing at all.
insert into public.lists (title)
select 'Meal Serve'
where not exists (select 1 from public.lists);

with target as (
  select id from public.lists order by created_at limit 1
)
insert into public.people (name, land_dates, list_id)
select v.name, v.dates, target.id
from target,
  (values
    ('Priya Nair', array[
        now() - interval '96 days',
        now() - interval '61 days',
        now() - interval '33 days'
      ]::timestamptz[]),
    ('Manoj Hegde', array[
        now() - interval '80 days',
        now() - interval '19 days'
      ]::timestamptz[]),
    ('Arun Kamath', array[
        now() - interval '9 days'
      ]::timestamptz[]),
    ('Sneha Rao', array[
        now() - interval '55 days',
        now() - interval '27 days',
        now() - interval '1 day'
      ]::timestamptz[]),
    ('Vikram Shetty', array[]::timestamptz[])
  ) as v(name, dates);


-- ============================================================
--  Expected order in the app, oldest turn first:
--
--    1. Vikram Shetty   never served      <- UP NEXT
--    2. Priya Nair      33 days ago
--    3. Manoj Hegde     19 days ago
--    4. Arun Kamath     9 days ago
--    5. Sneha Rao       yesterday
--
--  Clean up when you are finished:
--
--    delete from public.people
--    where name in ('Priya Nair', 'Manoj Hegde', 'Arun Kamath',
--                   'Sneha Rao', 'Vikram Shetty');
-- ============================================================
