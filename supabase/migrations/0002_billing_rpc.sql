-- Kirana Saathi - Phase 2 Atomic Billing & Stock Deduction RPC
-- Creates a sale, sale_items, deducts product stock, and logs udhaar ledger entry atomically.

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

  -- Verify authenticated user owns this shop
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

  -- Create parent sale row first with 0 total, updated after computing line items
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
  returning id into v_sale_id;

  -- Process each item: lock product, validate stock, insert sale_item, deduct stock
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
    'total_amount', v_total_amount,
    'payment_type', p_payment_type,
    'created_at', v_now
  );
end;
$$;

revoke all on function public.create_sale_with_stock_update(uuid, text, uuid, text, jsonb) from public;
grant execute on function public.create_sale_with_stock_update(uuid, text, uuid, text, jsonb) to authenticated;
