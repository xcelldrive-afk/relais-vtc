-- Test : bon de commande réglementaire et factures en règle. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  x uuid := 'a1190000-0000-4000-8000-000000000001'; a uuid := 'a1190000-0000-4000-8000-00000000000a'; z uuid := 'a1190000-0000-4000-8000-00000000000b';
  base jsonb; bk uuid; bk2 uuid; bk3 uuid; tok text; tok2 text; j jsonb; k text; msg text; d app.documents; n int; f text; cid uuid; sh uuid;
BEGIN
  INSERT INTO app.profiles (id, display_name, email, role) VALUES (x, 'XCELL fictif', 'x@example.test', 'admin');
  INSERT INTO app.profiles (id, display_name, email, phone) VALUES (a, 'A fictif', 'a@example.test', '+33600000191'), (z, 'Z fictif', 'z@example.test', '+33600000192');
  INSERT INTO app.drivers (id, slug, company_name, status, billing_address, siret, vat_regime, vat_number, vtc_registry) VALUES
    (a, 'fictif-119-a', 'Fictif A', 'verified', '1 rue Exemple, 44000 Nantes', '12345678900011', 'assujetti', 'FR00123456789', 'EVTC000000001'), (z, 'fictif-119-z', 'Fictif Z', 'verified', '2 rue Exemple, 44000 Nantes', '22345678900011', NULL, NULL, 'EVTC000000002');
  INSERT INTO app.vehicles (driver_id, make, model, seats, plate) VALUES (a, 'Marque', 'Modèle', 4, 'AA-000-AA'), (z, 'Autre', 'Modèle', 4, 'BB-000-BB');
  INSERT INTO app.driver_letterheads (driver_id, legal_form, capital) VALUES (a, 'SASU', '1 000 €');
  base := jsonb_build_object('slug', 'fictif-119-a', 'clientName', 'Client Fictif', 'phone', '+33600000119', 'email', 'client@example.test',
    'pickupLabel', '3 rue du Départ, Nantes', 'pickupLon', -1.55, 'pickupLat', 47.21, 'dropoffLabel', 'Aéroport', 'dropoffLon', -1.61, 'dropoffLat', 47.15,
    'pickupAt', now() + interval '2 days', 'passengers', 2, 'luggage', 1, 'totalCents', 6000, 'distanceM', 9000, 'durationS', 1800);
  SELECT booking_id INTO bk FROM app.public_booking_request(base);
  SELECT tracking_token INTO tok FROM app.bookings WHERE id = bk;

  -- Bon : seulement une fois la course confirmée ; les sept mentions ; heure de réservation enregistrée, pas saisie
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user;
  ASSERT app.my_order_form(bk) IS NULL, 'Bon avant confirmation';
  RESET ROLE; ASSERT app.public_order_form(tok) IS NULL, 'Bon du client avant confirmation';
  PERFORM app.set_booking_status(bk, 'confirmed');
  SET LOCAL ROLE app_user; j := app.my_order_form(bk); RESET ROLE;
  ASSERT j->'seller'->>'name' = 'Fictif A' AND j->'seller'->>'vtcRegistry' = 'EVTC000000001' AND j->'seller'->>'siret' = '12345678900011' AND j->>'sellerPhone' = '+33600000191'
    AND j->>'client' = 'Client Fictif' AND j->>'phone' = '+33600000119' AND (j->>'bookedAt')::timestamptz = (SELECT created_at FROM app.bookings WHERE id = bk)
    AND (j->>'pickupAt')::timestamptz > now() AND j->>'pickup' LIKE '3 rue%' AND j->>'plate' = 'AA-000-AA' AND (j->>'totalCents')::int = 6000, format('Bon : %s', j);
  ASSERT app.public_order_form(tok)->>'phone' = '+33600000119' AND app.public_order_form('inconnu') IS NULL, 'Bon du client';
  PERFORM set_config('app.user_id', z::text, true); SET LOCAL ROLE app_user; ASSERT app.my_order_form(bk) IS NULL, 'Bon lu par un autre chauffeur'; RESET ROLE;

  -- Société du client : pendant la course seulement, contrôlée, effaçable
  ASSERT app.public_billing(tok) IS NOT NULL AND app.public_set_billing(tok, 'Société Fictive', '9 rue Exemple, 75001 Paris', '333333333'), 'Société enregistrée';
  ASSERT NOT app.public_set_billing('inconnu', 'Société', '9 rue Exemple', NULL), 'Lien inconnu';
  BEGIN PERFORM app.public_set_billing(tok, 'Société', '9 rue Exemple', '12'); msg := 'fait'; EXCEPTION WHEN check_violation THEN msg := 'refus'; END; ASSERT msg = 'refus', 'SIREN faux';

  -- Facture : options et attente détaillées, client professionnel, série de test à part
  INSERT INTO app.booking_options (booking_id, kind, quantity) VALUES (bk, 'child_seat', 2);
  ALTER TABLE app.price_versions DISABLE TRIGGER USER;
  UPDATE app.price_versions SET breakdown = '{"lines":[{"label":"Prise en charge","cents":5000},{"label":"Siège enfant × 2","cents":1000}]}' WHERE booking_id = bk;
  ALTER TABLE app.price_versions ENABLE TRIGGER USER;
  ALTER TABLE app.bookings DISABLE TRIGGER USER;
  UPDATE app.bookings SET status = 'completed', assigned_driver_id = a, waiting_billed_cents = 2000, waiting_slice_cents = 1000 WHERE id = bk;
  ALTER TABLE app.bookings ENABLE TRIGGER USER;
  PERFORM set_config('app.user_id', a::text, true); PERFORM app.close_ride(bk);
  SELECT * INTO d FROM app.documents WHERE booking_id = bk AND kind = 'facture';
  ASSERT d.number LIKE 'TEST-FA-%-00001' AND d.test_mode AND d.amount_cents = 8000, format('Série de test : %s', d.number);
  ASSERT jsonb_array_length(d.lines) = 3 AND (d.lines->0->>'unit')::int = 5000 AND d.lines->0->>'label' LIKE 'Transport de personnes : 3 rue%' AND d.lines->1 @> '{"label":"Siège enfant","qty":200,"unit":500}' AND d.lines->2 @> '{"qty":200,"unit":1000}', format('Lignes : %s', d.lines);
  ASSERT (SELECT sum((l->>'qty')::int * (l->>'unit')::int / 100) FROM jsonb_array_elements(d.lines) l) = d.amount_cents, 'Somme des lignes';
  ASSERT d.recipient @> '{"name":"Société Fictive","contact":"Client Fictif","siret":"333333333"}' AND d.recipient_label = 'Société Fictive', format('Client : %s', d.recipient);
  ASSERT (SELECT count(*) FROM app.booking_billing) = 0 AND app.public_billing(tok) IS NULL AND NOT app.public_set_billing(tok, 'Autre', '9 rue Exemple', NULL), 'Société effacée après la facture';
  ASSERT app.public_invoice_details(tok)->'recipient'->>'name' = 'Société Fictive', 'Détail pour le client';

  -- Une facture émise ne change plus, même si la société change
  UPDATE app.drivers SET company_name = 'Nouveau nom', billing_address = '5 rue Neuve, 44000 Nantes' WHERE id = a;
  ASSERT (SELECT seller->>'name' FROM app.public_ride_invoice(tok)) = 'Fictif A' AND (SELECT seller->>'address' FROM app.document_letterhead(d.id)) LIKE '1 rue%', 'Société figée';
  FOREACH f IN ARRAY ARRAY['number = ''X''', 'amount_cents = 1', 'seller = ''{}''', 'lines = ''[]''', 'vat_bp = 0', 'recipient_label = ''X''', 'test_mode = false'] LOOP
    BEGIN EXECUTE format('UPDATE app.documents SET %s WHERE id = %L', f, d.id); msg := 'fait'; EXCEPTION WHEN SQLSTATE 'P0001' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Facture modifiée : ' || f;
  END LOOP;

  -- Course confiée : le collègue a le bon à son nom, sans prix ; il le perd à la fin. Sa facture attend sa société, puis se complète une fois.
  SELECT booking_id INTO bk2 FROM app.public_booking_request(base || jsonb_build_object('phone', '+33600000120'));
  SELECT tracking_token INTO tok2 FROM app.bookings WHERE id = bk2;
  PERFORM app.set_booking_status(bk2, 'confirmed');
  INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp, status, expires_at) VALUES (bk2, a, z, 1000, 'accepted', now() + interval '1 day') RETURNING id INTO sh;
  ALTER TABLE app.bookings DISABLE TRIGGER USER; UPDATE app.bookings SET status = 'accepted', assigned_driver_id = z WHERE id = bk2; ALTER TABLE app.bookings ENABLE TRIGGER USER;
  PERFORM set_config('app.user_id', z::text, true); SET LOCAL ROLE app_user; j := app.my_order_form(bk2); RESET ROLE;
  ASSERT j->'seller'->>'name' = 'Fictif Z' AND j->>'plate' = 'BB-000-BB' AND j->>'phone' = '+33600000120' AND j->>'totalCents' IS NULL, format('Bon du collègue : %s', j);
  ASSERT app.public_order_form(tok2) IS NULL, 'Bon du client pour une course confiée';
  ALTER TABLE app.bookings DISABLE TRIGGER USER; UPDATE app.bookings SET status = 'completed' WHERE id = bk2; ALTER TABLE app.bookings ENABLE TRIGGER USER;
  PERFORM app.close_ride(bk2); ASSERT app.my_order_form(bk2) IS NULL, 'Bon du collègue après la course';
  SELECT * INTO d FROM app.documents WHERE booking_id = bk2 AND issuer_driver_id = z;
  ASSERT d.seller IS NULL AND d.vat_bp IS NULL AND d.recipient->>'name' = 'Nouveau nom' AND d.recipient->>'vat' = 'FR00123456789' AND d.lines->0->>'label' LIKE 'Sous-traitance%', 'Sous-traitance en attente';
  INSERT INTO app.driver_letterheads (driver_id, legal_form, owner_name) VALUES (z, 'EI', 'Z Fictif'); UPDATE app.drivers SET vat_regime = 'franchise' WHERE id = z;
  SELECT * INTO d FROM app.documents WHERE id = d.id; ASSERT d.seller->>'ownerName' = 'Z Fictif' AND d.vat_bp = 0, 'Société complétée';

  -- Client professionnel du fichier ; une course annulée ne garde pas la société demandée ; effacement
  SELECT booking_id INTO bk3 FROM app.public_booking_request(base || jsonb_build_object('phone', '+33600000121'));
  SELECT client_id INTO cid FROM app.bookings WHERE id = bk3;
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user; UPDATE app.clients SET company = 'Hôtel Fictif', billing_address = '8 rue Exemple, Nantes', billing_siret = '44444444400011' WHERE id = cid; RESET ROLE;
  PERFORM app.set_booking_status(bk3, 'confirmed'); PERFORM app.public_set_billing((SELECT tracking_token FROM app.bookings WHERE id = bk3), 'Société', '9 rue Exemple', NULL);
  ASSERT (SELECT count(*) FROM app.booking_billing) = 1, 'Société demandée';
  PERFORM app.set_booking_status(bk3, 'cancelled'); ASSERT (SELECT count(*) FROM app.booking_billing) = 0, 'Société gardée après annulation';
  UPDATE app.clients SET full_name = 'Client effacé' WHERE id = cid;
  ASSERT (SELECT company IS NULL AND billing_address IS NULL AND billing_siret IS NULL FROM app.clients WHERE id = cid), 'Société d''un client effacé';

  -- Vraies factures : XCELL seulement, accord du comptable, numéros depuis 1
  SET LOCAL ROLE app_user;
  BEGIN PERFORM app.admin_set_billing_live(true, true); msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Ouvert par un chauffeur';
  PERFORM set_config('app.user_id', x::text, true);
  BEGIN PERFORM app.admin_set_billing_live(true, false); msg := 'fait'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Ouvert sans accord';
  ASSERT (app.admin_billing_state()->>'live')::boolean IS FALSE, 'Fermé au départ';
  PERFORM app.admin_set_billing_live(true, true); RESET ROLE;
  SELECT app.next_document_number(a, 'facture') INTO k; ASSERT k LIKE 'FA-%-00001', format('Première vraie facture : %s', k);
  PERFORM set_config('app.user_id', a::text, true);
  SELECT booking_id INTO bk3 FROM app.public_booking_request(base || jsonb_build_object('phone', '+33600000122'));
  ALTER TABLE app.bookings DISABLE TRIGGER USER; UPDATE app.bookings SET status = 'completed', assigned_driver_id = a WHERE id = bk3; ALTER TABLE app.bookings ENABLE TRIGGER USER;
  PERFORM app.close_ride(bk3); SELECT * INTO d FROM app.documents WHERE booking_id = bk3;
  ASSERT d.number LIKE 'FA-%-00002' AND NOT d.test_mode AND d.recipient->>'name' = 'Client Fictif' AND jsonb_array_length(d.lines) = 1, 'Vraie facture';
  ASSERT (SELECT bool_and(test_mode) FROM app.ledger_transactions), 'Registre toujours en test';

  FOREACH f IN ARRAY ARRAY['app.order_form(app.bookings,boolean)', 'app.public_order_form(text)', 'app.public_billing(text)', 'app.public_set_billing(text,text,text,text)', 'app.invoice_lines(app.bookings,text,bigint,boolean)', 'app.public_invoice_details(text)', 'app.next_document_number(uuid,app.document_kind)', 'app.client_invoice_id(app.bookings)', 'app.public_ride_invoice(text)'] LOOP
    ASSERT NOT has_function_privilege('app_user', f, 'EXECUTE'), f || ' ouverte';
  END LOOP;
  ASSERT NOT has_table_privilege('app_user', 'app.booking_billing', 'SELECT') AND NOT has_table_privilege('app_user', 'app.documents', 'UPDATE'), 'Tables ouvertes';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
