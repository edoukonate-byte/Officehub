-- Migration 002 : Storage + vue limitée des équipements pour les collaborateurs
insert into storage.buckets (id, name, public) values
  ('request-files','request-files',false), ('equipment-docs','equipment-docs',false), ('invoices','invoices',false)
on conflict (id) do nothing;

-- request-files : dossier = id de la demande ; propriétaire de la demande ou Office Manager
create policy rf_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'request-files' and (public.is_office_manager() or exists (
    select 1 from public.workplace_requests r where r.id::text = (storage.foldername(name))[1] and r.requester_id = auth.uid())));
create policy rf_select on storage.objects for select to authenticated using (
  bucket_id = 'request-files' and (public.is_office_manager() or exists (
    select 1 from public.workplace_requests r where r.id::text = (storage.foldername(name))[1] and r.requester_id = auth.uid())));
-- documents d'équipement et factures : Office Manager uniquement
create policy om_docs_all on storage.objects for all to authenticated
  using (bucket_id in ('equipment-docs','invoices') and public.is_office_manager())
  with check (bucket_id in ('equipment-docs','invoices') and public.is_office_manager());

-- Vue limitée (nom + emplacement) ; s'exécute avec les droits du propriétaire, donc contourne la RLS volontairement
create view public.equipment_basic as select id, name, location from public.equipment;
grant select on public.equipment_basic to authenticated;

-- Correctif : lecture de la table roles (sinon l'application ne peut pas lire le rôle de l'utilisateur)
create policy roles_read on public.roles for select to authenticated using (true);
