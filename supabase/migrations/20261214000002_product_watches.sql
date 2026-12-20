create table public.product_watches (
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  kind text not null check (kind in ('drop','stock')),
  baseline_minor bigint not null check (baseline_minor >= 0),
  checked_at timestamptz not null default now(),
  primary key (buyer_id, variant_id, kind)
);
create index product_watches_due on public.product_watches(checked_at, buyer_id, variant_id, kind);
alter table public.product_watches enable row level security;
revoke all on public.product_watches from public, anon, authenticated;
grant select, insert, update, delete on public.product_watches to service_role;
