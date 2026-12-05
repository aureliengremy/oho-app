-- =============================================================================
-- OhO · Lot 18 · Sous-listes dans les checklists
-- Un élément de checklist peut devenir un groupe (« Valise ») qui contient ses
-- propres éléments à cocher, sur un seul niveau :
--   * checklist_item.is_group : l'élément est une sous-liste (même vide) ;
--   * checklist_item.parent_id : l'élément appartient à cette sous-liste.
-- Règles tenues par la base :
--   * le parent est un groupe de la même liste, sans parent lui-même ;
--   * un groupe ne peut pas redevenir simple tant qu'il a des éléments ;
--   * la coche du groupe suit ses éléments : cochée quand tous le sont ;
--   * supprimer (doucement) un groupe supprime ses éléments, le restaurer les
--     restaure (ceux supprimés au même instant) ;
--   * clear_checked range les éléments de premier niveau ; les éléments d'un
--     groupe rangé partent avec lui.
-- =============================================================================

alter table public.checklist_item
  add column is_group boolean not null default false,
  add column parent_id uuid;

alter table public.checklist_item
  add constraint checklist_item_household_id_id_key unique (household_id, id);

alter table public.checklist_item
  add constraint checklist_item_parent_fkey
    foreign key (household_id, parent_id)
    references public.checklist_item (household_id, id)
    on delete cascade;

alter table public.checklist_item
  add constraint checklist_item_parent_not_self check (parent_id is distinct from id),
  add constraint checklist_item_group_top_level check (not (is_group and parent_id is not null));

create index checklist_item_parent_idx
  on public.checklist_item (parent_id) where parent_id is not null and deleted_at is null;

-- -----------------------------------------------------------------------------
-- check_parent : le parent existe, est un groupe de la même liste et n'a pas de
-- parent ; un groupe qui a des éléments vivants reste un groupe.
-- -----------------------------------------------------------------------------
create or replace function private.check_parent()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_parent public.checklist_item;
begin
  if new.parent_id is not null then
    select * into v_parent from public.checklist_item p
     where p.id = new.parent_id and p.household_id = new.household_id;
    if v_parent.id is null
       or not v_parent.is_group
       or v_parent.parent_id is not null
       or v_parent.checklist_id <> new.checklist_id then
      raise exception 'parent invalide : un groupe de la même liste, sur un seul niveau'
        using errcode = '23514';
    end if;
  end if;

  if tg_op = 'UPDATE' and old.is_group and not new.is_group and exists (
    select 1 from public.checklist_item c where c.parent_id = new.id and c.deleted_at is null
  ) then
    raise exception 'ce groupe a encore des éléments' using errcode = '23514';
  end if;

  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- sync_group_checked : coche le groupe si tous ses éléments vivants le sont,
-- le décoche sinon. Un groupe vide garde sa coche.
-- -----------------------------------------------------------------------------
create or replace function private.sync_group_checked(p_parent uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_total integer;
  v_done integer;
begin
  select count(*), count(*) filter (where c.checked) into v_total, v_done
    from public.checklist_item c
   where c.parent_id = p_parent and c.deleted_at is null;
  if v_total = 0 then
    return;
  end if;
  update public.checklist_item p
     set checked = (v_done = v_total)
   where p.id = p_parent
     and p.deleted_at is null
     and p.checked is distinct from (v_done = v_total);
end;
$$;

-- -----------------------------------------------------------------------------
-- group_after_write : après l'écriture d'un élément, recalcule son groupe (et
-- l'ancien s'il a changé de groupe) ; après la suppression ou la restauration
-- d'un groupe, fait suivre ses éléments.
-- -----------------------------------------------------------------------------
create or replace function private.group_after_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.parent_id is not null then
    perform private.sync_group_checked(new.parent_id);
  end if;
  if tg_op = 'UPDATE' and old.parent_id is not null and old.parent_id is distinct from new.parent_id then
    perform private.sync_group_checked(old.parent_id);
  end if;

  if tg_op = 'UPDATE' and new.is_group then
    if old.deleted_at is null and new.deleted_at is not null then
      update public.checklist_item c
         set deleted_at = new.deleted_at
       where c.parent_id = new.id and c.deleted_at is null;
    elsif old.deleted_at is not null and new.deleted_at is null then
      update public.checklist_item c
         set deleted_at = null
       where c.parent_id = new.id and c.deleted_at = old.deleted_at;
    end if;
  end if;

  return null;
end;
$$;

-- Les BEFORE triggers s'enchaînent par ordre alphabétique :
-- catalog_learn, check_parent, stamp_checked, touch_row.
create trigger check_parent before insert or update of parent_id, is_group, checklist_id on public.checklist_item
  for each row execute function private.check_parent();

create trigger group_after_write after insert or update of checked, deleted_at, parent_id on public.checklist_item
  for each row execute function private.group_after_write();

revoke execute on function private.check_parent(), private.sync_group_checked(uuid), private.group_after_write()
  from public, anon;
-- Appelée par group_after_write avec les droits de qui écrit (la RLS s'applique).
grant execute on function private.sync_group_checked(uuid) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- clear_checked : seulement le premier niveau ; un groupe rangé emporte ses
-- éléments (group_after_write), ceux d'un groupe pas fini restent.
-- -----------------------------------------------------------------------------
create or replace function public.clear_checked(p_checklist_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_list public.checklist;
  v_count integer;
begin
  select * into v_list from public.checklist c
  where c.id = p_checklist_id and c.deleted_at is null;

  if v_list.id is null or not private.is_member(v_list.household_id) then
    raise exception 'checklist not found' using errcode = '42501';
  end if;

  perform set_config('oho.bulk', 'on', true);
  update public.checklist_item i
     set deleted_at = now()
   where i.household_id = v_list.household_id
     and i.checklist_id = v_list.id
     and i.parent_id is null
     and i.checked
     and i.deleted_at is null;
  get diagnostics v_count = row_count;
  perform set_config('oho.bulk', 'off', true);

  if v_count > 0 then
    insert into public.activity_log
      (household_id, actor_id, tool_key, action, entity_type, entity_id, entity_label, payload)
    values (
      v_list.household_id, auth.uid(),
      private.checklist_tool_key(to_jsonb(v_list)),
      'cleared', 'checklist', v_list.id, v_list.name,
      jsonb_build_object('count', v_count)
    );
  end if;

  return v_count;
end;
$$;

revoke all on function public.clear_checked(uuid) from public;
grant execute on function public.clear_checked(uuid) to authenticated, service_role;
