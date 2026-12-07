-- Kirana Saathi - Phase 1 Initial Schema & Row Level Security
-- Tables: shops, products, customers, sales, sale_items, ledger_entries

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Trigger helper for updated_at
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Shops
-- ---------------------------------------------------------------------------
create table public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  owner_name text,
  phone text,
  city text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shops_owner_id_unique unique (owner_id)
);

create trigger trg_shops_updated_at
  before update on public.shops
  for each row execute function public.set_updated_at();

-- Ownership check helper for RLS across child tables
create or replace function public.is_shop_owner(target_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.shops s
    where s.id = target_shop_id
      and s.owner_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------------
-- 3. Products
-- ---------------------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  unit text not null default 'pcs' check (char_length(trim(unit)) > 0),
  buy_price numeric(12, 2) not null default 0 check (buy_price >= 0),
  sell_price numeric(12, 2) not null default 0 check (sell_price >= 0),
  stock_qty numeric(12, 3) not null default 0 check (stock_qty >= 0),
  low_stock_threshold numeric(12, 3) not null default 5 check (low_stock_threshold >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_products_shop_id on public.products(shop_id);
create index idx_products_shop_active on public.products(shop_id, is_active);
create index idx_products_shop_name on public.products(shop_id, name);

create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Customers
-- ---------------------------------------------------------------------------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  phone text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_customers_shop_id on public.customers(shop_id);
create index idx_customers_shop_name on public.customers(shop_id, name);

create trigger trg_customers_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. Sales
-- ---------------------------------------------------------------------------
create table public.sales (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  payment_type text not null check (payment_type in ('cash', 'udhaar')),
  total_amount numeric(12, 2) not null check (total_amount >= 0),
  notes text,
  created_at timestamptz not null default now(),
  constraint sales_udhaar_requires_customer
    check (payment_type <> 'udhaar' or customer_id is not null)
);

create index idx_sales_shop_created_at on public.sales(shop_id, created_at desc);
create index idx_sales_customer_id on public.sales(customer_id);

-- ---------------------------------------------------------------------------
-- 6. Sale Items
-- ---------------------------------------------------------------------------
create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  sale_id uuid not null references public.sales(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null check (char_length(trim(product_name)) > 0),
  unit text not null default 'pcs',
  quantity numeric(12, 3) not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  line_total numeric(12, 2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);

create index idx_sale_items_sale_id on public.sale_items(sale_id);
create index idx_sale_items_shop_product_created on public.sale_items(shop_id, product_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 7. Ledger Entries (Udhaar credit & payments)
-- ---------------------------------------------------------------------------
create table public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  sale_id uuid references public.sales(id) on delete set null,
  entry_type text not null check (entry_type in ('credit_given', 'payment_received')),
  amount numeric(12, 2) not null check (amount > 0),
  note text,
  created_at timestamptz not null default now()
);

create index idx_ledger_shop_customer_created on public.ledger_entries(shop_id, customer_id, created_at desc);
create index idx_ledger_sale_id on public.ledger_entries(sale_id);

-- ---------------------------------------------------------------------------
-- 8. Row Level Security (RLS)
-- Every table restricts access strictly to the authenticated owner of the shop.
-- ---------------------------------------------------------------------------
alter table public.shops enable row level security;
alter table public.products enable row level security;
alter table public.customers enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.ledger_entries enable row level security;

-- SHOPS policies
create policy "shops_select_own"
  on public.shops for select
  to authenticated
  using (owner_id = auth.uid());

create policy "shops_insert_own"
  on public.shops for insert
  to authenticated
  with check (owner_id = auth.uid());

create policy "shops_update_own"
  on public.shops for update
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy "shops_delete_own"
  on public.shops for delete
  to authenticated
  using (owner_id = auth.uid());

-- PRODUCTS policies
create policy "products_select_own_shop"
  on public.products for select
  to authenticated
  using (public.is_shop_owner(shop_id));

create policy "products_insert_own_shop"
  on public.products for insert
  to authenticated
  with check (public.is_shop_owner(shop_id));

create policy "products_update_own_shop"
  on public.products for update
  to authenticated
  using (public.is_shop_owner(shop_id))
  with check (public.is_shop_owner(shop_id));

create policy "products_delete_own_shop"
  on public.products for delete
  to authenticated
  using (public.is_shop_owner(shop_id));

-- CUSTOMERS policies
create policy "customers_select_own_shop"
  on public.customers for select
  to authenticated
  using (public.is_shop_owner(shop_id));

create policy "customers_insert_own_shop"
  on public.customers for insert
  to authenticated
  with check (public.is_shop_owner(shop_id));

create policy "customers_update_own_shop"
  on public.customers for update
  to authenticated
  using (public.is_shop_owner(shop_id))
  with check (public.is_shop_owner(shop_id));

create policy "customers_delete_own_shop"
  on public.customers for delete
  to authenticated
  using (public.is_shop_owner(shop_id));

-- SALES policies
create policy "sales_select_own_shop"
  on public.sales for select
  to authenticated
  using (public.is_shop_owner(shop_id));

create policy "sales_insert_own_shop"
  on public.sales for insert
  to authenticated
  with check (
    public.is_shop_owner(shop_id)
    and (
      customer_id is null
      or exists (
        select 1 from public.customers c
        where c.id = customer_id and c.shop_id = sales.shop_id
      )
    )
  );

create policy "sales_update_own_shop"
  on public.sales for update
  to authenticated
  using (public.is_shop_owner(shop_id))
  with check (
    public.is_shop_owner(shop_id)
    and (
      customer_id is null
      or exists (
        select 1 from public.customers c
        where c.id = customer_id and c.shop_id = sales.shop_id
      )
    )
  );

create policy "sales_delete_own_shop"
  on public.sales for delete
  to authenticated
  using (public.is_shop_owner(shop_id));

-- SALE_ITEMS policies
create policy "sale_items_select_own_shop"
  on public.sale_items for select
  to authenticated
  using (public.is_shop_owner(shop_id));

create policy "sale_items_insert_own_shop"
  on public.sale_items for insert
  to authenticated
  with check (
    public.is_shop_owner(shop_id)
    and exists (
      select 1 from public.sales s
      where s.id = sale_id and s.shop_id = sale_items.shop_id
    )
  );

create policy "sale_items_update_own_shop"
  on public.sale_items for update
  to authenticated
  using (public.is_shop_owner(shop_id))
  with check (public.is_shop_owner(shop_id));

create policy "sale_items_delete_own_shop"
  on public.sale_items for delete
  to authenticated
  using (public.is_shop_owner(shop_id));

-- LEDGER_ENTRIES policies
create policy "ledger_entries_select_own_shop"
  on public.ledger_entries for select
  to authenticated
  using (public.is_shop_owner(shop_id));

create policy "ledger_entries_insert_own_shop"
  on public.ledger_entries for insert
  to authenticated
  with check (
    public.is_shop_owner(shop_id)
    and exists (
      select 1 from public.customers c
      where c.id = customer_id and c.shop_id = ledger_entries.shop_id
    )
  );

create policy "ledger_entries_update_own_shop"
  on public.ledger_entries for update
  to authenticated
  using (public.is_shop_owner(shop_id))
  with check (public.is_shop_owner(shop_id));

create policy "ledger_entries_delete_own_shop"
  on public.ledger_entries for delete
  to authenticated
  using (public.is_shop_owner(shop_id));
