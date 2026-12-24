-- Tests du lot 17 : merci, clin d'œil, ensemble depuis, « fait les courses ».
-- Chaque bloc annule ses écritures (exception rattrapée) pour laisser le seed intact.

do $$
declare
  v_al uuid := tests.user_id('aurelien@example.com');
  v_an uuid := tests.user_id('auriane@example.com');
  v_entry uuid;
  v_mine uuid;
  v_digest record;
begin
  begin
    perform tests.login('aurelien@example.com');
    perform public.register_push('https://push.example.com/aurelien-pixel', repeat('k', 40), repeat('a', 16));
    perform tests.login('auriane@example.com');
    perform public.register_push('https://push.example.com/auriane-iphone', repeat('k', 40), repeat('a', 16));
    insert into public.checklist_item (household_id, checklist_id, label, sort_order) values (tests.hh(), tests.list(), 'Café', 200);
    reset role;
    select id into v_entry from public.activity_log where actor_id = v_an and entity_label = 'Café' order by created_at desc limit 1;
    select id into v_mine from public.activity_log where actor_id is distinct from v_an and household_id = tests.hh() limit 1;
    delete from public.push_digest;

    -- Aurélien remercie Auriane : un push pour elle, avec le libellé.
    perform tests.login('aurelien@example.com');
    insert into public.activity_reaction (household_id, activity_id) values (tests.hh(), v_entry);
    perform tests.throws(format('insert into public.activity_reaction (household_id, activity_id) values (%L, %L)', tests.hh(), v_entry), '23505', 'un seul merci par ligne');
    reset role;
    select * into v_digest from public.push_digest where tool_key = 'thanks';
    perform tests.assert(v_digest.user_id = v_an and v_digest.actor_ids = array[v_al] and v_digest.labels = array['Café'], 'merci envoyé à Auriane, pour Café');

    -- Retirer puis remettre : un seul merci vivant, et le résumé grossit.
    perform tests.login('aurelien@example.com');
    update public.activity_reaction set deleted_at = now() where activity_id = v_entry;
    update public.activity_reaction set deleted_at = null where activity_id = v_entry;
    perform tests.assert((select count(*) from public.activity_reaction where deleted_at is null) = 1, 'un merci vivant');
    perform tests.throws(format('update public.activity_reaction set activity_id = %L', v_mine), '42501', 'un merci ne change pas de ligne');
    reset role;
    perform tests.assert((select item_count from public.push_digest where tool_key = 'thanks') = 2, 'remis : compté');

    -- On ne se remercie pas soi-même ; Auriane voit le merci reçu.
    perform tests.login('auriane@example.com');
    perform tests.throws(format('insert into public.activity_reaction (household_id, activity_id) values (%L, %L)', tests.hh(), v_entry), '23514', 'pas de merci à soi');
    perform tests.assert((select count(*) from public.activity_reaction) = 1, 'Auriane voit le merci');
    perform tests.assert(tests.affected(format('update public.activity_reaction set deleted_at = now() where activity_id = %L', v_entry)) = 0, 'elle ne retire pas le merci d''Aurélien');

    perform tests.login('intrus@example.com');
    perform tests.assert((select count(*) from public.activity_reaction) = 0, 'intrus : rien');
    perform tests.throws(format('insert into public.activity_reaction (household_id, activity_id) values (%L, %L)', tests.hh(), v_entry), '42501', 'intrus ne remercie pas');
    raise exception 'annuler' using errcode = 'OHO01';
  exception when sqlstate 'OHO01' then null;
  end;
  perform tests.ok('merci : un par ligne et par personne, jamais à soi, push à l''auteur');
end $$;

do $$
declare
  v_al uuid := tests.user_id('aurelien@example.com');
  v_an uuid := tests.user_id('auriane@example.com');
  v_digest record;
