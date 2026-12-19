-- Macros de réponse pour les demandes (réservées à l'Office Manager). Déjà appliquée sur la base en ligne.
create table if not exists public.request_macros (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 80),
  body text not null check (char_length(body) between 2 and 1500),
  category public.request_category,
  language text not null default 'fr' check (language in ('fr','en','es')),
  set_status public.request_status,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.request_macros enable row level security;
drop policy if exists macros_om_all on public.request_macros;
create policy macros_om_all on public.request_macros for all to authenticated
  using (public.is_office_manager()) with check (public.is_office_manager());
