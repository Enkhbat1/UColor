-- QPay payments for the PDF color book.
-- Orders are financial records: they are kept even after the user deletes their account
-- (user_id is set to null, the email stays) and are written only by the server (service key).

create table if not exists public.orders (
  id              uuid primary key default gen_random_uuid(),
  order_no        text not null unique,                    -- shown to the customer, e.g. UC-20261204-7F3K
  user_id         uuid references auth.users (id) on delete set null,
  email           text not null,
  customer_name   text,
  product        text not null default 'color_book',
  season          text not null,
  amount          integer not null check (amount > 0),     -- MNT
  currency        text not null default 'MNT',
  status          text not null default 'pending'
                  check (status in ('pending', 'paid', 'refunded', 'expired', 'failed')),
  qpay_invoice_id text unique,
  invoice         jsonb,                                   -- QR text/image + bank app links, so a pending order can be shown again
  qpay_payment_id text,
  paid_amount     integer,
  paid_at         timestamptz,
  delivered_at    timestamptz,                             -- first successful delivery (email or download)
  refunded_at     timestamptz,
  refund_note     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists orders_user_idx on public.orders (user_id, created_at desc);
create index if not exists orders_status_idx on public.orders (status, created_at desc);

-- Audit trail: every step of every order (created, invoice, paid, emailed, downloaded, refunded…).
-- This is the proof that the service was delivered.
create table if not exists public.order_events (
  id         bigserial primary key,
  order_id   uuid not null references public.orders (id) on delete cascade,
  type       text not null,
  detail     jsonb,
  at         timestamptz not null default now()
);
create index if not exists order_events_order_idx on public.order_events (order_id, at);

-- Complaints and questions from the contact form.
create table if not exists public.support_requests (
  id          uuid primary key default gen_random_uuid(),
  ticket_no   text not null unique,
  user_id     uuid references auth.users (id) on delete set null,
  name        text not null check (char_length(name) between 1 and 100),
  email       text not null check (char_length(email) between 3 and 200),
  phone       text check (char_length(phone) <= 30),
  topic       text not null check (topic in ('payment', 'refund', 'complaint', 'question', 'other')),
  order_no    text check (char_length(order_no) <= 40),
  message     text not null check (char_length(message) between 1 and 4000),
  status      text not null default 'new' check (status in ('new', 'in_progress', 'resolved')),
  answer      text,
  answered_at timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists support_requests_status_idx on public.support_requests (status, created_at desc);
create index if not exists support_requests_user_idx on public.support_requests (user_id);

-- Users can read their own orders; nothing else is reachable from the browser.
alter table public.orders           enable row level security;
alter table public.order_events     enable row level security;
alter table public.support_requests enable row level security;

drop policy if exists "read own orders" on public.orders;
create policy "read own orders" on public.orders for select using ((select auth.uid()) = user_id);

revoke all on public.orders, public.order_events, public.support_requests from anon, authenticated;
grant select on public.orders to authenticated;

grant all on public.orders, public.order_events, public.support_requests to service_role;
grant usage, select on sequence public.order_events_id_seq to service_role;
