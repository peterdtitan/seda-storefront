-- Newsletter signups, and what the contact form's rate limit reads.
--
--   pnpm db:migrate

create table if not exists newsletter_subscribers (
  id              bigint generated always as identity primary key,
  email           text        not null,
  subscribed_at   timestamptz not null default now(),
  -- Where on the site they signed up, for nothing more than knowing which form works.
  source          text,
  country         text,
  unsubscribed_at timestamptz,

  constraint newsletter_email_len check (char_length(email) between 3 and 254)
);

-- One row per address however it was typed. A second signup is a no-op, not an error
-- the shopper sees.
create unique index if not exists newsletter_email_key
  on newsletter_subscribers (lower(email));

create index if not exists newsletter_subscribed_idx
  on newsletter_subscribers (subscribed_at desc);

-- The contact form counts recent messages from one address before accepting another.
create index if not exists contact_requests_email_idx
  on contact_requests (lower(email), received_at desc);