begin
  begin
    perform tests.login('auriane@example.com');
    perform public.register_push('https://push.example.com/auriane-iphone', repeat('k', 40), repeat('a', 16));
    perform tests.login('aurelien@example.com');
    perform tests.throws(format('insert into public.nudge (household_id, to_user, sign) values (%L, %L, ''bisou'')', tests.hh(), v_an), '23514', 'signes fixes seulement');
    insert into public.nudge (household_id, to_user, sign) values (tests.hh(), v_an, 'thinking');
    perform tests.throws(format('insert into public.nudge (household_id, to_user, sign) values (%L, %L, ''hug'')', tests.hh(), v_an), 'P0001', 'un par minute');
    perform tests.throws(format('insert into public.nudge (household_id, from_user, to_user, sign) values (%L, %L, %L, ''hug'')', tests.hh(), v_an, v_al), '42501', 'pas au nom de l''autre');
    reset role;
    select * into v_digest from public.push_digest where tool_key = 'nudge';
    perform tests.assert(v_digest.user_id = v_an and v_digest.labels = array['thinking'] and v_digest.due_at <= now(), 'push immédiat pour Auriane');

    -- Auriane le voit et le marque vu ; Aurélien ne peut pas le marquer pour elle.
    perform tests.login('auriane@example.com');
    perform tests.assert((select count(*) from public.nudge where to_user = v_an and seen_at is null) = 1, 'Auriane voit le signe');
    update public.nudge set seen_at = now();
    perform tests.assert((select seen_at is not null from public.nudge limit 1), 'marqué vu');
    perform tests.throws('update public.nudge set sign = ''hug''', '42501', 'le signe ne change pas');

    -- Coupé dans ses préférences : plus de push.
    insert into public.notification_pref (household_id, user_id, tool_key, enabled) values (tests.hh(), v_an, 'nudge', false);
    reset role;
    delete from public.push_digest;
    set local session_replication_role = replica;
    update public.nudge set created_at = now() - interval '2 minutes';
    set local session_replication_role = origin;
    perform tests.login('aurelien@example.com');
    insert into public.nudge (household_id, to_user, sign) values (tests.hh(), v_an, 'hug');
    reset role;
    perform tests.assert(not exists (select 1 from public.push_digest), 'clins d''œil coupés : rien');

    perform tests.login('intrus@example.com');
    perform tests.assert((select count(*) from public.nudge) = 0, 'intrus : rien');
    raise exception 'annuler' using errcode = 'OHO01';
  exception when sqlstate 'OHO01' then null;
  end;
  perform tests.ok('clin d''œil : signes fixes, un par minute, lu par ses deux bouts, push immédiat');
end $$;

-- Lot 21 : nouveaux signes, version XXL, pensée croisée.
do $$
declare
  v_al uuid := tests.user_id('aurelien@example.com');
  v_an uuid := tests.user_id('auriane@example.com');
begin
  begin
    perform tests.login('auriane@example.com');
    perform public.register_push('https://push.example.com/auriane-iphone', repeat('k', 40), repeat('a', 16));
    perform tests.login('aurelien@example.com');
    perform public.register_push('https://push.example.com/aurelien-android', repeat('k', 40), repeat('a', 16));
    perform tests.throws(format('insert into public.nudge (household_id, to_user, sign) values (%L, %L, ''nap'')', tests.hh(), v_an), '23514', 'signe inconnu refusé');
    insert into public.nudge (household_id, to_user, sign, big) values (tests.hh(), v_an, 'kiss', true);
    perform tests.assert((select not crossed from public.nudge where from_user = v_al), 'premier signe : pas croisé');
    perform tests.login('auriane@example.com');
    insert into public.nudge (household_id, to_user, sign, crossed) values (tests.hh(), v_al, 'night', false);
    perform tests.assert((select crossed from public.nudge where from_user = v_an), 'réponse dans la minute : pensée croisée');
    perform tests.throws('update public.nudge set big = false where to_user = auth.uid()', '42501', 'XXL ne change pas');
    reset role;
    perform tests.assert((select labels from public.push_digest where tool_key = 'nudge' and user_id = v_an) = array['kiss:gros'], 'push : bisou XXL');
    perform tests.assert((select labels from public.push_digest where tool_key = 'nudge' and user_id = v_al) = array['night:croise'], 'push : bonne nuit croisée');
    -- Plus d'une minute après : pas croisé.
    delete from public.push_digest;
    set local session_replication_role = replica;
    update public.nudge set created_at = now() - interval '2 minutes';
    set local session_replication_role = origin;
    perform tests.login('aurelien@example.com');
    insert into public.nudge (household_id, to_user, sign) values (tests.hh(), v_an, 'courage');
    perform tests.assert((select not crossed from public.nudge where sign = 'courage'), 'trop tard : pas croisé');
    raise exception 'annuler' using errcode = 'OHO01';
  exception when sqlstate 'OHO01' then null;
  end;
  perform tests.ok('clin d''œil : huit signes, version XXL, pensée croisée dans la minute');
end $$;

