-- Test : devis en ligne, acceptation par le client, numérotation des bons (données fictives).
-- À lancer sur une branche de test, jamais sur main. Résultat attendu : ERROR TESTS_OK (tout est annulé).
DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';  -- détenteur de la course
  b uuid := '22222222-2222-2222-2222-222222222222';  -- autre chauffeur
  cl uuid := gen_random_uuid(); bk uuid := gen_random_uuid(); pv uuid := gen_random_uuid();
  bk2 uuid := gen_random_uuid(); pv2 uuid := gen_random_uuid();
  tok text; tok_old text; exp timestamptz; yr text := to_char(now() AT TIME ZONE 'Europe/Paris', 'YYYY');
  q record; r record; r2 record; n int; failed boolean; st app.booking_status; t text;
BEGIN
  INSERT INTO app.profiles (id, display_name, role, phone) VALUES
    (a, 'Chauffeur A (test)', 'driver', '+33600000001'), (b, 'Chauffeur B (test)', 'driver', NULL);
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'test-a', 'Test A', 'verified'), (b, 'test-b', 'Test B', 'verified');

  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl, a, 'Client fictif');
  INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at, passengers, luggage)
  VALUES (bk, a, cl, 'own', 'draft', 'Gare de Nantes', 'Aéroport', now() + interval '5 days', 3, 4);
  INSERT INTO app.booking_options (booking_id, kind, quantity) VALUES (bk, 'child_seat', 1);
  INSERT INTO app.booking_passengers (booking_id, full_name, phone) VALUES (bk, 'Passager fictif', '+33600000009');
  INSERT INTO app.price_versions (id, booking_id, total_cents) VALUES (pv, bk, 8500);
  UPDATE app.bookings SET price_version_id = pv WHERE id = bk;
  PERFORM app.set_booking_status(bk, 'quoted');

  -- 1. Seul le détenteur crée un devis
  PERFORM set_config('app.user_id', b::text, true);
  failed := false;
  BEGIN PERFORM app.create_quote(bk); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Un autre chauffeur a pu créer un devis';
  PERFORM set_config('app.user_id', a::text, true);
  SELECT c.token, c.expires_at INTO tok_old, exp FROM app.create_quote(bk) c;
  ASSERT tok_old ~ '^[A-Za-z0-9_-]{32}$', format('Jeton mal formé : %s', tok_old);
  ASSERT exp BETWEEN now() + interval '47 hours' AND now() + interval '49 hours', 'Validité différente de 48 h';
  SELECT count(*) INTO n FROM app.quotes WHERE booking_id = bk; ASSERT n = 1, 'Le détenteur ne voit pas son devis';

  -- 2. Nouveau devis : l'ancien lien est révoqué ; le jeton n'est jamais stocké en clair
  SELECT c.token INTO tok FROM app.create_quote(bk) c;
  RESET ROLE;
  SELECT count(*) INTO n FROM app.quotes WHERE encode(token_hash, 'escape') LIKE '%' || tok || '%'; ASSERT n = 0, 'Jeton stocké en clair';
  SELECT * INTO q FROM app.quote_public(tok_old); ASSERT q.state = 'revoked', format('Ancien lien : %s au lieu de revoked', q.state);

  -- 3. Un navigateur ou un chauffeur ne peut pas appeler les fonctions du client
  SET LOCAL ROLE app_user;
  failed := false;
  BEGIN PERFORM app.quote_public(tok); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'app_user peut lire un devis par jeton';
  failed := false;
  BEGIN PERFORM app.accept_quote(tok); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'app_user peut accepter un devis';
  failed := false;
  BEGIN PERFORM app.next_document_number(a, 'facture'); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'app_user peut tirer un numéro de document';
  RESET ROLE;

  -- 4. Le client voit le devis : prix figé, sans notes ni détail
  SELECT * INTO q FROM app.quote_public(tok);
  ASSERT q.state = 'open', format('État %s au lieu de open', q.state);
  ASSERT q.total_cents = 8500, 'Le prix du devis n''est pas le prix figé';
  ASSERT q.company_name = 'Test A' AND q.driver_phone = '+33600000001' AND q.client_name = 'Client fictif', 'Coordonnées du devis inattendues';
  ASSERT q.passengers = 3 AND q.luggage = 4 AND q.options = '{"child_seat": 1}'::jsonb, 'Détails de la course inattendus';
  SELECT * INTO q FROM app.quote_public('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'); ASSERT q IS NULL OR q.state IS NULL, 'Jeton inconnu : une ligne renvoyée';

  -- 5. Acceptation : course confirmée, bons numérotés, détenteur prévenu
  SELECT * INTO r FROM app.accept_quote(tok);
  ASSERT r.booking_id = bk, 'Mauvaise course';
  ASSERT r.order_number = 'BC-' || yr || '-00001', format('Bon de commande : %s', r.order_number);
  ASSERT r.reservation_number = 'BR-' || yr || '-00001', format('Bon de réservation : %s', r.reservation_number);
  SELECT status INTO st FROM app.bookings WHERE id = bk; ASSERT st = 'confirmed', format('Statut %s au lieu de confirmed', st);
  SELECT count(*) INTO n FROM app.documents WHERE booking_id = bk AND issuer_driver_id = a AND recipient_label = 'Client fictif'; ASSERT n = 2, 'Bons non créés';
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = a AND kind = 'quote_accepted'; ASSERT n = 1, 'Détenteur non prévenu';
  SELECT body INTO t FROM app.notifications WHERE recipient_id = a AND kind = 'quote_accepted';
  ASSERT t LIKE 'Client fictif a accepté le devis du % · 85,00 €', format('Texte inattendu : %s', t);
  SELECT count(*) INTO n FROM app.audit_logs WHERE action = 'quote.accepted' AND entity_id = bk; ASSERT n = 1, 'Acceptation non journalisée';

  -- 6. Double clic : mêmes numéros, rien de plus
  SELECT * INTO r2 FROM app.accept_quote(tok);
  ASSERT r2.reservation_number = r.reservation_number AND r2.order_number = r.order_number AND r2.accepted_at = r.accepted_at, 'Deuxième acceptation différente';
  SELECT count(*) INTO n FROM app.documents WHERE booking_id = bk; ASSERT n = 2, 'Bons créés deux fois';
  SELECT * INTO q FROM app.quote_public(tok); ASSERT q.state = 'accepted' AND q.reservation_number = r.reservation_number, 'État accepté non visible';

  -- 7. Course déjà confirmée : plus de devis
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  failed := false;
  BEGIN PERFORM app.create_quote(bk); EXCEPTION WHEN OTHERS THEN failed := true; END;
  ASSERT failed, 'Devis créé sur une course confirmée';

  -- 8. Devis expiré : refusé ; la numérotation continue sans trou
  INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at)
  VALUES (bk2, a, cl, 'own', 'draft', 'Gare', 'Centre', now() + interval '1 day');
  INSERT INTO app.price_versions (id, booking_id, total_cents) VALUES (pv2, bk2, 4000);
  UPDATE app.bookings SET price_version_id = pv2 WHERE id = bk2;
  SELECT c.token, c.expires_at INTO tok, exp FROM app.create_quote(bk2) c;
  ASSERT exp <= now() + interval '1 day', 'Validité au-delà de la prise en charge';
  SELECT status INTO st FROM app.bookings WHERE id = bk2; ASSERT st = 'quoted', 'Course brouillon non passée en devis';
  RESET ROLE;
  UPDATE app.quotes SET expires_at = now() - interval '1 second' WHERE booking_id = bk2;
  SELECT * INTO q FROM app.quote_public(tok); ASSERT q.state = 'expired', format('État %s au lieu de expired', q.state);
  failed := false;
  BEGIN PERFORM app.accept_quote(tok); EXCEPTION WHEN raise_exception THEN failed := true; END;
  ASSERT failed, 'Devis expiré accepté';
  UPDATE app.quotes SET expires_at = now() + interval '1 hour' WHERE booking_id = bk2;
  SELECT * INTO r FROM app.accept_quote(tok);
  ASSERT r.reservation_number = 'BR-' || yr || '-00002', format('Numérotation : %s au lieu de BR-%s-00002', r.reservation_number, yr);

  -- 9. Course annulée après l'envoi : le lien n'est plus valable
  UPDATE app.quotes SET accepted_at = NULL WHERE booking_id = bk2;  -- simulation : devis ouvert sur une course annulée
  UPDATE app.bookings SET status = 'cancelled' WHERE id = bk2;
  SELECT * INTO q FROM app.quote_public(tok); ASSERT q.state = 'revoked', format('Course annulée : %s au lieu de revoked', q.state);

  RAISE EXCEPTION 'TESTS_OK';
END
$test$;
