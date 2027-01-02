-- Test : une course partagée demande un véhicule avec assez de places, et un collègue choisi doit pouvoir la faire.
-- Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := '85000000-0000-4000-8000-00000000000a';  -- détient les courses
  v uuid := '85000000-0000-4000-8000-00000000000b';  -- van 8 places, siège enfant
  s uuid := '85000000-0000-4000-8000-00000000000c';  -- berline 4 places, et un van désactivé
  n0 uuid := '85000000-0000-4000-8000-00000000000d'; -- aucun véhicule déclaré
  cl uuid := gen_random_uuid(); big uuid := gen_random_uuid(); small uuid := gen_random_uuid(); kid uuid := gen_random_uuid();
  pv uuid; b uuid; sh uuid := gen_random_uuid(); sh2 uuid := gen_random_uuid(); n int; msg text;
BEGIN
  INSERT INTO app.profiles (id, display_name) VALUES (a, 'A fictif'), (v, 'V fictif'), (s, 'S fictif'), (n0, 'N fictif');
  INSERT INTO app.drivers (id, slug, company_name, city, status) VALUES
    (a, 'fictif-85-a', 'Fictif A', 'Nantes', 'verified'), (v, 'fictif-85-v', 'Fictif V', 'Nantes', 'verified'),
    (s, 'fictif-85-s', 'Fictif S', 'Nantes', 'verified'), (n0, 'fictif-85-n', 'Fictif N', 'Nantes', 'verified');
  INSERT INTO app.vehicles (driver_id, make, model, category, seats, is_active) VALUES
    (v, 'Fictif', 'Van', 'van', 8, true), (s, 'Fictif', 'Berline', 'berline', 4, true), (s, 'Fictif', 'Ancien van', 'van', 8, false);
  INSERT INTO app.driver_options (driver_id, kind, price_cents, available) VALUES (v, 'child_seat', 0, true), (s, 'child_seat', 0, false);

  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl, a, 'Client fictif');
  FOREACH b IN ARRAY ARRAY[big, small, kid] LOOP
    INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at, passengers)
    VALUES (b, a, cl, 'own', 'draft', 'Départ fictif', 'Arrivée fictive', now() + interval '2 days', CASE WHEN b = big THEN 6 ELSE 2 END);
    pv := gen_random_uuid();
    INSERT INTO app.price_versions (id, booking_id, total_cents) VALUES (pv, b, 7000);
    UPDATE app.bookings SET price_version_id = pv WHERE id = b;
    IF b = kid THEN INSERT INTO app.booking_options (booking_id, kind, quantity) VALUES (b, 'child_seat', 1); END IF;
    PERFORM app.set_booking_status(b, 'confirmed');
  END LOOP;

  -- Un collègue choisi qui ne peut pas faire la course : refus immédiat, avec la raison
  BEGIN
    INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp, expires_at) VALUES (big, a, s, 1000, now() + interval '1 hour');
    msg := 'accepté';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN msg := SQLERRM; END;
  ASSERT msg = 'Collègue sans assez de places', 'Collègue trop petit : ' || msg;
  BEGIN
    INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp, expires_at) VALUES (kid, a, s, 1000, now() + interval '1 hour');
    msg := 'accepté';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN msg := SQLERRM; END;
  ASSERT msg = 'Collègue sans l''option demandée', 'Collègue sans option : ' || msg;

  INSERT INTO app.shares (id, booking_id, from_driver_id, commission_bp, expires_at) VALUES (sh, big, a, 1000, now() + interval '1 hour');
  INSERT INTO app.shares (id, booking_id, from_driver_id, to_driver_id, commission_bp, expires_at) VALUES (sh2, small, a, s, 1000, now() + interval '1 hour');

  -- S (4 places actives) : ni offre, ni alerte, ni acceptation pour 6 passagers ; la petite course reste possible
  PERFORM set_config('app.user_id', s::text, true);
  SELECT count(*) INTO n FROM app.my_offers() WHERE share_id = sh;  ASSERT n = 0, 'S voit une course trop grande';
  SELECT count(*) INTO n FROM app.my_offers() WHERE share_id = sh2; ASSERT n = 1, 'S ne voit plus une course à sa taille';
  SELECT count(*) INTO n FROM app.notifications WHERE share_id = sh; ASSERT n = 0, 'S est prévenu d''une course trop grande';
  BEGIN PERFORM app.accept_share(sh); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0001' THEN msg := SQLERRM; END;
  ASSERT msg = 'Pas assez de places', 'S accepte 6 passagers : ' || msg;
  PERFORM app.accept_share(sh2);

  -- La règle n'est pas une source d'information sur les véhicules des autres
  BEGIN PERFORM app.driver_has_seats(v, 6::smallint); msg := 'lu'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END;
  ASSERT msg = 'refus', 'app_user lit la capacité d''un collègue';

  -- Sans véhicule déclaré, rien ne permet de refuser ; le van accepte
  PERFORM set_config('app.user_id', n0::text, true);
  SELECT count(*) INTO n FROM app.my_offers() WHERE share_id = sh; ASSERT n = 1, 'N sans véhicule déclaré ne voit plus les offres';
  PERFORM set_config('app.user_id', v::text, true);
  SELECT count(*) INTO n FROM app.notifications WHERE share_id = sh; ASSERT n = 1, 'V n''est pas prévenu';
  PERFORM app.accept_share(sh);
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
