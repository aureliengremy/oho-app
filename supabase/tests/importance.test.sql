-- Tests de l'importance (lot 19) : valeurs permises, push « urgent ».
-- Chaque bloc annule ses écritures (exception rattrapée) pour laisser le seed intact.

do $$
declare
  v_ok boolean;
begin
  begin
    perform tests.login('aurelien@example.com');
    insert into public.checklist_item (household_id, checklist_id, label, sort_order, priority)
      values (tests.hh(), tests.list(), 'Lait urgent', 900, 2);
    perform tests.assert((select priority from public.checklist_item where label = 'Lait urgent') = 2, 'urgent enregistré');
    perform tests.assert((select priority from public.checklist_item where checklist_id = tests.list() and label = 'Pommes') = 0, 'Normal par défaut');
    begin
      update public.checklist_item set priority = 3 where label = 'Lait urgent';
      v_ok := false;
    exception when check_violation then v_ok := true;
    end;
    perform tests.assert(v_ok, 'pas de niveau 3');
    update public.trip_activity set priority = 1 where id = (select id from public.trip_activity limit 1);
    perform tests.assert(exists (select 1 from public.trip_activity where priority = 1), 'idée importante');
    reset role;
    raise exception 'annuler' using errcode = 'OHO01';
  exception when sqlstate 'OHO01' then null;
  end;
  perform tests.ok('importance : 0 à 2, Normal par défaut, sur les articles et les idées');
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

    -- Auriane marque Pommes en Urgent : Aurélien est prévenu tout de suite.
    perform tests.login('auriane@example.com');
    update public.checklist_item set priority = 2 where checklist_id = tests.list() and label = 'Pommes';
    reset role;
    select * into v_digest from public.push_digest where tool_key = 'urgent';
    perform tests.assert(v_digest.user_id = v_al and v_digest.actor_ids = array[v_an], 'pour Aurélien, de la part d''Auriane');
    perform tests.assert(v_digest.labels = array['Pommes'] and v_digest.due_at <= now(), 'nomme l''article, sans attendre');

    -- Rester Urgent, passer Important, ou ajouter un Important : rien de plus.
    delete from public.push_digest;
    perform tests.login('auriane@example.com');
    update public.checklist_item set note = 'bio' where checklist_id = tests.list() and label = 'Pommes';
    update public.checklist_item set priority = 1 where checklist_id = tests.list() and label = 'Bananes';
    insert into public.checklist_item (household_id, checklist_id, label, sort_order, priority) values (tests.hh(), tests.list(), 'Café', 901, 1);
    reset role;
    perform tests.assert(not exists (select 1 from public.push_digest where tool_key = 'urgent'), 'seul le passage en Urgent prévient');

    -- Un ajout direct en Urgent prévient aussi ; jamais soi-même.
    perform tests.login('auriane@example.com');
    insert into public.checklist_item (household_id, checklist_id, label, sort_order, priority) values (tests.hh(), tests.list(), 'Lait', 902, 2);
    reset role;
    perform tests.assert((select count(*) from public.push_digest where tool_key = 'urgent') = 1, 'ajout en Urgent : un push');
    perform tests.assert(not exists (select 1 from public.push_digest where tool_key = 'urgent' and user_id = v_an), 'jamais pour soi');

    -- Aurélien est en train de faire ces courses : il le voit en direct, pas de push.
    delete from public.push_digest;
    perform tests.login('aurelien@example.com');
    update public.checklist_item set checked = true where checklist_id = tests.list() and label = 'Baguette';
    perform tests.login('auriane@example.com');
    update public.checklist_item set priority = 2 where checklist_id = tests.list() and label = 'Bananes';
    reset role;
    perform tests.assert(not exists (select 1 from public.push_digest where tool_key = 'urgent'), 'pas de push à celui qui fait les courses');

    -- Coupé dans les réglages : rien.
    update public.checklist_item set checked = false, priority = 0 where checklist_id = tests.list();
    insert into public.notification_pref (household_id, user_id, tool_key, enabled) values (tests.hh(), v_al, 'urgent', false);
    perform tests.login('auriane@example.com');
    update public.checklist_item set priority = 2 where checklist_id = tests.list() and label = 'Pommes';
    reset role;
    perform tests.assert(not exists (select 1 from public.push_digest where tool_key = 'urgent'), 'réglage « urgent » coupé : rien');
    raise exception 'annuler' using errcode = 'OHO01';
  exception when sqlstate 'OHO01' then null;
  end;
  perform tests.ok('urgent : un push à l''autre au passage en Urgent, sauf s''il fait les courses ou l''a coupé');
end $$;
