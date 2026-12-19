import "server-only";

import type { Sql } from "postgres";

/**
 * The last `days` Lagos days, oldest first, as two CTEs for a `with` clause:
 *
 * - `bounds`: `today` (a date) and `since` (the instant the first day began)
 * - `axis`: one row per day, so a day with nothing in it is still a row
 *
 * The database runs on UTC. Bucketing there splits days at one in the morning Lagos
 * time, so a sale at half past midnight lands on the previous day's bar. Every daily
 * chart goes through this, so they all agree on where a day starts.
 */
export function lagosAxis(db: Sql, days: number) {
  return db`
    bounds as (
      select today,
             (today - ${days - 1}::int)::timestamp at time zone 'Africa/Lagos' as since
      from (select (now() at time zone 'Africa/Lagos')::date as today) t
    ),
    axis as (
      select generate_series(
        (today - ${days - 1}::int)::timestamp, today::timestamp, interval '1 day'
      )::date as day
      from bounds
    )
  `;
}