do $$
begin
  perform tests.assert(private.together_milestone('2024-03-01', '2024-06-09') = '100 jours', '100 jours');
  perform tests.assert(private.together_milestone('2023-01-01', '2025-09-27') = '1' || chr(160) || '000 jours', '1 000 jours');
  perform tests.assert(private.together_milestone('2024-03-01', '2025-03-01') = '1 an', 'un an');
  perform tests.assert(private.together_milestone('2022-03-01', '2025-03-01') = '3 ans', 'trois ans');
  perform tests.assert(private.together_milestone('2024-03-01', '2024-09-01') = '6 mois', 'six mois');
  perform tests.assert(private.together_milestone('2024-03-01', '2025-09-01') = '18 mois', 'dix-huit mois');
  perform tests.assert(private.together_milestone('2024-02-29', '2025-02-28') = '1 an', '29 février fêté le 28');
  perform tests.assert(private.together_milestone('2024-03-01', '2024-12-01') is null, 'neuf mois : rien');
  perform tests.assert(private.together_milestone('2024-03-01', '2024-03-01') is null, 'le jour même : rien');
  perform tests.ok('ensemble depuis : jalons en jours, années et demi-années');
end $$;

do $$
declare
  v_an uuid := tests.user_id('auriane@example.com');
begin
  begin
    perform tests.login('auriane@example.com');
    perform public.register_push('https://push.example.com/auriane-iphone', repeat('k', 40), repeat('a', 16));
    perform tests.login('aurelien@example.com');
    update public.household set together_since = (now() at time zone 'America/Toronto')::date - 1000 where id = tests.hh();
    perform tests.assert((select together_since is not null from public.household where id = tests.hh()), 'un membre pose la date');
    reset role;
    perform private.queue_milestones();
    perform tests.assert((select labels from public.push_digest where tool_key = 'together' and user_id = v_an) = array['1' || chr(160) || '000 jours'], 'push du jour de fête');
    perform tests.throws('update public.household set together_since = ''1800-01-01''', '23514', 'date absurde refusée');
    raise exception 'annuler' using errcode = 'OHO01';
  exception when sqlstate 'OHO01' then null;
  end;
  perform tests.ok('ensemble depuis : date commune, push du matin les jours de fête');
end $$;

do $$
declare
  v_al uuid := tests.user_id('aurelien@example.com');
  v_an uuid := tests.user_id('auriane@example.com');
  v_digest record;
begin
  begin
    perform tests.login('aurelien@example.com');
    perform public.register_push('https://push.example.com/aurelien-pixel', repeat('k', 40), repeat('a', 16));
    reset role;
    update public.checklist_item set checked = false where checklist_id = tests.list();
    delete from public.push_digest;

    -- Premier cochage d'Auriane : Aurélien est prévenu, une fois.
    perform tests.login('auriane@example.com');
    update public.checklist_item set checked = true where checklist_id = tests.list() and label = 'Pommes';
    update public.checklist_item set checked = true where checklist_id = tests.list() and label = 'Bananes';
    reset role;
    select * into v_digest from public.push_digest where tool_key = 'shopping_run';
    perform tests.assert(v_digest.user_id = v_al and v_digest.actor_ids = array[v_an] and v_digest.item_count = 1, 'un seul push pour Aurélien');
    perform tests.assert(v_digest.labels = array[(select name from public.checklist where id = tests.list())], 'nomme la liste');

    -- Deux heures plus tard, mais moins d'une demi-journée après le push : rien de plus.
    update public.checklist_item set checked = false where checklist_id = tests.list();
    update public.push_digest set sent_at = now();
    perform tests.login('auriane@example.com');
    update public.checklist_item set checked = true where checklist_id = tests.list() and label = 'Baguette';
    reset role;
    perform tests.assert((select count(*) from public.push_digest where tool_key = 'shopping_run') = 1, 'au plus un par demi-journée');

    -- Courses en silence : rien.
    delete from public.push_digest;
    update public.checklist_item set checked = false where checklist_id = tests.list();
    insert into public.notification_pref (household_id, user_id, tool_key, enabled) values (tests.hh(), v_al, 'shopping', false);
    perform tests.login('auriane@example.com');
    update public.checklist_item set checked = true where checklist_id = tests.list() and label = 'Pommes';
    reset role;
    perform tests.assert(not exists (select 1 from public.push_digest), 'Courses en silence : rien');
    raise exception 'annuler' using errcode = 'OHO01';
  exception when sqlstate 'OHO01' then null;
  end;
  perform tests.ok('fait les courses : premier cochage, une fois par demi-journée, Courses en silence respecté');
end $$;
