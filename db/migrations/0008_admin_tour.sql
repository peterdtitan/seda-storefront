-- The welcome tour. Shown once to a new staff member on their first sign-in, then
-- never again unless they ask for it from the sidebar.
--
--   pnpm db:migrate

alter table admin_users add column if not exists tour_completed_at timestamptz;

-- Anyone who has already signed in has found their own way around. The tour is for
-- people arriving from here on, not a surprise for the team on their next visit.
update admin_users
set tour_completed_at = now()
where last_seen_at is not null and tour_completed_at is null;
