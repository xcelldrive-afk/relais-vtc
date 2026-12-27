-- Test : partager une course (recherche de collègues, offres reçues, contrôle des options).
-- À lancer sur une branche de test, jamais sur main. Résultat attendu : ERROR TESTS_OK (tout est annulé).
DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';  -- détient la course
  c uuid := '33333333-3333-3333-3333-333333333333';  -- vérifié, propose le siège enfant
  d uuid := '44444444-4444-4444-4444-444444444444';  -- vérifié, sans siège enfant
  e uuid := '55555555-5555-5555-5555-555555555555';  -- non vérifié
  f uuid := '66666666-6666-6666-6666-666666666666';  -- vérifié, siège enfant, arrive trop tard
  cl uuid := gen_random_uuid(); bk uuid := gen_random_uuid(); bk2 uuid := gen_random_uuid();
  pv uuid := gen_random_uuid(); pv2 uuid := gen_random_uuid(); sh uuid := gen_random_uuid(); sh2 uuid := gen_random_uuid();
  n int; failed boolean; r record;
BEGIN
  INSERT INTO app.profiles (id, display_name) VALUES
    (a, 'Chauffeur A (test)'), (c, 'Chauffeur C (test)'), (d, 'Chauffeur D (test)'), (e, 'Chauffeur E (test)'), (f, 'Chauffeur F (test)');
  INSERT INTO app.drivers (id, slug, company_name, city, status) VALUES
    (a, 'test-a', 'Test A', 'Nantes', 'verified'), (c, 'test-c', 'Test C Énergie', 'Nantes', 'verified'),
    (d, 'test-d', 'Test D', 'Rezé', 'verified'), (e, 'test-e', 'Test E', 'Nantes', 'pending'), (f, 'test-f', 'Test F', 'Nantes', 'verified');
  INSERT INTO app.driver_options (driver_id, kind, price_cents, available) VALUES (c, 'child_seat', 0, true), (f, 'child_seat', 0, true), (d, 'child_seat', 0, false);

  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl, a, 'Client fictif');
  INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at)
  VALUES (bk, a, cl, 'own', 'draft', 'Gare de Nantes', 'Aéroport Nantes Atlantique', now() + interval '2 days');
  INSERT INTO app.booking_passengers (booking_id, full_name, phone) VALUES (bk, 'Passager fictif', '+33600000000');
  INSERT INTO app.booking_options (booking_id, kind, quantity) VALUES (bk, 'child_seat', 1);
  INSERT INTO app.price_versions (id, booking_id, total_cents) VALUES (pv, bk, 7000);
  UPDATE app.bookings SET price_version_id = pv WHERE id = bk;
  PERFORM app.set_booking_status(bk, 'confirmed');
  INSERT INTO app.shares (id, booking_id, from_driver_id, to_driver_id, commission_bp, expires_at)
  VALUES (sh, bk, a, NULL, 1500, now() + interval '1 hour');

  -- Recherche de collègues : sans moi-même, sans accents, réservée aux vérifiés
  SELECT count(*) INTO n FROM app.find_colleagues('energie') WHERE id = c; ASSERT n = 1, 'Recherche sans accents : C introuvable';
  SELECT count(*) INTO n FROM app.find_colleagues('test') WHERE id = a;   ASSERT n = 0, 'La recherche me renvoie moi-même';
  SELECT count(*) INTO n FROM app.find_colleagues('test') WHERE id = e;   ASSERT n = 0, 'La recherche renvoie un chauffeur non vérifié';
  SELECT count(*) INTO n FROM app.find_colleagues('t');                   ASSERT n = 0, 'Recherche acceptée avec 1 caractère';

  -- C voit l'offre, sans passager ; montant total disponible pour le calcul du net
  PERFORM set_config('app.user_id', c::text, true);
  SELECT * INTO r FROM app.my_offers() WHERE share_id = sh;
  ASSERT r.share_id IS NOT NULL, 'C ne voit pas l''offre';
  ASSERT r.total_cents = 7000 AND r.commission_bp = 1500 AND r.from_company = 'Test A' AND NOT r.targeted, 'Offre incomplète';
  ASSERT r.options = '{"child_seat": 1}'::jsonb, 'Options de l''offre incorrectes';
  SELECT count(*) INTO n FROM app.booking_passenger(bk); ASSERT n = 0, 'C voit le passager avant acceptation';

  -- D (sans siège enfant) ne voit pas l'offre et ne peut pas l'accepter
  PERFORM set_config('app.user_id', d::text, true);
  SELECT count(*) INTO n FROM app.my_offers() WHERE share_id = sh; ASSERT n = 0, 'D voit une offre avec une option qu''il ne propose pas';
  failed := false;
  BEGIN PERFORM app.accept_share(sh); EXCEPTION WHEN OTHERS THEN failed := true; END;
  ASSERT failed, 'D a pu accepter sans l''option demandée';

  -- E (non vérifié) ne voit rien et ne trouve personne
  PERFORM set_config('app.user_id', e::text, true);
  SELECT count(*) INTO n FROM app.my_offers(); ASSERT n = 0, 'Un chauffeur non vérifié voit des offres';
  SELECT count(*) INTO n FROM app.find_colleagues('test'); ASSERT n = 0, 'Un chauffeur non vérifié cherche des collègues';

  -- C accepte ; F arrive trop tard
  PERFORM set_config('app.user_id', c::text, true);
  PERFORM app.accept_share(sh);
  SELECT count(*) INTO n FROM app.booking_passenger(bk); ASSERT n = 1, 'C ne voit pas le passager après acceptation';
  PERFORM set_config('app.user_id', f::text, true);
  failed := false;
  BEGIN PERFORM app.accept_share(sh); EXCEPTION WHEN OTHERS THEN failed := true; END;
  ASSERT failed, 'Deux chauffeurs ont pu accepter la même offre';

  -- État du partage vu par A, puis par C
  PERFORM set_config('app.user_id', a::text, true);
  SELECT * INTO r FROM app.booking_share_state(bk);
  ASSERT r.status = 'accepted' AND r.accepted_by_company = 'Test C Énergie', 'A ne voit pas qui a pris la course';
  PERFORM set_config('app.user_id', c::text, true);
  SELECT * INTO r FROM app.booking_share_state(bk);
  ASSERT r.from_company = 'Test A' AND r.total_cents = 7000, 'C ne voit pas qui lui a partagé la course';
  PERFORM set_config('app.user_id', d::text, true);
  SELECT count(*) INTO n FROM app.booking_share_state(bk); ASSERT n = 0, 'D voit l''état d''un partage qui ne le concerne pas';

  -- Offre expirée : absente des offres reçues
  PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at)
  VALUES (bk2, a, cl, 'own', 'draft', 'Nantes', 'Rennes', now() + interval '3 days');
  INSERT INTO app.price_versions (id, booking_id, total_cents) VALUES (pv2, bk2, 15000);
  UPDATE app.bookings SET price_version_id = pv2 WHERE id = bk2;
  PERFORM app.set_booking_status(bk2, 'confirmed');
  INSERT INTO app.shares (id, booking_id, from_driver_id, commission_bp) VALUES (sh2, bk2, a, 1000);
  RESET ROLE;
  UPDATE app.shares SET expires_at = now() - interval '1 minute' WHERE id = sh2;
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', d::text, true);
  SELECT count(*) INTO n FROM app.my_offers() WHERE share_id = sh2; ASSERT n = 0, 'Une offre expirée est encore proposée';

  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END
$test$;
