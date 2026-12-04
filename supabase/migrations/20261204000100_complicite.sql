-- =============================================================================
-- OhO · Lot 17 · Complicité
-- Quatre petites attentions entre les deux membres de l'espace :
--   1. activity_reaction : dire merci pour une action de l'autre (fil d'activité) ;
--   2. nudge : un clin d'œil, quatre signes fixes, sans texte libre ;
--   3. household.together_since : « Ensemble depuis… » et les jours de fête ;
--   4. « Auriane fait les courses » : un push au premier cochage d'une session.
--
-- Les pushs passent par push_digest comme les ajouts (lot 10), sous de nouvelles
-- clés de préférence dans notification_pref : thanks, nudge, together, shopping_run.
-- Ni les mercis ni les clins d'œil n'entrent dans activity_log : ce sont des
-- gestes entre vous deux, pas des changements de contenu.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- enqueue_push : met un push en file pour une personne, si elle a un appareil et
-- n'a pas coupé cette clé. Même regroupement que queue_push (un résumé ouvert
-- par personne et par clé). p_minutes : fenêtre par défaut sans préférence.
-- -----------------------------------------------------------------------------
create or replace function private.enqueue_push(
  p_household uuid,
  p_user uuid,
  p_key text,
  p_actor uuid,
  p_label text,
  p_entity_type text,
  p_minutes integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pref record;
begin
  if not exists (select 1 from public.push_subscription s where s.user_id = p_user) then
    return;
  end if;
  select p.enabled, p.digest_minutes into v_pref
  from public.notification_pref p
  where p.household_id = p_household and p.user_id = p_user and p.tool_key = p_key;
  if found and not v_pref.enabled then
    return;
  end if;

  insert into public.push_digest as d
    (household_id, user_id, tool_key, item_count, actor_ids, labels, entity_types, due_at)
  values (
    p_household, p_user, p_key, 1,
    case when p_actor is null then '{}'::uuid[] else array[p_actor] end,
    case when p_label is null then '{}'::text[] else array[left(p_label, 80)] end,
    array[p_entity_type],
    now() + make_interval(mins => coalesce(v_pref.digest_minutes, p_minutes))
  )
  on conflict (user_id, tool_key) where sent_at is null do update set
    item_count = d.item_count + 1,
    actor_ids = case when p_actor is null or p_actor = any (d.actor_ids) then d.actor_ids else d.actor_ids || p_actor end,
    labels = case when p_label is null or cardinality(d.labels) >= 5 then d.labels else d.labels || left(p_label, 80) end;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. activity_reaction : un merci par personne et par ligne du journal.
-- -----------------------------------------------------------------------------
create table public.activity_reaction (
  id uuid primary key default private.uuid_generate_v7(),
  household_id uuid not null references public.household (id) on delete cascade,
  activity_id uuid not null references public.activity_log (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profile (id) on delete cascade,
  kind text not null default 'thanks' check (kind = 'thanks'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create unique index activity_reaction_one_key on public.activity_reaction (activity_id, user_id) where deleted_at is null;
create index activity_reaction_household_id_idx on public.activity_reaction (household_id, created_at desc);
create index activity_reaction_user_id_idx on public.activity_reaction (user_id);

-- Garde-fous : la ligne est de l'espace, et d'un autre membre que soi.
-- Ensuite seul deleted_at change (retirer, remettre).
create or replace function private.check_reaction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entry record;
begin
  if tg_op = 'UPDATE' then
    if new.activity_id is distinct from old.activity_id or new.user_id is distinct from old.user_id
       or new.household_id is distinct from old.household_id or new.kind is distinct from old.kind then
      raise exception 'un merci ne change que deleted_at' using errcode = '42501';
    end if;
    new.created_at := old.created_at;
    new.updated_at := now();
    return new;
  end if;
  select a.household_id, a.actor_id into v_entry from public.activity_log a where a.id = new.activity_id;
  if v_entry.household_id is distinct from new.household_id then
    raise exception 'ligne d''un autre espace' using errcode = '42501';
  end if;
  if v_entry.actor_id is null or v_entry.actor_id = new.user_id then
    raise exception 'on ne se remercie pas soi-même' using errcode = '23514';
  end if;
  new.created_at := now();
  new.updated_at := now();
  return new;
end;
$$;

create trigger check_reaction before insert or update on public.activity_reaction
  for each row execute function private.check_reaction();

-- Le merci part vers l'auteur de la ligne, avec le libellé de la ligne.
create or replace function private.queue_thanks()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entry record;
begin
  if tg_op = 'UPDATE' and not (old.deleted_at is not null and new.deleted_at is null) then
    return null;
  end if;
  select a.actor_id, a.entity_label into v_entry from public.activity_log a where a.id = new.activity_id;
  perform private.enqueue_push(new.household_id, v_entry.actor_id, 'thanks', new.user_id, v_entry.entity_label, 'activity_reaction', 5);
  return null;
end;
$$;

create trigger queue_thanks after insert or update of deleted_at on public.activity_reaction
  for each row execute function private.queue_thanks();

-- -----------------------------------------------------------------------------
-- 2. nudge : un clin d'œil d'un membre à l'autre.
-- -----------------------------------------------------------------------------
create table public.nudge (
  id uuid primary key default private.uuid_generate_v7(),
  household_id uuid not null,
  from_user uuid not null default auth.uid(),
  to_user uuid not null,
  sign text not null check (sign in ('thinking', 'good_day', 'coming', 'hug')),
  seen_at timestamptz,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (from_user <> to_user),
  foreign key (household_id, from_user) references public.membership (household_id, user_id) on delete cascade,
  foreign key (household_id, to_user) references public.membership (household_id, user_id) on delete cascade
);

create index nudge_to_user_idx on public.nudge (to_user, created_at desc);
create index nudge_from_user_idx on public.nudge (from_user, created_at desc);
create index nudge_household_id_idx on public.nudge (household_id);

-- Au plus un signe par minute et par personne ; ensuite seul seen_at change.
create or replace function private.check_nudge()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.from_user is distinct from old.from_user or new.to_user is distinct from old.to_user
       or new.household_id is distinct from old.household_id or new.sign is distinct from old.sign
       or new.created_at is distinct from old.created_at then
      raise exception 'un clin d''œil ne change que seen_at' using errcode = '42501';
    end if;
    return new;
  end if;
  new.created_at := now();
  new.seen_at := null;
  if exists (
    select 1 from public.nudge n
    where n.from_user = new.from_user and n.created_at > now() - interval '1 minute' and n.deleted_at is null
  ) then
    raise exception 'un clin d''œil par minute' using errcode = 'P0001', hint = 'trop_tot';
  end if;
  return new;
end;
$$;

create trigger check_nudge before insert or update on public.nudge
  for each row execute function private.check_nudge();

-- Le push part tout de suite (fenêtre 0 sans préférence).
create or replace function private.queue_nudge()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.enqueue_push(new.household_id, new.to_user, 'nudge', new.from_user, new.sign, 'nudge', 0);
  return null;
end;
$$;

create trigger queue_nudge after insert on public.nudge
  for each row execute function private.queue_nudge();

-- -----------------------------------------------------------------------------
-- 3. Ensemble depuis… : une date commune à l'espace.
-- -----------------------------------------------------------------------------
alter table public.household
  add column together_since date check (together_since between date '1900-01-01' and date '2200-01-01');

comment on column public.household.together_since is 'Début de l''histoire du couple (« Ensemble depuis… »). Vide : rien ne s''affiche.';

-- Le jalon du jour, ou null. Même règle que src/core/lib/together.ts :
-- 100 et 500 jours, chaque millier de jours, chaque année, et les demi-années (6, 18, 30 mois…).
-- Un 29 février se fête le 28 les années communes.
create or replace function private.together_milestone(p_since date, p_day date)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_days integer := p_day - p_since;
  v_months integer;
  k integer;
begin
  if p_since is null or v_days <= 0 then
    return null;
  end if;
  if v_days in (100, 500) or v_days % 1000 = 0 then
    -- « 1 000 jours » : espace insécable entre les milliers.
    return regexp_replace(v_days::text, '(\d)(?=(\d{3})+$)', '\1' || chr(160), 'g') || ' jours';
  end if;
  v_months := (extract(year from age(p_day, p_since)) * 12 + extract(month from age(p_day, p_since)))::integer;
  -- k + 1 rattrape le 29 février fêté le 28 (l'addition de mois le ramène au dernier jour).
  foreach k in array array[v_months, v_months + 1] loop
    if k > 0 and k % 6 = 0 and (p_since + make_interval(months => k))::date = p_day then
      if k % 12 = 0 then
        return (k / 12)::text || case when k = 12 then ' an' else ' ans' end;
      end if;
      return k::text || ' mois';
    end if;
  end loop;
  return null;
end;
$$;

-- Chaque matin : un push « jour de fête » à chaque membre (clé « together »).
create or replace function private.queue_milestones()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  for r in
    select h.id as household_id, m.user_id, private.together_milestone(h.together_since, (now() at time zone h.timezone)::date) as label
    from public.household h
    join public.membership m on m.household_id = h.id and m.deleted_at is null
    where h.deleted_at is null and h.together_since is not null
  loop
    if r.label is not null then
      perform private.enqueue_push(r.household_id, r.user_id, 'together', null, r.label, 'household', 0);
    end if;
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. « Auriane fait les courses » : au premier cochage sur la liste de courses
-- par défaut après deux heures sans cochage, un push à l'autre, au plus un par
-- demi-journée. Respecte aussi la préférence Courses (pas de push si en silence).
-- -----------------------------------------------------------------------------
create or replace function private.queue_shopping_run()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_list record;
  v_actor uuid := coalesce(auth.uid(), new.checked_by);
  r record;
begin
  if not new.checked or old.checked or v_actor is null or new.deleted_at is not null then
    return null;
  end if;
  select c.name, c.kind, c.is_default into v_list from public.checklist c where c.id = new.checklist_id;
  if v_list.kind is distinct from 'shopping' or not v_list.is_default then
    return null;
  end if;
  if not exists (
    select 1 from public.tool_activation t
    where t.household_id = new.household_id and t.tool_key = 'shopping' and t.enabled and t.deleted_at is null
  ) then
    return null;
  end if;
  -- Les courses ont déjà commencé : un autre article coché depuis moins de deux heures.
  if exists (
    select 1 from public.checklist_item i
    where i.checklist_id = new.checklist_id and i.id <> new.id and i.checked
      and i.checked_at > now() - interval '2 hours'
  ) then
    return null;
  end if;

  for r in
    select m.user_id from public.membership m
    where m.household_id = new.household_id and m.deleted_at is null and m.user_id <> v_actor
      and not exists (
        select 1 from public.notification_pref p
        where p.household_id = m.household_id and p.user_id = m.user_id and p.tool_key = 'shopping' and not p.enabled
      )
      -- Au plus un par demi-journée (les résumés envoyés restent un jour).
      and not exists (
        select 1 from public.push_digest d
        where d.user_id = m.user_id and d.tool_key = 'shopping_run' and d.created_at > now() - interval '12 hours'
      )
  loop
    perform private.enqueue_push(new.household_id, r.user_id, 'shopping_run', v_actor, v_list.name, 'checklist', 0);
  end loop;
  return null;
end;
$$;

create trigger queue_shopping_run after update of checked on public.checklist_item
  for each row execute function private.queue_shopping_run();

-- -----------------------------------------------------------------------------
-- RLS, policies, privilèges
-- -----------------------------------------------------------------------------
alter table public.activity_reaction enable row level security;
alter table public.nudge enable row level security;

create policy membres_du_foyer on public.activity_reaction
  for select to authenticated
  using (private.is_member(household_id));
create policy mes_mercis on public.activity_reaction
  for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_member(household_id));
create policy mes_mercis_modif on public.activity_reaction
  for update to authenticated
  using (user_id = (select auth.uid()) and private.is_member(household_id))
  with check (user_id = (select auth.uid()) and private.is_member(household_id));

-- Un clin d'œil se lit par ses deux bouts ; l'envoyeur l'écrit, le destinataire le marque vu.
create policy nos_clins_doeil on public.nudge
  for select to authenticated
  using (private.is_member(household_id) and (select auth.uid()) in (from_user, to_user));
create policy envoyer_un_clin_doeil on public.nudge
  for insert to authenticated
  with check (from_user = (select auth.uid()) and private.is_member(household_id));
create policy voir_un_clin_doeil on public.nudge
  for update to authenticated
  using (to_user = (select auth.uid()) and private.is_member(household_id))
  with check (to_user = (select auth.uid()) and private.is_member(household_id));

revoke all on public.activity_reaction, public.nudge from public, anon, authenticated;
grant select, insert, update on public.activity_reaction to authenticated;
grant select, insert on public.nudge to authenticated;
grant update (seen_at) on public.nudge to authenticated;
grant all on public.activity_reaction, public.nudge to service_role;

revoke execute on function
  private.enqueue_push(uuid, uuid, text, uuid, text, text, integer),
  private.check_reaction(), private.queue_thanks(), private.check_nudge(), private.queue_nudge(),
  private.queue_milestones(), private.queue_shopping_run()
  from public, anon, authenticated;
grant execute on function private.together_milestone(date, date) to authenticated, service_role;

-- Realtime : un merci et un clin d'œil s'affichent sans recharger.
do $$
declare
  t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    raise notice 'supabase_realtime publication not found, skipping';
    return;
  end if;
  foreach t in array array['activity_reaction', 'nudge'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Jours de fête : chaque matin à 13 h UTC (8 h ou 9 h à Montréal). Sans pg_cron, rien.
do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise notice 'pg_cron not installed, milestones not scheduled';
    return;
  end if;
  perform cron.schedule('oho_together_milestones', '0 13 * * *', $job$select private.queue_milestones()$job$);
end $$;
