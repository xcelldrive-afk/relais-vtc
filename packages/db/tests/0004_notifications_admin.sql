-- Test : notifications du partage et validation des chauffeurs par XCELL (données fictives).
-- À lancer sur une branche de test, jamais sur main. Résultat attendu : ERROR TESTS_OK (tout est annulé).
DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';  -- partage
  c uuid := '33333333-3333-3333-3333-333333333333';  -- vérifié, équipé
  d uuid := '44444444-4444-4444-4444-444444444444';  -- vérifié, sans l'option
  e uuid := '55555555-5555-5555-5555-555555555555';  -- non vérifié
  f uuid := '66666666-6666-6666-6666-666666666666';  -- vérifié, équipé, arrive trop tard
  x uuid := '77777777-7777-7777-7777-777777777777';  -- administrateur XCELL
  cl uuid := gen_random_uuid(); bk uuid := gen_random_uuid(); pv uuid := gen_random_uuid(); sh uuid := gen_random_uuid();
  n int; failed boolean; t text; st app.driver_status;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES
    (a, 'Chauffeur A (test)', 'driver'), (c, 'Chauffeur C (test)', 'driver'), (d, 'Chauffeur D (test)', 'driver'),
    (e, 'Chauffeur E (test)', 'driver'), (f, 'Chauffeur F (test)', 'driver'), (x, 'XCELL (test)', 'admin');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES
    (a, 'test-a', 'Test A', 'verified'), (c, 'test-c', 'Test C', 'verified'), (d, 'test-d', 'Test D', 'verified'),
    (e, 'test-e', 'Test E', 'pending'), (f, 'test-f', 'Test F', 'verified');
  INSERT INTO app.driver_options (driver_id, kind, price_cents, available) VALUES (c, 'child_seat', 0, true), (f, 'child_seat', 0, true), (e, 'child_seat', 0, true);

  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl, a, 'Client fictif');
  INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at)
  VALUES (bk, a, cl, 'own', 'draft', 'Gare de Nantes', 'Aéroport', '2030-06-18 06:00+02');
  INSERT INTO app.booking_options (booking_id, kind, quantity) VALUES (bk, 'child_seat', 1);
  INSERT INTO app.price_versions (id, booking_id, total_cents) VALUES (pv, bk, 7000);
  UPDATE app.bookings SET price_version_id = pv WHERE id = bk;
  PERFORM app.set_booking_status(bk, 'confirmed');
  INSERT INTO app.shares (id, booking_id, from_driver_id, commission_bp, expires_at) VALUES (sh, bk, a, 1500, now() + interval '1 hour');

  -- 1. Qui reçoit « Nouvelle course disponible »
  RESET ROLE;
  SELECT count(*) INTO n FROM app.notifications WHERE share_id = sh AND kind = 'new_offer'; ASSERT n = 2, format('%s notifications au lieu de 2 (C et F)', n);
  SELECT count(*) INTO n FROM app.notifications WHERE share_id = sh AND recipient_id IN (a, d, e); ASSERT n = 0, 'A, D ou E notifié à tort';
  SELECT body INTO t FROM app.notifications WHERE share_id = sh AND recipient_id = c;
  ASSERT t = '18/06 à 06:00 · Gare de Nantes → Aéroport · pour toi 54,95 €', format('Texte inattendu : %s', t);
  SET LOCAL ROLE app_user;

  -- 2. Chacun ne lit que les siennes ; marquer lu
  PERFORM set_config('app.user_id', c::text, true);
  SELECT count(*) INTO n FROM app.notifications; ASSERT n = 1, 'C voit des notifications qui ne sont pas à lui';
  UPDATE app.notifications SET read_at = now() WHERE recipient_id = c;
  SELECT count(*) INTO n FROM app.notifications WHERE read_at IS NULL; ASSERT n = 0, 'C n''a pas pu marquer lu';
  failed := false;
  BEGIN INSERT INTO app.notifications (recipient_id, kind, title, body) VALUES (d, 'new_offer', 'x', 'x'); EXCEPTION WHEN OTHERS THEN failed := true; END;
  ASSERT failed, 'Un chauffeur a pu créer une notification';
  PERFORM set_config('app.user_id', d::text, true);
  UPDATE app.notifications SET read_at = now() WHERE recipient_id = f AND share_id = sh;
  RESET ROLE;
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = f AND read_at IS NOT NULL; ASSERT n = 0, 'Lecture marquée sur la notification d''un autre';
  SET LOCAL ROLE app_user;

  -- 3. C accepte : A est prévenu, la notification de F passe en lue
  PERFORM set_config('app.user_id', c::text, true);
  PERFORM app.accept_share(sh);
  RESET ROLE;
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = a AND kind = 'offer_accepted' AND body LIKE 'Test C fera la course du 18/06 à 06:00.'; ASSERT n = 1, 'A n''est pas prévenu';
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = f AND read_at IS NULL; ASSERT n = 0, 'F garde une offre déjà prise';
  SET LOCAL ROLE app_user;

  -- 4. Administration : refusée à un chauffeur, autorisée à XCELL
  PERFORM set_config('app.user_id', a::text, true);
  failed := false;
  BEGIN PERFORM * FROM app.admin_list_drivers(); EXCEPTION WHEN OTHERS THEN failed := true; END;
  ASSERT failed, 'Un chauffeur a pu lister les chauffeurs';
  failed := false;
  BEGIN PERFORM app.admin_set_driver_status(e, 'verified'); EXCEPTION WHEN OTHERS THEN failed := true; END;
  ASSERT failed, 'Un chauffeur a pu valider un collègue';

  PERFORM set_config('app.user_id', x::text, true);
  SELECT count(*) INTO n FROM app.admin_list_drivers('pending') WHERE id = e; ASSERT n = 1, 'XCELL ne voit pas le chauffeur à vérifier';
  st := app.admin_set_driver_status(e, 'verified', 'Carte VTC et assurance vues');
  RESET ROLE;
  SELECT status INTO st FROM app.drivers WHERE id = e; ASSERT st = 'verified', 'E n''est pas vérifié';
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = e AND kind = 'driver_verified' AND title = 'Ta fiche est validée'; ASSERT n = 1, 'E n''est pas prévenu';
  SELECT count(*) INTO n FROM app.audit_logs WHERE entity_id = e AND action = 'driver.status' AND data->>'note' = 'Carte VTC et assurance vues'; ASSERT n = 1, 'Validation absente du journal';

  -- 5. Chauffeur suspendu : plus d'offres
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', x::text, true);
  PERFORM app.admin_set_driver_status(f, 'suspended');
  PERFORM set_config('app.user_id', f::text, true);
  SELECT count(*) INTO n FROM app.my_offers(); ASSERT n = 0, 'Un chauffeur suspendu voit des offres';

  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END
$test$;
