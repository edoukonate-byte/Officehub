-- =====================================================================
-- OfficeHub : schéma PostgreSQL / Supabase (modules 1 à 7)
-- Devise : XOF (entiers, pas de décimales). Fuseau : Africa/Dakar.
-- Exécuter dans l'ordre. Chaque section = une migration possible.
-- =====================================================================

create extension if not exists btree_gist;   -- anti-chevauchement des réservations
create extension if not exists pgcrypto;

-- ---------- 0. Types ------------------------------------------------
create type request_category as enum ('facilities','it_support','supplies','cleaning','security','events','workplace_assistance','other');
create type request_status    as enum ('new','in_progress','waiting','resolved','closed');
create type request_priority  as enum ('low','medium','high','urgent');
create type equipment_state   as enum ('operational','faulty','in_repair','retired');
create type order_status      as enum ('confirmed','cancelled');
create type po_status         as enum ('draft','ordered','partially_delivered','delivered','cancelled');

-- ---------- 1. Fondations : rôles, départements, profils ------------
create table roles (
  id   smallint primary key,
  code text unique not null check (code in ('employee','office_manager'))
);
insert into roles values (1,'employee'),(2,'office_manager');

create table departments (
  id   uuid primary key default gen_random_uuid(),
  name text unique not null
);

create table profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  full_name     text not null,
  email         text not null,
  role_id       smallint not null default 1 references roles(id),
  department_id uuid references departments(id),
  is_active     boolean not null default true,
  created_at    timestamptz not null default now()
);

-- Helpers RLS (security definer pour éviter la récursion)
create or replace function public.is_office_manager() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles p join roles r on r.id = p.role_id
                 where p.id = auth.uid() and r.code = 'office_manager' and p.is_active);
$$;

-- Empêche un employé de s'auto-promouvoir
create or replace function public.protect_profile_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role_id <> old.role_id and not public.is_office_manager() then
    raise exception 'role change not allowed';
  end if;
  return new;
end $$;
create trigger trg_protect_role before update on profiles
  for each row execute function public.protect_profile_role();

-- Création automatique du profil à l'inscription
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email), new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- 2. MODULE 1 : Requests ----------------------------------
-- Aucune colonne d'attribution automatique. 'contacted_note' = suivi interne manuel.
create table workplace_requests (
  id            uuid primary key default gen_random_uuid(),
  ref           bigint generated always as identity,
  requester_id  uuid not null references profiles(id),
  category      request_category not null,
  title         text not null check (char_length(title) between 3 and 150),
  description   text not null,
  priority      request_priority not null default 'medium',
  status        request_status  not null default 'new',
  due_date      date,
  equipment_id  uuid,                       -- FK ajoutée après la table equipment
  contacted_note text,                      -- ex : "Technicien clim appelé le 12/11" (manuel)
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  resolved_at   timestamptz,
  closed_at     timestamptz
);
create index on workplace_requests (requester_id);
create index on workplace_requests (status, priority);
create index on workplace_requests (created_at desc);

create table request_comments (
  id          uuid primary key default gen_random_uuid(),
  request_id  uuid not null references workplace_requests(id) on delete cascade,
  author_id   uuid not null references profiles(id),
  body        text not null,
  is_internal boolean not null default false,   -- notes internes OM, invisibles au collaborateur
  created_at  timestamptz not null default now(),
  check (not is_internal or public.is_office_manager() is not null)
);
create index on request_comments (request_id);

create table request_attachments (
  id          uuid primary key default gen_random_uuid(),
  request_id  uuid not null references workplace_requests(id) on delete cascade,
  storage_path text not null,
  file_name   text not null,
  uploaded_by uuid not null references profiles(id),
  created_at  timestamptz not null default now()
);

create table request_history (
  id         uuid primary key default gen_random_uuid(),
  request_id uuid not null references workplace_requests(id) on delete cascade,
  actor_id   uuid references profiles(id),
  field      text not null,
  old_value  text,
  new_value  text,
  created_at timestamptz not null default now()
);
create index on request_history (request_id, created_at);

