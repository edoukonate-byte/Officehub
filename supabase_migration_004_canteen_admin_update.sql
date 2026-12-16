-- Migration 004 (déjà appliquée) : modification exceptionnelle d'une commande par l'Office Manager.
alter table public.meal_order_history add column if not exists old_quantity integer, add column if not exists new_quantity integer;

create or replace function public.admin_update_meal_order(p_order uuid, p_item uuid, p_quantity integer, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v meal_orders; v_date date;
begin
  if not public.is_office_manager() then raise exception 'forbidden'; end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 20 then raise exception 'invalid quantity'; end if;
  select * into v from meal_orders where id = p_order and status = 'confirmed';
  if v.id is null then raise exception 'order not found'; end if;
  select m.menu_date into v_date from canteen_menu_items i join canteen_menus m on m.id = i.menu_id where i.id = p_item;
  if v_date is distinct from v.order_date then raise exception 'dish must belong to the same day'; end if;
  if exists (select 1 from meal_orders where user_id = v.user_id and item_id = p_item and status = 'confirmed' and id <> p_order) then
    raise exception 'this employee already has this dish';
  end if;
  update meal_orders set item_id = p_item, quantity = p_quantity, note = nullif(trim(p_note), ''), updated_at = now() where id = p_order;
  insert into meal_order_history (order_id, actor_id, action, old_item, new_item, old_quantity, new_quantity)
  values (p_order, auth.uid(), 'admin_changed', v.item_id, p_item, v.quantity, p_quantity);
end $$;

revoke execute on function public.admin_update_meal_order(uuid, uuid, integer, text) from public, anon;
grant execute on function public.admin_update_meal_order(uuid, uuid, integer, text) to authenticated;
