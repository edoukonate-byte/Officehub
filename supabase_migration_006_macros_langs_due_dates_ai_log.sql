-- Déjà appliquée sur la base en ligne.
-- 1) Macros EN/ES : voir la table request_macros (14 macros de départ supplémentaires, une par titre et par langue).
-- 2) Échéance automatique selon la priorité : urgente 1 j, haute 3 j, moyenne 7 j, basse 14 j (modifiable à la main).
create or replace function public.default_due_days(p public.request_priority) returns int
language sql immutable as $$ select case p when 'urgent' then 1 when 'high' then 3 when 'medium' then 7 else 14 end $$;

create or replace function public.apply_default_due_date() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.due_date is null then
      new.due_date := (new.created_at at time zone 'Africa/Dakar')::date + public.default_due_days(new.priority);
    end if;
  elsif new.priority is distinct from old.priority and new.due_date is not distinct from old.due_date then
    if old.due_date is null or old.due_date = (old.created_at at time zone 'Africa/Dakar')::date + public.default_due_days(old.priority) then
      new.due_date := (old.created_at at time zone 'Africa/Dakar')::date + public.default_due_days(new.priority);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_a_default_due on public.workplace_requests;
create trigger trg_a_default_due before insert or update of priority on public.workplace_requests
for each row execute function public.apply_default_due_date();

-- 3) Historique : changements de catégorie + trace des actions de l'IA (validées par l'Office Manager)
create or replace function public.log_ai_triage(p_request uuid, p_action text, p_detail text default null) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_office_manager() then raise exception 'forbidden'; end if;
  if p_action not in ('applied_triage','used_draft','dismissed') then raise exception 'bad_action'; end if;
  insert into request_history (request_id, actor_id, field, old_value, new_value)
  values (p_request, auth.uid(), 'ai_triage', p_action, left(p_detail, 120));
end $$;
revoke all on function public.log_ai_triage(uuid, text, text) from public, anon;
grant execute on function public.log_ai_triage(uuid, text, text) to authenticated;
-- (log_request_changes() complétée pour journaliser aussi la catégorie.)