-- Historique + dates de résolution/clôture automatiques (traçabilité, pas d'attribution)
create or replace function public.log_request_changes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if new.status is distinct from old.status then
    insert into request_history (request_id, actor_id, field, old_value, new_value)
    values (old.id, auth.uid(), 'status', old.status::text, new.status::text);
    if new.status = 'resolved' then new.resolved_at := now(); end if;
    if new.status = 'closed'   then new.closed_at   := now(); end if;
  end if;
  if new.priority is distinct from old.priority then
    insert into request_history (request_id, actor_id, field, old_value, new_value)
    values (old.id, auth.uid(), 'priority', old.priority::text, new.priority::text);
  end if;
  if new.due_date is distinct from old.due_date then
    insert into request_history (request_id, actor_id, field, old_value, new_value)
    values (old.id, auth.uid(), 'due_date', old.due_date::text, new.due_date::text);
  end if;
  return new;
end $$;
create trigger trg_request_changes before update on workplace_requests
  for each row execute function public.log_request_changes();

-- ---------- 3. MODULE 2 : Facilities --------------------------------
create table vendors (
  id        uuid primary key default gen_random_uuid(),
  name      text not null,
  contact   text,
  phone     text,
  email     text,
  notes     text,
  created_at timestamptz not null default now()
);

create table vendor_contracts (
  id         uuid primary key default gen_random_uuid(),
  vendor_id  uuid not null references vendors(id),
  title      text not null,
  start_date date not null,
  end_date   date not null,
  amount_xof bigint check (amount_xof >= 0),
  document_path text,
  check (end_date >= start_date)
);
create index on vendor_contracts (end_date);   -- alertes de renouvellement

create table equipment (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  category      text not null,
  location      text,
  state         equipment_state not null default 'operational',
  acquired_on   date,
  warranty_end  date,
  vendor_id     uuid references vendors(id),
  next_maintenance_on date,
  document_path text,
  created_at    timestamptz not null default now()
);
create index on equipment (state);
create index on equipment (next_maintenance_on);

alter table workplace_requests
  add constraint fk_req_equipment foreign key (equipment_id) references equipment(id) on delete set null;

create table maintenance_records (
  id           uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references equipment(id) on delete cascade,
  request_id   uuid references workplace_requests(id) on delete set null,
  vendor_id    uuid references vendors(id),
  performed_on date not null,
  description  text not null,
  cost_xof     bigint check (cost_xof >= 0),
  invoice_path text,
  created_by   uuid references profiles(id)
);
create index on maintenance_records (equipment_id, performed_on desc);

-- ---------- 4. MODULE 3 : Rooms & Workplace -------------------------
create table rooms (
  id         uuid primary key default gen_random_uuid(),
  name       text unique not null,
  capacity   int not null check (capacity > 0),
  equipment  text[] not null default '{}',
  is_active  boolean not null default true
);

create table room_bookings (
  id          uuid primary key default gen_random_uuid(),
  room_id     uuid not null references rooms(id),
  booked_by   uuid not null references profiles(id),   -- le collaborateur concerné
  created_by  uuid not null references profiles(id),   -- peut être l'OM
  title       text not null,
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  status      text not null default 'confirmed' check (status in ('confirmed','cancelled')),
  is_event    boolean not null default false,
  created_at  timestamptz not null default now(),
  check (ends_at > starts_at),
  -- Anti-double réservation garanti par la base, même en cas de requêtes simultanées
  constraint no_overlap exclude using gist
    (room_id with =, tstzrange(starts_at, ends_at) with &&) where (status = 'confirmed')
);
create index on room_bookings (booked_by, starts_at);

create table workplace_spaces (
  id        uuid primary key default gen_random_uuid(),
  name      text not null,
  zone      text,
  is_available boolean not null default true
);

-- ---------- 5. MODULE 4 : Inventory, Procurement, Budget ------------
create table inventory_items (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  category    text not null,
  quantity    int not null default 0 check (quantity >= 0),
  min_quantity int not null default 0 check (min_quantity >= 0)
);

create table inventory_transactions (
  id        uuid primary key default gen_random_uuid(),
  item_id   uuid not null references inventory_items(id),
  delta     int not null check (delta <> 0),   -- + entrée, - sortie
  reason    text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

create or replace function public.apply_inventory_tx() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update inventory_items set quantity = quantity + new.delta where id = new.item_id;  -- check >= 0 bloque les sorties excessives
  return new;
end $$;
create trigger trg_inventory_tx after insert on inventory_transactions
  for each row execute function public.apply_inventory_tx();

create table purchase_requests (
  id          uuid primary key default gen_random_uuid(),
  description text not null,
  estimated_xof bigint check (estimated_xof >= 0),
  status      text not null default 'draft' check (status in ('draft','quoted','approved','rejected')),
  quote_path  text,
  created_by  uuid references profiles(id),
  created_at  timestamptz not null default now()
);

create table purchase_orders (
  id          uuid primary key default gen_random_uuid(),
  request_id  uuid references purchase_requests(id),
  vendor_id   uuid not null references vendors(id),
  amount_xof  bigint not null check (amount_xof >= 0),
  status      po_status not null default 'draft',
  ordered_on  date,
  expected_on date,
  delivered_on date,
  invoice_path text
);

create table budgets (
  id          uuid primary key default gen_random_uuid(),
  year        int not null,
  month       int check (month between 1 and 12),   -- null = budget annuel
  category    text not null,
  planned_xof bigint not null check (planned_xof >= 0),
  unique (year, month, category)
);

create table expenses (
  id          uuid primary key default gen_random_uuid(),
  spent_on    date not null,
  category    text not null,
  vendor_id   uuid references vendors(id),
  order_id    uuid references purchase_orders(id),
  amount_xof  bigint not null check (amount_xof >= 0),
  is_committed boolean not null default false,   -- engagée vs réalisée
  note        text
);
create index on expenses (spent_on, category);

-- ---------- 6. MODULE 5 : People Ops --------------------------------
create table employees (
  id            uuid primary key default gen_random_uuid(),
  profile_id    uuid unique references profiles(id),
  full_name     text not null,
  job_title     text,
  department_id uuid references departments(id),
  start_date    date,
  end_date      date
);

create table onboarding_records (
  id          uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  kind        text not null check (kind in ('onboarding','offboarding')),
  target_date date not null,
  notes       text,
  completed_at timestamptz
);

create table onboarding_checklists (
  id         uuid primary key default gen_random_uuid(),
  record_id  uuid not null references onboarding_records(id) on delete cascade,
  label      text not null,                -- checklist personnalisable
  position   int not null default 0,
  is_done    boolean not null default false,
  done_at    timestamptz
);

-- offboarding_records : vue sur onboarding_records (kind = 'offboarding') pour rester simple
create view offboarding_records as select * from onboarding_records where kind = 'offboarding';

create table notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles(id) on delete cascade,
  title      text not null,
  body       text,
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- 7. MODULE 7 : Canteen -----------------------------------
create table canteen_settings (
  id             smallint primary key default 1 check (id = 1),   -- ligne unique
  cutoff_time    time not null default '10:00',
  timezone       text not null default 'Africa/Dakar'
);
insert into canteen_settings default values;

create table canteen_menus (
  id        uuid primary key default gen_random_uuid(),
  menu_date date unique not null,
  is_closed boolean not null default false,      -- clôture manuelle par l'OM
  closed_at timestamptz
);

create table canteen_menu_items (
  id        uuid primary key default gen_random_uuid(),
  menu_id   uuid not null references canteen_menus(id) on delete cascade,
  name      text not null,
  price_xof int not null check (price_xof >= 0)
);

create table meal_orders (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles(id),
  menu_id     uuid not null references canteen_menus(id),
  item_id     uuid not null references canteen_menu_items(id),
  order_date  date not null,
  status      order_status not null default 'confirmed',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
-- Une seule commande ACTIVE par collaborateur et par jour (anti-doublons simultanés)
create unique index one_active_order_per_day on meal_orders (user_id, order_date) where status = 'confirmed';
create index on meal_orders (order_date, status);

create table meal_order_history (
  id        uuid primary key default gen_random_uuid(),
  order_id  uuid not null references meal_orders(id) on delete cascade,
  actor_id  uuid references profiles(id),
  action    text not null,                -- created / changed / cancelled / admin_changed / admin_cancelled
  old_item  uuid,
  new_item  uuid,
  created_at timestamptz not null default now()
);

-- La commande est-elle encore ouverte ? (heure limite + clôture manuelle, fuseau du bureau)
create or replace function public.canteen_is_open(p_date date) returns boolean
language sql stable security definer set search_path = public as $$
  select not coalesce((select is_closed from canteen_menus where menu_date = p_date), false)
     and now() < ((p_date + (select cutoff_time from canteen_settings))
                  at time zone (select timezone from canteen_settings));
$$;

-- Fonctions serveur : seule porte d'entrée pour commander / modifier / annuler
create or replace function public.place_meal_order(p_item uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_date date; v_menu uuid; v_id uuid;
begin
  select m.menu_date, m.id into v_date, v_menu
  from canteen_menu_items i join canteen_menus m on m.id = i.menu_id where i.id = p_item;
  if v_date is null then raise exception 'unknown item'; end if;
  if not canteen_is_open(v_date) then raise exception 'orders are closed'; end if;

  insert into meal_orders (user_id, menu_id, item_id, order_date)
  values (auth.uid(), v_menu, p_item, v_date)
  on conflict (user_id, order_date) where status = 'confirmed'
  do update set item_id = excluded.item_id, updated_at = now()
  returning id into v_id;

  insert into meal_order_history (order_id, actor_id, action, new_item) values (v_id, auth.uid(), 'placed_or_changed', p_item);
  return v_id;
end $$;

create or replace function public.cancel_meal_order(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v meal_orders;
begin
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

-- Modification exceptionnelle (OM uniquement, même après clôture)
create or replace function public.admin_change_meal_order(p_order uuid, p_item uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v meal_orders;
begin
  if not public.is_office_manager() then raise exception 'forbidden'; end if;
  select * into v from meal_orders where id = p_order and status = 'confirmed';
  if v.id is null then raise exception 'order not found'; end if;
  update meal_orders set item_id = p_item, updated_at = now() where id = p_order;
  insert into meal_order_history (order_id, actor_id, action, old_item, new_item)
  values (p_order, auth.uid(), 'admin_changed', v.item_id, p_item);
end $$;

-- Récapitulatif quotidien (base de l'export .xlsx et du dashboard)
create or replace view canteen_daily_summary as
select o.order_date, i.name as dish, i.price_xof,
       count(*) as quantity, count(*) * i.price_xof as total_xof,
       string_agg(p.full_name, ', ' order by p.full_name) as employees
from meal_orders o
join canteen_menu_items i on i.id = o.item_id
join profiles p on p.id = o.user_id
where o.status = 'confirmed'
group by o.order_date, i.id, i.name, i.price_xof;

-- ---------- 8. RLS --------------------------------------------------
do $$ declare t text; begin
  for t in select unnest(array[
    'profiles','departments','workplace_requests','request_comments','request_attachments','request_history',
    'rooms','room_bookings','workplace_spaces','equipment','maintenance_records','vendors','vendor_contracts',
    'inventory_items','inventory_transactions','purchase_requests','purchase_orders','expenses','budgets',
    'employees','onboarding_records','onboarding_checklists','notifications',
    'canteen_settings','canteen_menus','canteen_menu_items','meal_orders','meal_order_history'])
  loop execute format('alter table %I enable row level security', t); end loop;
end $$;

-- Profils : chacun voit le sien, l'OM voit tout
create policy profiles_select on profiles for select using (id = auth.uid() or public.is_office_manager());
create policy profiles_update on profiles for update using (id = auth.uid() or public.is_office_manager());
create policy departments_read on departments for select using (auth.uid() is not null);
create policy departments_om   on departments for all using (public.is_office_manager());

-- Requests : le collaborateur ne voit que les siennes
create policy req_select on workplace_requests for select using (requester_id = auth.uid() or public.is_office_manager());
create policy req_insert on workplace_requests for insert with check (requester_id = auth.uid());
create policy req_update on workplace_requests for update using (public.is_office_manager());
create policy com_select on request_comments for select using (
  public.is_office_manager() or (not is_internal and exists
    (select 1 from workplace_requests r where r.id = request_id and r.requester_id = auth.uid())));
create policy com_insert on request_comments for insert with check (
  author_id = auth.uid() and (public.is_office_manager() or (not is_internal and exists
    (select 1 from workplace_requests r where r.id = request_id and r.requester_id = auth.uid()))));
create policy att_select on request_attachments for select using (
  public.is_office_manager() or exists (select 1 from workplace_requests r where r.id = request_id and r.requester_id = auth.uid()));
create policy att_insert on request_attachments for insert with check (
  uploaded_by = auth.uid() and (public.is_office_manager() or exists
    (select 1 from workplace_requests r where r.id = request_id and r.requester_id = auth.uid())));
create policy hist_select on request_history for select using (
  public.is_office_manager() or exists (select 1 from workplace_requests r where r.id = request_id and r.requester_id = auth.uid()));

-- Salles : lecture pour tous, réservations propres, OM total
create policy rooms_read on rooms for select using (auth.uid() is not null);
create policy rooms_om   on rooms for all using (public.is_office_manager());
create policy book_read  on room_bookings for select using (auth.uid() is not null);   -- nécessaire pour afficher les créneaux occupés
create policy book_ins   on room_bookings for insert with check (
  public.is_office_manager() or (booked_by = auth.uid() and created_by = auth.uid()));
create policy book_upd   on room_bookings for update using (public.is_office_manager() or booked_by = auth.uid());
create policy spaces_read on workplace_spaces for select using (auth.uid() is not null);
create policy spaces_om   on workplace_spaces for all using (public.is_office_manager());

-- Tables strictement OM (facilities, achats, finances, RH, stocks)
do $$ declare t text; begin
  for t in select unnest(array['equipment','maintenance_records','vendors','vendor_contracts',
    'inventory_items','inventory_transactions','purchase_requests','purchase_orders','expenses','budgets',
    'employees','onboarding_records','onboarding_checklists'])
  loop execute format('create policy %I on %I for all using (public.is_office_manager()) with check (public.is_office_manager())', t||'_om', t); end loop;
end $$;
-- Le collaborateur peut seulement lire le nom/emplacement de l'équipement qu'il signale (via vue dédiée, à ajouter si besoin)

create policy notif_own on notifications for select using (user_id = auth.uid());
create policy notif_upd on notifications for update using (user_id = auth.uid());

-- Canteen
create policy cs_read  on canteen_settings   for select using (auth.uid() is not null);
create policy cs_om    on canteen_settings   for all using (public.is_office_manager());
create policy cm_read  on canteen_menus      for select using (auth.uid() is not null);
create policy cm_om    on canteen_menus      for all using (public.is_office_manager());
create policy ci_read  on canteen_menu_items for select using (auth.uid() is not null);
create policy ci_om    on canteen_menu_items for all using (public.is_office_manager());
-- Commandes : lecture des siennes ; AUCUNE écriture directe, tout passe par les fonctions serveur
create policy mo_select on meal_orders for select using (user_id = auth.uid() or public.is_office_manager());
create policy moh_select on meal_order_history for select using (public.is_office_manager());
revoke insert, update, delete on meal_orders from authenticated;
grant execute on function place_meal_order(uuid), cancel_meal_order(uuid), admin_change_meal_order(uuid, uuid) to authenticated;

-- ---------- 9. Storage (à créer dans Supabase) ----------------------
-- Buckets privés : request-files, equipment-docs, invoices.
-- Politiques : request-files = propriétaire de la demande + OM ; equipment-docs et invoices = OM uniquement.
