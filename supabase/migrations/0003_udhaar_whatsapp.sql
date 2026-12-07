-- Kirana Saathi - Phase 3: Udhaar Ledger, Public Bill Links & WhatsApp Message Log

-- ---------------------------------------------------------------------------
-- 1. Public unguessable token on sales for read-only /b/[token]
-- ---------------------------------------------------------------------------
alter table public.sales
  add column if not exists public_token text;

update public.sales
  set public_token = replace(gen_random_uuid()::text, '-', '')
where public_token is null;

alter table public.sales
  alter column public_token set default replace(gen_random_uuid()::text, '-', ''),
  alter column public_token set not null;

create unique index if not exists idx_sales_public_token
  on public.sales(public_token);

-- ---------------------------------------------------------------------------
-- 2. Normalize existing customer phones to +91XXXXXXXXXX and enforce format
-- ---------------------------------------------------------------------------
update public.customers
set phone = case
  when phone is null or trim(phone) = '' then null
  when regexp_replace(phone, '\D', '', 'g') ~ '^[0-9]{10}$'
    then '+91' || regexp_replace(phone, '\D', '', 'g')
  when regexp_replace(phone, '\D', '', 'g') ~ '^0[0-9]{10}$'
    then '+91' || substr(regexp_replace(phone, '\D', '', 'g'), 2)
  when regexp_replace(phone, '\D', '', 'g') ~ '^91[0-9]{10}$'
    then '+' || regexp_replace(phone, '\D', '', 'g')
  else null
end
where phone is not null;

alter table public.customers
  drop constraint if exists customers_phone_indian_format;

alter table public.customers
  add constraint customers_phone_indian_format
  check (phone is null or phone ~ '^\+91[0-9]{10}$');

-- ---------------------------------------------------------------------------
-- 3. Message log table (tracks WhatsApp messages per customer)
-- ---------------------------------------------------------------------------
create table if not exists public.message_log (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  sale_id uuid references public.sales(id) on delete set null,
  message_type text not null check (message_type in ('bill', 'pending_statement', 'purchased_items')),
  language text not null default 'en' check (language in ('en', 'hi')),
  channel text not null default 'whatsapp_wa_me',
  created_at timestamptz not null default now()
);

create index if not exists idx_message_log_shop_customer_created
  on public.message_log(shop_id, customer_id, created_at desc);

alter table public.message_log enable row level security;

create policy "message_log_select_own_shop"
  on public.message_log for select
  to authenticated
  using (public.is_shop_owner(shop_id));

create policy "message_log_insert_own_shop"
  on public.message_log for insert
  to authenticated
  with check (
    public.is_shop_owner(shop_id)
    and exists (
      select 1 from public.customers c
      where c.id = customer_id and c.shop_id = message_log.shop_id
    )
  );

create policy "message_log_delete_own_shop"
  on public.message_log for delete
  to authenticated
  using (public.is_shop_owner(shop_id));

