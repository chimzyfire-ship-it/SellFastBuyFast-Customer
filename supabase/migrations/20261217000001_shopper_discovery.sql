-- Only the authenticated Core API can read/write a shopper's private snapshot.
-- This is shopping intent, never an inventory reservation, price or payment record.
create table public.shopper_state (
  buyer_id uuid primary key references public.profiles(id) on delete cascade,
  revision integer not null check (revision > 0),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  updated_at timestamptz not null default now()
);
alter table public.shopper_state enable row level security;
revoke all on public.shopper_state from public, anon, authenticated;
grant select, insert, update, delete on public.shopper_state to service_role;

-- Structured feedback avoids publishing contact details or unmoderated free text.
alter table public.product_ratings add column feedback text
  check (feedback in ('as_described', 'good_value', 'well_made', 'different', 'quality_issue'));
