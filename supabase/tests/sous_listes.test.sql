-- Tests des sous-listes (lot 18) : parent valide, coche du groupe, suppression
-- et restauration en cascade, clear_checked sur le premier niveau.
-- Chaque bloc annule ses écritures (exception rattrapée) pour laisser le seed intact.

do $$
declare
  v_me uuid := tests.login('auriane@example.com');
  v_group uuid := '0192f000-0000-7000-8000-00000018a001';
  v_a uuid := '0192f000-0000-7000-8000-00000018a002';
  v_b uuid := '0192f000-0000-7000-8000-00000018a003';
  v_g public.checklist_item;
begin
  begin
    insert into public.checklist_item (id, household_id, checklist_id, label, is_group, sort_order)
    values (v_group, tests.hh(), tests.list(), 'Apéro', true, 100);
    insert into public.checklist_item (id, household_id, checklist_id, parent_id, label, sort_order)
    values (v_a, tests.hh(), tests.list(), v_group, 'Chips', 1),
           (v_b, tests.hh(), tests.list(), v_group, 'Olives', 2);

    select * into v_g from public.checklist_item where id = v_group;
    perform tests.assert(not v_g.checked, 'groupe pas coché au départ');

    update public.checklist_item set checked = true where id = v_a;
    select * into v_g from public.checklist_item where id = v_group;
    perform tests.assert(not v_g.checked, 'un élément sur deux : groupe pas coché');

    update public.checklist_item set checked = true where id = v_b;
    select * into v_g from public.checklist_item where id = v_group;
    perform tests.assert(v_g.checked and v_g.checked_by = v_me and v_g.checked_at is not null,
      'tous cochés : groupe coché, par qui a coché le dernier');

    update public.checklist_item set checked = false where id = v_b;
    select * into v_g from public.checklist_item where id = v_group;
    perform tests.assert(not v_g.checked and v_g.checked_by is null, 'un décoché : groupe décoché');

    -- Supprimer le seul élément pas coché : le reste est coché, le groupe aussi.
    update public.checklist_item set deleted_at = now() where id = v_b;
    select * into v_g from public.checklist_item where id = v_group;
    perform tests.assert(v_g.checked, 'élément restant coché : groupe coché');

    perform tests.ok('la coche du groupe suit ses éléments');
    raise exception 'annuler' using errcode = 'OHO01';
  exception when sqlstate 'OHO01' then null;
  end;
end $$;

do $$
declare
  v_group uuid := '0192f000-0000-7000-8000-00000018b001';
  v_item uuid := '0192f000-0000-7000-8000-00000018b002';
  v_simple uuid;
  v_other_list uuid;
begin
  perform tests.login('auriane@example.com');
  begin
    insert into public.checklist_item (id, household_id, checklist_id, label, is_group, sort_order)
    values (v_group, tests.hh(), tests.list(), 'Apéro', true, 100);
    insert into public.checklist_item (id, household_id, checklist_id, parent_id, label, sort_order)
    values (v_item, tests.hh(), tests.list(), v_group, 'Chips', 1);

    select id into v_simple from public.checklist_item
     where checklist_id = tests.list() and not is_group and parent_id is null and deleted_at is null limit 1;
    perform tests.throws(format(
      'insert into public.checklist_item (household_id, checklist_id, parent_id, label, sort_order) values (%L, %L, %L, %L, 1)',
      tests.hh(), tests.list(), v_simple, 'X'), '23514', 'parent qui n''est pas un groupe');
    perform tests.throws(format(
      'insert into public.checklist_item (household_id, checklist_id, parent_id, label, sort_order) values (%L, %L, %L, %L, 1)',
      tests.hh(), tests.list(), v_item, 'X'), '23514', 'deux niveaux');
    perform tests.throws(format(
      'update public.checklist_item set is_group = true where id = %L', v_item), '23514', 'groupe dans un groupe');
    perform tests.throws(format(
      'update public.checklist_item set is_group = false where id = %L', v_group), '23514', 'groupe non vide redevenu simple');

    select id into v_other_list from public.checklist where household_id = tests.hh() and id <> tests.list() limit 1;
    if v_other_list is not null then
      perform tests.throws(format(
        'insert into public.checklist_item (household_id, checklist_id, parent_id, label, sort_order) values (%L, %L, %L, %L, 1)',
        tests.hh(), v_other_list, v_group, 'X'), '23514', 'parent d''une autre liste');
    end if;

    -- Détacher l'élément puis rendre le groupe simple : permis.
    update public.checklist_item set parent_id = null where id = v_item;
    update public.checklist_item set is_group = false where id = v_group;
    perform tests.assert(not (select is_group from public.checklist_item where id = v_group), 'groupe vidé redevenu simple');

    perform tests.ok('la base refuse les parents invalides et les groupes imbriqués');
    raise exception 'annuler' using errcode = 'OHO01';
  exception when sqlstate 'OHO01' then null;
  end;
