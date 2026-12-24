import "server-only";

import { requireSql, sql } from "@/lib/db";
import { POLICY } from "@/lib/legal";

/** The contact form's inbox, and the newsletter list. */

export const MESSAGE_STATUSES = ["new", "in_progress", "answered", "spam"] as const;
export type MessageStatus = (typeof MESSAGE_STATUSES)[number];

export type Message = {
  id: string;
  receivedAt: string;
  name: string;
  email: string;
  body: string;
  status: MessageStatus;
  handledBy: string | null;
  handledAt: string | null;
  country: string | null;
  /** Orders placed under the same address, newest first: usually what the message is about. */
  orders: { reference: string; status: string }[];
};

export function isMessageStatus(value: unknown): value is MessageStatus {
  return typeof value === "string" && (MESSAGE_STATUSES as readonly string[]).includes(value);
}

/** Open messages in full, and the last few closed ones so a reply can be checked. */
export async function listMessages(): Promise<{ open: Message[]; closed: Message[] }> {
  if (!sql) return { open: [], closed: [] };

  const rows = await sql<
    {
      id: string;
      received_at: Date;
      name: string;
      email: string;
      message: string;
      status: MessageStatus;
      handled_by: string | null;
      handled_at: Date | null;
      country: string | null;
      orders: { reference: string; status: string }[] | null;
    }[]
  >`
    with picked as (
      (select * from contact_requests where status in ('new', 'in_progress')
       order by received_at desc limit 200)
      union all
      (select * from contact_requests where status in ('answered', 'spam')
       order by coalesce(handled_at, received_at) desc limit 30)
    )
    select p.id, p.received_at, p.name, p.email, p.message, p.status, p.handled_by,
           p.handled_at, p.country,
           (select json_agg(json_build_object('reference', o.reference, 'status', o.status)
                            order by o.placed_at desc)
            from (select reference, status, placed_at from orders
                  where lower(email) = lower(p.email)
                  order by placed_at desc limit 3) o) as orders
    from picked p
    order by p.received_at desc
  `;

  const all = rows.map<Message>((row) => ({
    id: String(row.id),
    receivedAt: row.received_at.toISOString(),
    name: row.name,
    email: row.email,
    body: row.message,
    status: row.status,
    handledBy: row.handled_by,
    handledAt: row.handled_at?.toISOString() ?? null,
    country: row.country,
    orders: row.orders ?? [],
  }));

  return {
    open: all.filter((m) => m.status === "new" || m.status === "in_progress"),
    closed: all.filter((m) => m.status === "answered" || m.status === "spam"),
  };
}

export async function unreadMessages(): Promise<number> {
  if (!sql) return 0;
  const [row] = await sql<{ count: string }[]>`
    select count(*) from contact_requests where status = 'new'
  `;
  return Number(row?.count ?? 0);
}

export async function setMessageStatus(input: {
  id: string;
  status: MessageStatus;
  actorEmail: string;
}): Promise<boolean> {
  const sql = requireSql();
  const rows = await sql`
    update contact_requests set
      status = ${input.status},
      handled_by = ${input.status === "new" ? null : input.actorEmail},
      handled_at = ${input.status === "new" ? null : new Date()}
    where id = ${input.id}
  `;
  return rows.count > 0;
}

export type Subscriber = { email: string; subscribedAt: string; source: string | null };

export async function listSubscribers(limit: number): Promise<{
  total: number;
  week: number;
  latest: Subscriber[];
  /** The table is not there yet: migration 0009 has not been run on this database. */
  notMigrated?: boolean;
}> {
  if (!sql) return { total: 0, week: 0, latest: [] };

  try {
    return await readSubscribers(sql, limit);
  } catch (error) {
    if ((error as { code?: string })?.code === "42P01") {
      return { total: 0, week: 0, latest: [], notMigrated: true };
    }
    throw error;
  }
}

async function readSubscribers(sql: NonNullable<typeof import("@/lib/db").sql>, limit: number) {
  const [[counts], latest] = await Promise.all([
    sql<{ total: string; week: string }[]>`
      select count(*) as total,
             count(*) filter (where subscribed_at >= now() - interval '7 days') as week
      from newsletter_subscribers where unsubscribed_at is null
    `,
    sql<{ email: string; subscribed_at: Date; source: string | null }[]>`
      select email, subscribed_at, source from newsletter_subscribers
      where unsubscribed_at is null
      order by subscribed_at desc
      limit ${limit}
    `,
  ]);

  return {
    total: Number(counts?.total ?? 0),
    week: Number(counts?.week ?? 0),
    latest: latest.map((row) => ({
      email: row.email,
      subscribedAt: row.subscribed_at.toISOString(),
      source: row.source,
    })),
  };
}

/** Every current subscriber, for the export. Streams nothing clever: the list is small. */
export async function allSubscribers(): Promise<Subscriber[]> {
  const sql = requireSql();
  const rows = await sql<{ email: string; subscribed_at: Date; source: string | null }[]>`
    select email, subscribed_at, source from newsletter_subscribers
    where unsubscribed_at is null
    order by subscribed_at
  `;
  return rows.map((row) => ({
    email: row.email,
    subscribedAt: row.subscribed_at.toISOString(),
    source: row.source,
  }));
}

/** Removes an address from the list (someone asked by email). Kept as a row so a later
 * re-signup is a deliberate act, not a bounce-back from an old import. */
export async function unsubscribe(email: string): Promise<boolean> {
  const sql = requireSql();
  const rows = await sql`
    update newsletter_subscribers set unsubscribed_at = now()
    where lower(email) = lower(${email}) and unsubscribed_at is null
  `;
  return rows.count > 0;
}

/** Contact messages are kept this long, as the privacy notice promises, then deleted
 * by the daily housekeeping job. An order or a refund keeps its own record; a message
 * that old has done its work. */
export async function purgeOldMessages(): Promise<{ messages: number }> {
  const db = sql;
  if (!db) return { messages: 0 };
  const rows = await db`
    delete from contact_requests
    where received_at < now() - make_interval(months => ${POLICY.retention.messagesMonths})
  `;
  return { messages: rows.count };
}
