-- Preserve existing return and dispute reviews. Paid cancellations also need a finance decision.
alter table public.admin_refund_reviews drop constraint admin_refund_reviews_check,
  add column cancellation boolean not null default false,
  add constraint refund_origin check (
    (cancellation and return_id is null and dispute_id is null)
    or (not cancellation and (return_id is not null or dispute_id is not null))
  );

alter table public.refunds add column submitted_at timestamptz,
  add column next_check_at timestamptz,
  add column provider_id text;
create index refunds_due on public.refunds(next_check_at) where status='initialized';
create unique index refunds_provider_id on public.refunds(provider_id) where provider_id is not null;

create table public.shipbubble_bookings (
  order_id uuid primary key references public.orders(id),
  status text not null default 'queued' check (status in ('queued','submitting','booked','review','completed')),
  provider_id text unique, waybill_url text, tracking_url text,
  provider_status text, next_check_at timestamptz default now(), updated_at timestamptz not null default now()
);
create index bookings_due on public.shipbubble_bookings(next_check_at) where next_check_at is not null;
alter table public.shipbubble_bookings enable row level security;
revoke all on public.shipbubble_bookings from anon, authenticated;

create table public.merchant_agreements (
  merchant_id uuid not null references public.merchants(id),
  user_id uuid not null references public.profiles(id),
  version text not null,
  accepted_at timestamptz not null default now(),
  primary key (merchant_id,user_id,version)
);
alter table public.merchant_agreements enable row level security;
revoke all on public.merchant_agreements from anon, authenticated;

-- Supabase phone signups have no email until the buyer links one for checkout.
alter table public.profiles alter column email drop not null;
