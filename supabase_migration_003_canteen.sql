-- OfficeHub · Module Cantine : traiteurs, menus par traiteur et par jour,
-- commandes multi-plats (quantité + note), subvention, import IA des menus.

-- 1. Traiteurs
create table if not exists public.canteen_caterers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  whatsapp text check (whatsapp is null or whatsapp ~ '^[0-9]{8,15}$'),
  specialty text check (specialty is null or char_length(specialty) <= 120),
  is_active boolean not null default true,
  vendor_id uuid references public.vendors(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.canteen_caterers enable row level security;
create policy ccat_read on public.canteen_caterers for select to authenticated using (true);
create policy ccat_om on public.canteen_caterers for all to authenticated
  using (public.is_office_manager()) with check (public.is_office_manager());

-- 2. Plats : rattachés à un jour (canteen_menus) ET à un traiteur
alter table public.canteen_menu_items
  add column if not exists caterer_id uuid references public.canteen_caterers(id) on delete restrict,
  add column if not exists category text not null default 'plat'
    check (category in ('entree','plat','dessert','boisson','autre')),
  add column if not exists description text check (description is null or char_length(description) <= 300),
  add column if not exists is_available boolean not null default true,
  add column if not exists source text not null default 'manual' check (source in ('manual','ai')),
  add column if not exists created_at timestamptz not null default now();
alter table public.canteen_menu_items alter column caterer_id set not null;
alter table public.canteen_menu_items
  add constraint canteen_menu_items_name_len check (char_length(name) between 1 and 160);
create index if not exists canteen_menu_items_menu_idx on public.canteen_menu_items(menu_id);
create index if not exists canteen_menu_items_caterer_idx on public.canteen_menu_items(caterer_id);

-- 3. Commandes : plusieurs plats par jour, quantité et note
alter table public.meal_orders
  add column if not exists quantity integer not null default 1 check (quantity between 1 and 20),
  add column if not exists note text check (note is null or char_length(note) <= 200);
drop index if exists public.one_active_order_per_day;
create unique index if not exists one_active_line_per_item
  on public.meal_orders(user_id, item_id) where status = 'confirmed';

-- 4. Réglages : subvention et pause des commandes
alter table public.canteen_settings
  add column if not exists subsidy_xof integer not null default 500 check (subsidy_xof between 0 and 50000),
  add column if not exists orders_paused boolean not null default false,
  add column if not exists pause_message text check (pause_message is null or char_length(pause_message) <= 240);

-- 5. Historique des imports IA (photo d'origine + résultat brut)
create table if not exists public.canteen_menu_imports (
  id uuid primary key default gen_random_uuid(),
  caterer_id uuid references public.canteen_caterers(id) on delete set null,
  storage_path text,
  raw_result jsonb not null default '{}'::jsonb,
  items_saved integer not null default 0,
  created_by uuid references public.profiles(id) default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.canteen_menu_imports enable row level security;
create policy cmi_om on public.canteen_menu_imports for all to authenticated
  using (public.is_office_manager()) with check (public.is_office_manager());

-- 6. Fonctions de commande
create or replace function public.canteen_is_open(p_date date)
returns boolean language sql stable security definer set search_path = public as $$
  select not coalesce((select is_closed from canteen_menus where menu_date = p_date), false)
     and not (select orders_paused from canteen_settings where id = 1)
     and now() < ((p_date + (select cutoff_time from canteen_settings where id = 1))
                  at time zone (select timezone from canteen_settings where id = 1));
$$;

drop function if exists public.place_meal_order(uuid);
create or replace function public.place_meal_order(p_item uuid, p_quantity integer default 1, p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_date date; v_menu uuid; v_ok boolean; v_id uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 20 then raise exception 'invalid quantity'; end if;
  select m.menu_date, m.id, i.is_available into v_date, v_menu, v_ok
    from canteen_menu_items i join canteen_menus m on m.id = i.menu_id where i.id = p_item;
  if v_date is null then raise exception 'unknown item'; end if;
  if not v_ok then raise exception 'item unavailable'; end if;
  if not public.is_office_manager() and not canteen_is_open(v_date) then
    raise exception 'orders are closed';
  end if;
  insert into meal_orders (user_id, menu_id, item_id, order_date, quantity, note)
  values (auth.uid(), v_menu, p_item, v_date, p_quantity, nullif(trim(p_note), ''))
  on conflict (user_id, item_id) where status = 'confirmed'
  do update set quantity = excluded.quantity, note = excluded.note, updated_at = now()
  returning id into v_id;
  insert into meal_order_history (order_id, actor_id, action, new_item)
  values (v_id, auth.uid(), 'placed_or_changed', p_item);
  return v_id;
end $$;

-- Annulation : inchangée sur le fond, mais le gestionnaire passe outre l'heure limite
create or replace function public.cancel_meal_order(p_order uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v meal_orders;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into v from meal_orders where id = p_order and status = 'confirmed';
  if v.id is null then raise exception 'order not found'; end if;
  if public.is_office_manager() then
    update meal_orders set status = 'cancelled', updated_at = now() where id = p_order;
    insert into meal_order_history (order_id, actor_id, action, old_item) values (p_order, auth.uid(), 'admin_cancelled', v.item_id);
  else
    if v.user_id <> auth.uid() then raise exception 'forbidden'; end if;
    if not canteen_is_open(v.order_date) then raise exception 'orders are closed'; end if;
    update meal_orders set status = 'cancelled', updated_at = now() where id = p_order;
    insert into meal_order_history (order_id, actor_id, action, old_item) values (p_order, auth.uid(), 'cancelled', v.item_id);
  end if;
end $$;

-- Fermeture des fonctions aux visiteurs sans compte (alerte de sécurité ouverte)
revoke execute on function public.place_meal_order(uuid, integer, text) from public, anon;
revoke execute on function public.cancel_meal_order(uuid) from public, anon;
revoke execute on function public.admin_change_meal_order(uuid, uuid) from public, anon;
revoke execute on function public.canteen_is_open(date) from public, anon;
grant execute on function public.place_meal_order(uuid, integer, text) to authenticated;
grant execute on function public.cancel_meal_order(uuid) to authenticated;
grant execute on function public.admin_change_meal_order(uuid, uuid) to authenticated;
grant execute on function public.canteen_is_open(date) to authenticated;

-- 7. Récapitulatif par jour, traiteur et plat (droits de l'utilisateur, plus de SECURITY DEFINER)
drop view if exists public.canteen_daily_summary;
create view public.canteen_daily_summary with (security_invoker = true) as
select o.order_date,
       c.id   as caterer_id,
       c.name as caterer_name,
       c.whatsapp,
       i.id   as item_id,
       i.name as dish,
       i.category,
       i.price_xof,
       sum(o.quantity)::int               as quantity,
       sum(o.quantity * i.price_xof)::int as total_xof,
       string_agg(p.full_name
                  || case when o.quantity > 1 then ' ×' || o.quantity else '' end
                  || coalesce(' (' || o.note || ')', ''), ', ' order by p.full_name) as employees
from meal_orders o
join canteen_menu_items i on i.id = o.item_id
join canteen_caterers c on c.id = i.caterer_id
join profiles p on p.id = o.user_id
where o.status = 'confirmed'
group by o.order_date, c.id, c.name, c.whatsapp, i.id, i.name, i.category, i.price_xof;
grant select on public.canteen_daily_summary to authenticated;
revoke select on public.canteen_daily_summary from anon;

-- 8. Stockage des photos de menus (privé, gestionnaire uniquement)
insert into storage.buckets (id, name, public) values ('canteen-menus', 'canteen-menus', false)
on conflict (id) do nothing;
create policy canteen_menus_om_read on storage.objects for select to authenticated
  using (bucket_id = 'canteen-menus' and public.is_office_manager());
create policy canteen_menus_om_write on storage.objects for insert to authenticated
  with check (bucket_id = 'canteen-menus' and public.is_office_manager());
create policy canteen_menus_om_delete on storage.objects for delete to authenticated
  using (bucket_id = 'canteen-menus' and public.is_office_manager());