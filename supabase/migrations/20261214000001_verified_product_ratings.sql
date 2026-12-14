-- The API derives the product and buyer from a delivered order line.
-- One vote per buyer and product, even after repeat purchases.
create table public.product_ratings (
  product_id uuid not null references public.products(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  order_line_id uuid not null references public.order_lines(id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  updated_at timestamptz not null default now(),
  primary key (product_id, buyer_id)
);
alter table public.product_ratings enable row level security;
revoke all on public.product_ratings from public, anon, authenticated;
grant select, insert, update, delete on public.product_ratings to service_role;
