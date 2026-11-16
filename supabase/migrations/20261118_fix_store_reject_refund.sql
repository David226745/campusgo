-- CampusGo – fix: a store team rejecting a wallet-paid order failed with
-- "You can only change your name, faculty and phone."
--
-- The refund changes the student's wallet balance, which guard_profile_update only
-- allows inside trusted server functions. store_update_order did not mark itself as
-- trusted (cancel_order, place_order and top_up do), so the whole reject was rolled back.
--
-- Run once in the Supabase dashboard: SQL Editor → New query → paste this file → Run.
-- It can be run again safely.

create or replace function public.store_update_order(p_order_id text, p_action text)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders;
  next_status text;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found or not (public.is_admin() or coalesce(o.team = public.my_team(), false)) then
    raise exception 'Order not found.';
  end if;

  if p_action = 'approve' and o.status = 'Received' then
    next_status := 'Confirmed';
  elsif p_action = 'ready' and o.status = 'Confirmed' then
    next_status := 'Ready';
  elsif p_action = 'reject' and o.status = 'Received' then
    next_status := 'Cancelled';
  else
    raise exception 'This order is already %.', lower(o.status);
  end if;

  if next_status = 'Cancelled' then
    -- stock back (printing jobs have no stock) and refund the wallet
    update public.products p
    set stock = p.stock + x.qty
    from (
      select i ->> 'productId' as product_id, sum((i ->> 'qty')::int) as qty
      from jsonb_array_elements(o.items) i
      group by 1
    ) x
    where p.id = x.product_id;

    if o.payment = 'wallet' then
      -- trusted server change: lets the refund through guard_profile_update (this transaction only)
      perform set_config('campusgo.trusted', 'on', true);
      update public.profiles set wallet_balance = wallet_balance + o.total where id = o.user_id;
      insert into public.wallet_transactions (user_id, type, amount, label)
      values (o.user_id, 'credit', o.total, 'Refund – order ' || o.id);
    end if;
  end if;

  update public.orders
  set status = next_status,
      status_times = coalesce(status_times, '{}'::jsonb) || jsonb_build_object(next_status, now())
  where id = o.id
  returning * into o;
  return o;
end;
$$;
