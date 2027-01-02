-- Test : rendez-vous privés dans l'envoi des courses. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := 'a1040000-0000-4000-8000-00000000000a'; b uuid := 'a1040000-0000-4000-8000-00000000000b'; adm uuid := 'a1040000-0000-4000-8000-00000000000d';
  c uuid := gen_random_uuid(); bk uuid := gen_random_uuid(); pv uuid := gen_random_uuid(); p timestamptz := date_trunc('hour', now()) + interval '2 days'; ref text; d jsonb; it jsonb;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A fictif', 'driver'), (b, 'B fictif', 'driver'), (adm, 'Admin fictif', 'admin');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-104-a', 'Fictif A', 'verified'), (b, 'fictif-104-b', 'Fictif B', 'verified');
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (c, a, 'Client fictif');
  INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at, channel)
    VALUES (bk, a, c, 'own', 'draft', 'Gare fictive', 'Aéroport fictif', p, 'page') RETURNING reference INTO ref;
  INSERT INTO app.price_versions (id, booking_id, total_cents, created_by) VALUES (pv, bk, 7000, a); UPDATE app.bookings SET price_version_id = pv WHERE id = bk; UPDATE app.bookings SET status = 'confirmed' WHERE id = bk;
  INSERT INTO app.calendar_imports (driver_id, source, sealed_url) VALUES (b, 'google', repeat('x', 60));
  INSERT INTO app.calendar_busy (driver_id, starts_at, ends_at) VALUES (b, p + interval '30 minutes', p + interval '2 hours');
  PERFORM set_config('app.user_id', adm::text, true); SET LOCAL ROLE app_user;

  -- Averti seulement : toujours proposé
  d := app.admin_dispatch_agenda(ref); SELECT i INTO it FROM jsonb_array_elements(d->'items') i WHERE i->>'company' = 'Fictif B'; ASSERT it->>'agenda' = 'libre', format('Sans accord : %s', it);
  RESET ROLE; ASSERT NOT app.fleet_use_agenda_conflict(b, p, p + interval '1 hour'), 'Flotte sans accord';
  -- Il a choisi de refuser : occupé, sans détail
  UPDATE app.calendar_imports SET block_online = true WHERE driver_id = b; SET LOCAL ROLE app_user;
  d := app.admin_dispatch_agenda(ref); SELECT i INTO it FROM jsonb_array_elements(d->'items') i WHERE i->>'company' = 'Fictif B'; ASSERT it->>'agenda' = 'occupe' AND NOT it ? 'offer_target', format('Avec accord : %s', it);
  ASSERT position(to_char((p + interval '2 hours') AT TIME ZONE 'UTC', 'HH24:MI') IN it::text) = 0, 'Heure privée visible';
  RESET ROLE; ASSERT app.fleet_use_agenda_conflict(b, p, p + interval '1 hour') AND NOT app.fleet_use_agenda_conflict(b, p + interval '2 hours', p + interval '3 hours'), 'Flotte';
  -- 45 min de trajet et 15 min de marge : un rendez-vous qui commence juste après ne bloque pas
  UPDATE app.calendar_busy SET starts_at = p + interval '1 hour' WHERE driver_id = b; SET LOCAL ROLE app_user;
  d := app.admin_dispatch_agenda(ref); SELECT i INTO it FROM jsonb_array_elements(d->'items') i WHERE i->>'company' = 'Fictif B'; ASSERT it->>'agenda' = 'libre', 'Marge';
  -- Une absence déclarée reste affichée comme telle
  RESET ROLE; UPDATE app.calendar_busy SET starts_at = p WHERE driver_id = b; INSERT INTO app.unavailabilities (driver_id, starts_at, ends_at) VALUES (b, p, p + interval '1 hour'); SET LOCAL ROLE app_user;
  d := app.admin_dispatch_agenda(ref); SELECT i INTO it FROM jsonb_array_elements(d->'items') i WHERE i->>'company' = 'Fictif B'; ASSERT it->>'agenda' = 'absence', 'Absence';
  ASSERT NOT has_function_privilege('app_user', 'app.private_hours_closed(uuid,timestamptz,timestamptz)', 'EXECUTE') AND NOT has_function_privilege('app_user', 'app.fleet_use_agenda_conflict(uuid,timestamptz,timestamptz)', 'EXECUTE'), 'Fonctions ouvertes';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
