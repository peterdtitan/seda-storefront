import type { Metadata } from "next";
import Link from "next/link";

import { listMessages, listSubscribers, type Message } from "@/lib/admin/messages";
import { dateAndTime as when } from "@/lib/admin/when";
import { currentActor, requirePermission } from "@/lib/auth/permissions";

import { removeSubscriber, updateMessage } from "./actions";
import s from "./messages.module.css";

export const metadata: Metadata = { title: "Messages" };

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<Message["status"], string> = {
  new: "New",
  in_progress: "Picked up",
  answered: "Answered",
  spam: "Spam",
};

/** The next moves from each state. Answering happens in the mail client; this only
 * records that it did. */
const MOVES: Record<Message["status"], { to: Message["status"]; label: string }[]> = {
  new: [
    { to: "in_progress", label: "I'm on it" },
    { to: "answered", label: "Mark answered" },
    { to: "spam", label: "Spam" },
  ],
  in_progress: [
    { to: "answered", label: "Mark answered" },
    { to: "new", label: "Put back" },
  ],
  answered: [{ to: "new", label: "Reopen" }],
  spam: [{ to: "new", label: "Not spam" }],
};

function replyHref(message: Message) {
  const subject = encodeURIComponent("Your message to Șèdá");
  // Long quotes push a mailto past what some mail clients will open.
  const excerpt = message.body.length > 1200 ? `${message.body.slice(0, 1200)}…` : message.body;
  const quoted = excerpt
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");
  const body = encodeURIComponent(`Hi ${message.name.split(/\s+/)[0]},\n\n\n\n${quoted}`);
  // Encoded: the address came from a public form, and a "?bcc=" inside it would
  // otherwise become part of the reply.
  return `mailto:${encodeURIComponent(message.email)}?subject=${subject}&body=${body}`;
}

function MessageCard({ message }: { message: Message }) {
  return (
    <li className={s.message} data-status={message.status}>
      <div className={s.messageHead}>
        <span className={s.from}>
          {message.name}{" "}
          <a className={s.email} href={replyHref(message)}>
            {message.email}
          </a>
        </span>
        <span className={s.status} data-status={message.status}>
          {STATUS_LABEL[message.status]}
        </span>
        <time className={s.when} dateTime={message.receivedAt}>
          {when(message.receivedAt)}
        </time>
      </div>

      <p className={s.body}>{message.body}</p>

      {message.orders.length > 0 && (
        <p className={s.orders}>
          Orders from this address:{" "}
          {message.orders.map((order, index) => (
            <span key={order.reference}>
              {index > 0 && ", "}
              <Link href={`/admin/orders/${order.reference}`}>{order.reference}</Link>{" "}
              <span className={s.orderStatus}>({order.status})</span>
            </span>
          ))}
        </p>
      )}

      <div className={s.actions}>
        <a className={s.reply} href={replyHref(message)}>
          Reply by email
        </a>
        {MOVES[message.status].map((move) => (
          <form key={move.to} action={updateMessage}>
            <input type="hidden" name="id" value={message.id} />
            <input type="hidden" name="status" value={move.to} />
            <button type="submit" className={s.move}>
              {move.label}
            </button>
          </form>
        ))}
        {message.handledBy && (
          <span className={s.handled}>
            {STATUS_LABEL[message.status].toLowerCase()} by {message.handledBy}
          </span>
        )}
      </div>
    </li>
  );
}

export default async function MessagesPage() {
  const actor = await currentActor();
  const canHandle = actor?.can("messages.handle") ?? false;
  const canAudience = actor?.can("audience.read") ?? false;
  // One of the two is needed to be here at all; the guard names the first.
  if (!canHandle && !canAudience) await requirePermission("messages.handle");

  const [messages, subscribers] = await Promise.all([
    canHandle ? listMessages() : null,
    canAudience ? listSubscribers(25) : null,
  ]);

  return (
    <>
      <div className={s.head}>
        <h1 className={s.title}>Messages</h1>
        <p className={s.lede}>
          {canHandle
            ? "What customers send through the contact form. Each one is also emailed to the studio; reply from there or from here."
            : "Who has joined the newsletter."}
        </p>
      </div>

      {messages && (
        <section className={s.card} aria-labelledby="open-messages" data-tour="messages-open">
          <div className={s.cardHead}>
            <h2 id="open-messages" className={s.cardTitle}>
              Waiting for a reply
            </h2>
            <span className={s.count}>{messages.open.length}</span>
          </div>
          {messages.open.length === 0 ? (
            <p className={s.quiet}>
              Nothing waiting. New messages from the contact page land here.
            </p>
          ) : (
            <ul className={s.list}>
              {messages.open.map((message) => (
                <MessageCard key={message.id} message={message} />
              ))}
            </ul>
          )}
        </section>
      )}

      {messages && messages.closed.length > 0 && (
        <details className={s.card}>
          <summary className={s.summary}>Recently closed ({messages.closed.length})</summary>
          <ul className={s.list}>
            {messages.closed.map((message) => (
              <MessageCard key={message.id} message={message} />
            ))}
          </ul>
        </details>
      )}

      {subscribers && (
        <section className={s.card} aria-labelledby="newsletter" data-tour="messages-newsletter">
          <div className={s.cardHead}>
            <h2 id="newsletter" className={s.cardTitle}>
              Newsletter
            </h2>
            <span className={s.count}>{subscribers.total}</span>
          </div>
          <p className={s.quiet}>
            {subscribers.notMigrated
              ? "The newsletter table is not on this database yet. Run pnpm db:migrate (migration 0009) and reload."
              : subscribers.total === 0
                ? "Nobody yet. The signup is in the footer of every shop page."
                : `${subscribers.week} joined in the last seven days. Download the list to import it into whatever sends the newsletter.`}
          </p>
          {subscribers.total > 0 && (
            <>
              <a className={s.download} href="/admin/messages/subscribers.csv" download>
                Download all ({subscribers.total}) as CSV
              </a>
              <ul className={s.subscribers}>
                {subscribers.latest.map((row) => (
                  <li key={row.email} className={s.subscriber}>
                    <span className={s.subscriberEmail}>{row.email}</span>
                    <time className={s.when} dateTime={row.subscribedAt}>
                      {when(row.subscribedAt)}
                    </time>
                    <form action={removeSubscriber}>
                      <input type="hidden" name="email" value={row.email} />
                      <button
                        type="submit"
                        className={s.move}
                        aria-label={`Remove ${row.email} from the list`}
                      >
                        Remove
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </>
  );
}
