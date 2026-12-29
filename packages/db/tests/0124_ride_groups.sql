-- Test : groupe réparti sur plusieurs véhicules. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := 'a1240000-0000-4000-8000-00000000000a'; y uuid := 'a1240000-0000-4000-8000-00000000000b'; z uuid := 'a1240000-0000-4000-8000-00000000000c';
  cl uuid := gen_random_uuid(); cl2 uuid := gen_random_uuid(); g uuid := gen_random_uuid(); g2 uuid := gen_random_uuid();
  o uuid[] := ARRAY[gen_random_uuid(), gen_random_uuid(), gen_random_uuid()]; r uuid[] := ARRAY[gen_random_uuid(), gen_random_uuid(), gen_random_uuid()]; two uuid[] := ARRAY[gen_random_uuid(), gen_random_uuid()]; alone uuid := gen_random_uuid();
  ids uuid[]; i int; pv uuid; v uuid; t text; t2 text; q record; x record; n int; msg text; s uuid[]; at timestamptz := now() + interval '5 days';
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'Chauffeur A fictif', 'driver'), (y, 'Chauffeur Y fictif', 'driver'), (z, 'Chauffeur Z fictif', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-124-a', 'Fictif A', 'verified'), (y, 'fictif-124-y', 'Fictif Y', 'verified'), (z, 'fictif-124-z', 'Fictif Z', 'verified');
  INSERT INTO app.vehicles (driver_id, make, model, plate, category, seats) VALUES (y, 'Fictif', 'Van', 'FY-124-YY', 'van', 8), (z, 'Fictif', 'Van', 'FZ-124-ZZ', 'van', 8);
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user;
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl, a, 'Groupe fictif'), (cl2, a, 'Autre fictif');
  ids := o || r || two || alone;
  FOR i IN 1..9 LOOP
    INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at, passengers, luggage, vehicle_category)
    VALUES (ids[i], a, CASE WHEN i = 9 THEN cl2 ELSE cl END, 'own', 'draft', CASE WHEN i BETWEEN 4 AND 6 THEN 'Hôtel' ELSE 'Aéroport' END, CASE WHEN i BETWEEN 4 AND 6 THEN 'Aéroport' ELSE 'Hôtel' END,
      at + CASE WHEN i BETWEEN 4 AND 6 THEN interval '2 days' WHEN i > 6 THEN interval '3 days' ELSE interval '0' END, 7, 5, 'van');
    pv := gen_random_uuid(); INSERT INTO app.price_versions (id, booking_id, total_cents) VALUES (pv, ids[i], 1000 * i); UPDATE app.bookings SET price_version_id = pv WHERE id = ids[i];
    PERFORM app.set_booking_status(ids[i], 'quoted');
  END LOOP;

  -- Réunir : même client, même trajet, retour après l'aller ; le même envoi ne change rien
  PERFORM app.link_ride_group(g, o, r); PERFORM app.link_ride_group(g, o, r); PERFORM app.link_ride_group(g2, two);
  FOREACH msg IN ARRAY ARRAY['un seul', 'deux trajets', 'deux clients', 'retour avant', 'déjà ailleurs'] LOOP
    BEGIN
      PERFORM app.link_ride_group(gen_random_uuid(), CASE msg WHEN 'un seul' THEN ARRAY[alone] WHEN 'deux trajets' THEN ARRAY[o[1], r[1]] WHEN 'deux clients' THEN ARRAY[two[1], alone] WHEN 'retour avant' THEN r ELSE two END, CASE msg WHEN 'retour avant' THEN o END);
      ASSERT false, format('Groupe accepté : %s', msg);
    EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
  END LOOP;
  SELECT count(*), sum(m.total_cents), min(m.vehicles), min(m.people) INTO x FROM app.my_ride_group(o[2]) m; ASSERT x.count = 6 AND x.sum = 21000 AND x.min = 3, format('Groupe vu : %s', x);
  SELECT * INTO x FROM app.my_ride_group(o[2]) m WHERE m.id = r[2]; ASSERT x.is_return AND x.position = 2 AND x.people = 21 AND NOT x.offered AND x.taker IS NULL, format('Retour du véhicule 2 : %s', x);
  SELECT count(*) INTO n FROM app.my_ride_group(alone); ASSERT n = 0, 'Course simple';
  SELECT c.token INTO t FROM app.create_quote(o[1]) c; SELECT c.token INTO t2 FROM app.create_quote(r[3]) c;
  BEGIN PERFORM app.quote_ride_group(t); msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Devis lu hors serveur';
  BEGIN PERFORM app.accept_group_quote(t, 21000); msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Devis accepté hors serveur';
  BEGIN PERFORM app.public_ride_group('x'); msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Suivi lu hors serveur';
  BEGIN PERFORM 1 FROM app.ride_group_members; msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Table lue directement';
  -- Rien à proposer tant que le client n'a pas dit oui
  ASSERT app.share_ride_group(o[1], 1000) = '{}', 'Devis proposé au réseau';

  -- Un autre chauffeur ne réunit rien, ne voit rien, ne partage rien
  PERFORM set_config('app.user_id', z::text, true);
  BEGIN PERFORM app.link_ride_group(g, o, r); msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Courses d''un autre';
  BEGIN PERFORM app.share_ride_group(o[1], 1000); msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Groupe d''un autre partagé';
  SELECT count(*) INTO n FROM app.my_ride_group(o[1]); ASSERT n = 0, 'Groupe d''un autre visible';
  RESET ROLE;

  -- Devis : un seul prix ; s'il a changé, rien n'est accepté
  SELECT count(*), sum(k.total_cents) INTO x FROM app.quote_ride_group(t) k WHERE NOT k.accepted; ASSERT x.count = 6 AND x.sum = 21000, 'Devis du groupe';
  BEGIN PERFORM app.accept_group_quote(t, 20999); msg := 'fait'; EXCEPTION WHEN SQLSTATE 'P0001' THEN msg := 'refus'; END;
  ASSERT msg = 'refus' AND (SELECT count(*) FROM app.bookings WHERE id = ANY (o || r) AND status = 'quoted') = 6, 'Prix changé';
  SELECT * INTO q FROM app.accept_group_quote(t, 21000); ASSERT q.booking_id = o[1] AND q.reservation_number LIKE '%BR-%-00001', format('Bon du véhicule 1 : %s', q);
  ASSERT (SELECT count(*) FROM app.bookings WHERE id = ANY (o || r) AND status = 'confirmed') = 6 AND (SELECT count(*) FROM app.documents WHERE booking_id = ANY (o || r)) = 12, 'Six courses, douze bons';
  ASSERT (SELECT state FROM app.quote_public(t2)) = 'revoked', 'Second lien encore valable';
  SELECT * INTO x FROM app.quote_ride_group(t) k WHERE k.is_return AND k.position = 3; ASSERT x.accepted AND x.reservation_number LIKE '%BR-%-00006', format('Dernier véhicule : %s', x);
  SELECT count(*), min(body) INTO x FROM app.notifications WHERE recipient_id = a AND kind = 'quote_accepted'; ASSERT x.count = 1 AND x.min LIKE '%groupe · 6 courses%', format('Un seul message : %s', x);
  SELECT * INTO x FROM app.accept_group_quote(t, 21000); ASSERT x.reservation_number = q.reservation_number AND (SELECT count(*) FROM app.documents WHERE booking_id = ANY (o || r)) = 12, 'Double clic';

  -- Un véhicule annulé avant l'accord : il sort du devis ; un seul restant redevient un devis simple
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user;
  SELECT c.token INTO t FROM app.create_quote(two[1]) c; PERFORM app.set_booking_status(two[2], 'cancelled');

  -- Proposer les autres : le véhicule 1 est gardé, à l'aller et au retour
  FOREACH i IN ARRAY ARRAY[100, 2500] LOOP
    BEGIN PERFORM app.share_ride_group(o[1], i); msg := 'fait'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Commission hors plage';
  END LOOP;
  s := app.share_ride_group(o[1], 1000); ASSERT cardinality(s) = 4, format('Quatre offres : %s', s);
  ASSERT app.share_ride_group(o[1], 1000) = '{}', 'Offres en double';
  SELECT count(*) INTO n FROM app.my_ride_group(o[1]) m WHERE m.offered; ASSERT n = 4, 'Offres affichées';
  RESET ROLE;
  SELECT count(*) INTO n FROM app.quote_ride_group(t); ASSERT n = 0, 'Véhicule annulé encore au devis';
  ASSERT (SELECT count(*) FROM app.shares WHERE booking_id IN (o[1], r[1])) = 0, 'Véhicule gardé proposé';
  SELECT count(*), min(title) INTO x FROM app.notifications WHERE recipient_id = z AND kind = 'new_offer'; ASSERT x.count = 1 AND x.min = 'Groupe : 4 courses disponibles', format('Un seul message par collègue : %s', x);

  -- Un collègue prend un véhicule par trajet, pas deux
  PERFORM set_config('app.user_id', z::text, true); SET LOCAL ROLE app_user;
  PERFORM app.accept_share(s[1]);
  BEGIN PERFORM app.accept_share(s[2]); msg := 'fait'; EXCEPTION WHEN SQLSTATE 'P0001' THEN msg := SQLERRM; END; ASSERT msg LIKE '%même groupe%', format('Deux véhicules à la fois : %s', msg);
  PERFORM app.accept_share(s[3]);
  SELECT count(*) INTO n FROM app.my_ride_group(o[2]); ASSERT n = 0, 'Groupe visible par le collègue';
  PERFORM set_config('app.user_id', y::text, true); PERFORM app.accept_share(s[2]);
  PERFORM set_config('app.user_id', a::text, true);
  SELECT string_agg(coalesce(m.taker, '-'), ',' ORDER BY m.is_return, m.position) INTO msg FROM app.my_ride_group(o[1]) m; ASSERT msg = '-,Fictif Z,Fictif Y,-,Fictif Z,-', format('Qui conduit : %s', msg);
  RESET ROLE;

  -- Suivi du client : chaque véhicule a son lien
  SELECT tracking_token INTO t FROM app.bookings WHERE id = o[1];
  SELECT count(*), count(*) FILTER (WHERE k.here), count(DISTINCT k.token) INTO x FROM app.public_ride_group(t) k; ASSERT x.count = 6, format('Suivi : %s', x);
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
