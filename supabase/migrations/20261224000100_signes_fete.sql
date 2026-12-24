-- Lot 21 : des clins d'œil qui célèbrent.
--   1. Quatre nouveaux signes : bisou (kiss), tu me manques (miss), bonne nuit (night), courage.
--   2. big : la version XXL (appui long), « un GROS câlin ».
--   3. crossed : « pensée croisée », posé par la base quand l'autre vous a envoyé un signe
--      dans la minute qui précède. Le client ne peut pas le choisir.
-- Le push porte le signe en libellé, suivi de « :gros » et/ou « :croise » (lu par push-send).

alter table public.nudge drop constraint nudge_sign_check;
alter table public.nudge add constraint nudge_sign_check
  check (sign in ('thinking', 'good_day', 'coming', 'hug', 'kiss', 'miss', 'night', 'courage'));

alter table public.nudge
  add column big boolean not null default false,
  add column crossed boolean not null default false;

comment on column public.nudge.big is 'Version XXL (appui long) : « un GROS câlin ».';
comment on column public.nudge.crossed is 'Pensée croisée : l''autre avait envoyé un signe dans la minute. Posé par la base.';

-- Même règle qu'avant (un par minute, seul seen_at change), plus la pensée croisée.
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
       or new.created_at is distinct from old.created_at or new.big is distinct from old.big
       or new.crossed is distinct from old.crossed then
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
  new.crossed := exists (
    select 1 from public.nudge n
    where n.household_id = new.household_id and n.from_user = new.to_user and n.to_user = new.from_user
      and n.created_at > now() - interval '1 minute' and n.deleted_at is null
  );
  return new;
end;
$$;

create or replace function private.queue_nudge()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.enqueue_push(
    new.household_id, new.to_user, 'nudge', new.from_user,
    new.sign || case when new.big then ':gros' else '' end || case when new.crossed then ':croise' else '' end,
    'nudge', 0);
  return null;
end;
$$;