-- ---------------------------------------------------------------------------
-- 4. Update create_sale_with_stock_update to return public_token
-- ---------------------------------------------------------------------------
create or replace function public.create_sale_with_stock_update(
  p_shop_id uuid,
  p_payment_type text,
  p_customer_id uuid default null,
  p_notes text default null,
  p_items jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_sale_id uuid;
  v_public_token text;
  v_now timestamptz := now();
  v_total_amount numeric(12, 2) := 0;
  v_item jsonb;
  v_product record;
  v_product_id uuid;
  v_qty numeric(12, 3);
  v_unit_price numeric(12, 2);
  v_line_total numeric(12, 2);
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1 from public.shops s
    where s.id = p_shop_id and s.owner_id = v_user_id
  ) then
    raise exception 'Unauthorized shop access';
  end if;

  if p_payment_type not in ('cash', 'udhaar') then
    raise exception 'Invalid payment type';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Bill must contain at least one item';
  end if;

  if p_payment_type = 'udhaar' and p_customer_id is null then
    raise exception 'Customer is required for Udhaar sales';
  end if;

  if p_customer_id is not null then
    if not exists (
      select 1 from public.customers c
      where c.id = p_customer_id and c.shop_id = p_shop_id
    ) then
      raise exception 'Selected customer does not belong to this shop';
    end if;
  end if;

  insert into public.sales (
    shop_id,
    customer_id,
    payment_type,
    total_amount,
    notes,
    created_at
  )
  values (
    p_shop_id,
    p_customer_id,
    p_payment_type,
    0,
    nullif(trim(coalesce(p_notes, '')), ''),
    v_now
  )
  returning id, public_token into v_sale_id, v_public_token;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_product_id := (v_item->>'product_id')::uuid;
    v_qty := (v_item->>'quantity')::numeric(12, 3);

    if v_product_id is null or v_qty is null or v_qty <= 0 then
      raise exception 'Each item must have a valid product and positive quantity';
    end if;

    select p.id, p.name, p.unit, p.sell_price, p.stock_qty
    into v_product
    from public.products p
    where p.id = v_product_id
      and p.shop_id = p_shop_id
    for update;

    if not found then
      raise exception 'Product not found in this shop';
    end if;

    if v_product.stock_qty < v_qty then
      raise exception 'Insufficient stock for % (available: % %)',
        v_product.name, v_product.stock_qty, v_product.unit;
    end if;

    if v_item ? 'unit_price' and (v_item->>'unit_price') is not null then
      v_unit_price := (v_item->>'unit_price')::numeric(12, 2);
    else
      v_unit_price := v_product.sell_price;
    end if;

    if v_unit_price < 0 then
      raise exception 'Unit price cannot be negative';
    end if;

    v_line_total := round(v_qty * v_unit_price, 2);
    v_total_amount := v_total_amount + v_line_total;

    insert into public.sale_items (
      shop_id,
      sale_id,
      product_id,
      product_name,
      unit,
      quantity,
      unit_price,
      line_total,
      created_at
    )
    values (
      p_shop_id,
      v_sale_id,
      v_product.id,
      v_product.name,
      v_product.unit,
      v_qty,
      v_unit_price,
      v_line_total,
      v_now
    );

    update public.products
    set stock_qty = stock_qty - v_qty
    where id = v_product.id;
  end loop;

  update public.sales
  set total_amount = v_total_amount
  where id = v_sale_id;

  if p_payment_type = 'udhaar' then
    insert into public.ledger_entries (
      shop_id,
      customer_id,
      sale_id,
      entry_type,
      amount,
      note,
      created_at
    )
    values (
      p_shop_id,
      p_customer_id,
      v_sale_id,
      'credit_given',
      v_total_amount,
      coalesce(nullif(trim(coalesce(p_notes, '')), ''), 'Bill credit'),
      v_now
    );
  end if;

  return jsonb_build_object(
    'sale_id', v_sale_id,
    'public_token', v_public_token,
    'total_amount', v_total_amount,
    'payment_type', p_payment_type,
    'created_at', v_now
  );
end;
$$;

revoke all on function public.create_sale_with_stock_update(uuid, text, uuid, text, jsonb) from public;
grant execute on function public.create_sale_with_stock_update(uuid, text, uuid, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Isolated public read-only bill lookup by unguessable token
-- Exposes ONLY that single itemised bill (no customer/ledger/other shop data).
-- ---------------------------------------------------------------------------
create or replace function public.get_public_bill_by_token(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_sale record;
  v_items jsonb;
begin
  if p_token is null or char_length(trim(p_token)) < 16 then
    return null;
  end if;

  select
    s.id,
    s.payment_type,
    s.total_amount,
    s.created_at,
    sh.name as shop_name,
    sh.city as shop_city,
    sh.phone as shop_phone
  into v_sale
  from public.sales s
  join public.shops sh on sh.id = s.shop_id
  where s.public_token = trim(p_token)
  limit 1;

  if not found then
    return null;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'product_name', si.product_name,
        'unit', si.unit,
        'quantity', si.quantity,
        'unit_price', si.unit_price,
        'line_total', si.line_total
      )
      order by si.created_at asc, si.id asc
    ),
    '[]'::jsonb
  )
  into v_items
  from public.sale_items si
  where si.sale_id = v_sale.id;

  return jsonb_build_object(
    'bill_id', v_sale.id,
    'shop_name', v_sale.shop_name,
    'shop_city', v_sale.shop_city,
    'shop_phone', v_sale.shop_phone,
    'payment_type', v_sale.payment_type,
    'total_amount', v_sale.total_amount,
    'created_at', v_sale.created_at,
    'items', v_items
  );
end;
$$;

revoke all on function public.get_public_bill_by_token(text) from public;
grant execute on function public.get_public_bill_by_token(text) to anon, authenticated;