end $$;

do $$
declare
  v_group uuid := '0192f000-0000-7000-8000-00000018c001';
  v_a uuid := '0192f000-0000-7000-8000-00000018c002';
  v_b uuid := '0192f000-0000-7000-8000-00000018c003';
  v_old uuid := '0192f000-0000-7000-8000-00000018c004';
  v_at timestamptz := now() - interval '1 hour';
begin
  perform tests.login('auriane@example.com');
  begin
    insert into public.checklist_item (id, household_id, checklist_id, label, is_group, sort_order)
    values (v_group, tests.hh(), tests.list(), 'Apéro', true, 100);
    insert into public.checklist_item (id, household_id, checklist_id, parent_id, label, sort_order, deleted_at)
    values (v_a, tests.hh(), tests.list(), v_group, 'Chips', 1, null),
           (v_b, tests.hh(), tests.list(), v_group, 'Olives', 2, null),
           (v_old, tests.hh(), tests.list(), v_group, 'Ancien', 3, v_at);

    update public.checklist_item set deleted_at = now() where id = v_group;
    perform tests.assert((select count(*) from public.checklist_item
      where parent_id = v_group and deleted_at = now()) = 2, 'les deux éléments vivants partent avec le groupe');

    update public.checklist_item set deleted_at = null where id = v_group;
    perform tests.assert((select count(*) from public.checklist_item
      where parent_id = v_group and deleted_at is null) = 2, 'ils reviennent avec lui');
    perform tests.assert((select deleted_at from public.checklist_item where id = v_old) = v_at,
      'un élément supprimé avant reste supprimé');

    perform tests.ok('supprimer ou restaurer un groupe fait suivre ses éléments');
    raise exception 'annuler' using errcode = 'OHO01';
  exception when sqlstate 'OHO01' then null;
  end;
end $$;

do $$
declare
  v_done uuid := '0192f000-0000-7000-8000-00000018d001';
  v_open uuid := '0192f000-0000-7000-8000-00000018d002';
  v_count integer;
begin
  perform tests.login('auriane@example.com');
  begin
    -- On part d'une liste sans coché.
    update public.checklist_item set checked = false where checklist_id = tests.list();

    insert into public.checklist_item (id, household_id, checklist_id, label, is_group, sort_order)
    values (v_done, tests.hh(), tests.list(), 'Apéro', true, 100),
           (v_open, tests.hh(), tests.list(), 'Brunch', true, 101);
    insert into public.checklist_item (household_id, checklist_id, parent_id, label, checked, sort_order)
    values (tests.hh(), tests.list(), v_done, 'Chips', true, 1),
           (tests.hh(), tests.list(), v_done, 'Olives', true, 2),
           (tests.hh(), tests.list(), v_open, 'Croissants', true, 1),
           (tests.hh(), tests.list(), v_open, 'Jus', false, 2);

    perform tests.assert((select checked from public.checklist_item where id = v_done), 'Apéro fini, coché');

    v_count := public.clear_checked(tests.list());
    perform tests.assert(v_count = 1, 'un seul élément de premier niveau rangé, vaut ' || v_count);
    perform tests.assert((select count(*) from public.checklist_item
      where parent_id = v_done and deleted_at is null) = 0, 'les éléments d''Apéro partent avec lui');
    perform tests.assert((select count(*) from public.checklist_item
      where parent_id = v_open and deleted_at is null) = 2, 'Brunch pas fini : ses éléments restent, même cochés');

    perform tests.ok('clear_checked range les groupes finis et garde les autres');
    raise exception 'annuler' using errcode = 'OHO01';
  exception when sqlstate 'OHO01' then null;
  end;
end $$;
