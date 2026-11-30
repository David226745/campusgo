-- CampusGo – a courier only sees the ready orders of his delivery area
--
-- Before, staff_assignments.delivery_zones only filtered the notifications: the courier
-- still saw (and could accept) ready orders for every building.
-- Now the same rule is used everywhere:
--   * the "Couriers see open and own deliveries" read rule: a ready order that nobody took
--     yet is visible only if its building is in the courier's area (empty area = all buildings)
--   * courier_update_order('accept') refuses an order outside the area
-- A courier still sees his own deliveries, whatever the building.
--
-- Run once in the Supabase dashboard: SQL Editor → New query → paste this file → Run.

-- true when the building (name stored in the order, e.g. "Building D") is in the signed-in
-- courier's delivery area, or when the courier has no area (= every building)
create or replace function public.in_my_delivery_area(p_building text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select cardinality(s.delivery_zones) = 0
            or exists (select 1 from public.buildings b where b.name = p_building and b.id = any (s.delivery_zones))
       from public.staff_assignments s
      where s.user_id = auth.uid() and s.kind = 'courier'),
    false);
$$;
revoke all on function public.in_my_delivery_area(text) from public, anon;
grant execute on function public.in_my_delivery_area(text) to authenticated;

drop policy if exists "Couriers see open and own deliveries" on public.orders;
create policy "Couriers see open and own deliveries" on public.orders for select to authenticated
using (
  (select public.is_courier())
  and (
    (status = 'Ready' and courier_id is null and public.in_my_delivery_area(building))
    or courier_id = (select auth.uid())
  )
);

create or replace function public.courier_update_order(p_order_id text, p_action text)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders;
  me public.profiles;
  next_status text;
begin
  if not public.is_courier() then raise exception 'Only a courier can do this.'; end if;
  select * into me from public.profiles where id = auth.uid();

  -- "for update": two couriers accepting the same order at once -> only the first one gets it
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found.'; end if;

  if p_action = 'accept' then
    if o.courier_id is not null then
      raise exception 'Another courier already took this order.';
    elsif o.status <> 'Ready' then
      raise exception 'This order is not ready for pick-up.';
    elsif not public.in_my_delivery_area(o.building) then
      raise exception 'This order is outside your delivery area.';
    end if;
    update public.orders
    set status = 'Assigned',
        courier_id = me.id,
        courier = me.full_name,
        courier_phone = me.phone,
        status_times = coalesce(status_times, '{}'::jsonb) || jsonb_build_object('Assigned', now())
    where id = o.id
    returning * into o;
    return o;
  end if;

  if o.courier_id is distinct from me.id then raise exception 'Order not found.'; end if;
  if p_action = 'pickup' and o.status = 'Assigned' then
    next_status := 'On the way';
  elsif p_action = 'deliver' and o.status = 'On the way' then
    next_status := 'Delivered';
  else
    raise exception 'This order is already %.', lower(o.status);
  end if;

  update public.orders
  set status = next_status,
      status_times = coalesce(status_times, '{}'::jsonb) || jsonb_build_object(next_status, now())
  where id = o.id
  returning * into o;
  return o;
end;
$$;
