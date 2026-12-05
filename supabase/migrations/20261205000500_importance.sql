-- =============================================================================
-- OhO · Lot 19 · Importance à trois niveaux
-- priority sur checklist_item (Courses, checklists des projets) et trip_activity
-- (idées des projets) : 0 Normal, 1 Important, 2 Urgent. Normal par défaut, les
-- lignes existantes le restent.
--
-- Un article coché redevient Normal : c'est l'app qui l'écrit avec la coche,
-- pour pouvoir rendre l'importance d'avant avec « Annuler ».
--
-- Push « urgent » : quand un article d'une liste de courses passe en Urgent, l'autre
-- membre est prévenu, une fois par article, sauf s'il est en train de faire ces
-- courses (il a coché dans cette liste il y a moins de 30 minutes). Clé de
-- préférence notification_pref : urgent.
--
-- Indépendante des sous-listes (parent_id / is_group) : peut passer avant ou après.
-- =============================================================================

alter table public.checklist_item
  add column priority smallint not null default 0 check (priority between 0 and 2);

alter table public.trip_activity
  add column priority smallint not null default 0 check (priority between 0 and 2);

-- -----------------------------------------------------------------------------
-- Push : « Il manque vraiment : lait ».
-- -----------------------------------------------------------------------------
create or replace function private.queue_urgent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind public.checklist_kind;
  v_actor uuid := coalesce(auth.uid(), new.updated_by, new.created_by);
  r record;
begin
  if new.priority < 2 or new.checked or new.deleted_at is not null or v_actor is null then
    return null;
  end if;
  if tg_op = 'UPDATE' and old.priority = 2 then
    return null;
  end if;
  select c.kind into v_kind from public.checklist c where c.id = new.checklist_id;
  if v_kind is distinct from 'shopping' then
    return null;
  end if;
  if not exists (
    select 1 from public.tool_activation t
    where t.household_id = new.household_id and t.tool_key = 'shopping' and t.enabled and t.deleted_at is null
  ) then
    return null;
  end if;

  for r in
    select m.user_id from public.membership m
    where m.household_id = new.household_id and m.deleted_at is null and m.user_id <> v_actor
      -- Déjà dans le magasin avec cette liste : il le voit en direct.
      and not exists (
        select 1 from public.checklist_item i
        where i.checklist_id = new.checklist_id and i.checked and i.checked_by = m.user_id
          and i.checked_at > now() - interval '30 minutes'
      )
  loop
    perform private.enqueue_push(new.household_id, r.user_id, 'urgent', v_actor, new.label, 'checklist_item', 0);
  end loop;
  return null;
end;
$$;

create trigger queue_urgent after insert or update of priority on public.checklist_item
  for each row execute function private.queue_urgent();

revoke execute on function private.queue_urgent() from public, anon, authenticated;
