-- Test : course confirmée par XCELL et proposée aux plus proches. Données fictives, tarifs d'essai, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  x uuid := 'a1180000-0000-4000-8000-000000000001'; a uuid := 'a1180000-0000-4000-8000-00000000000a'; z uuid := 'a1180000-0000-4000-8000-00000000000b'; far uuid := 'a1180000-0000-4000-8000-00000000000c';
  base jsonb; near jsonb := '[{"slug":"fictif-118-z","km":12},{"slug":"fictif-118-a","km":3},{"slug":"fictif-118-petit","km":1}]';
  r record; o app.orders; b app.bookings; bk uuid; bk2 uuid; tok text; n int; k text; msg text; j jsonb; tx uuid; t timestamptz := date_trunc('hour', now()) + interval '3 days';
BEGIN
  DELETE FROM app.email_queue; DELETE FROM app.notifications;
  INSERT INTO app.profiles (id, display_name, email, role) VALUES (x, 'XCELL fictif', 'x@example.test', 'admin');
  INSERT INTO app.profiles (id, display_name, email) VALUES (a, 'A fictif', 'a@example.test'), (z, 'Z fictif', 'z@example.test'), (far, 'Petit fictif', 'p@example.test');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-118-a', 'Fictif A', 'verified'), (z, 'fictif-118-z', 'Fictif Z', 'verified'), (far, 'fictif-118-petit', 'Fictif petit', 'verified');
  INSERT INTO app.vehicles (driver_id, make, model, seats) VALUES (a, 'Marque', 'Modèle', 4), (z, 'Marque', 'Modèle', 4), (far, 'Marque', 'Modèle', 1);
  base := jsonb_build_object('requestId', gen_random_uuid(), 'fingerprint', 'f1', 'zone', 'france', 'clientName', 'Client Fictif', 'phone', '+33600000118', 'email', 'client@example.test',
    'pickupLabel', 'Gare de Nantes', 'pickupLon', -1.54, 'pickupLat', 47.21, 'dropoffLabel', 'Aéroport', 'dropoffLon', -1.60, 'dropoffLat', 47.15,
    'pickupAt', t, 'passengers', 2, 'luggage', 1, 'totalCents', 5000, 'distanceM', 16000, 'durationS', 1800, 'near', near);

  -- Fermé par défaut ; ouverture refusée sans tarif ; seul XCELL règle
  BEGIN PERFORM app.place_order(base); msg := 'fait'; EXCEPTION WHEN SQLSTATE 'P0118' THEN msg := 'fermé'; END; ASSERT msg = 'fermé', 'Fermé au départ';
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user;
  BEGIN PERFORM app.admin_save_zone('{"zone":"france"}'); msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Tarif par un chauffeur';
  BEGIN PERFORM app.admin_orders(); msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Commandes lues par un chauffeur';
  BEGIN PERFORM 1 FROM app.orders; msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Table lue par un chauffeur';
  BEGIN PERFORM app.place_order(base); msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Commande hors serveur';
  PERFORM set_config('app.user_id', x::text, true);
  BEGIN PERFORM app.admin_order_settings(true, 2, 24, 60); msg := 'fait'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Ouvert sans tarif';
  PERFORM app.admin_save_zone('{"zone":"france","base_cents":500,"per_km_cents":200,"per_min_cents":0,"minimum_cents":2000,"night_pct":10,"night_from":20,"night_to":7,"sunday_pct":15,"van_pct":30,"options":{"booster":0}}');
  PERFORM app.admin_save_zone('{"zone":"dep:44","base_cents":700,"per_km_cents":210,"per_min_cents":0,"minimum_cents":2500,"night_pct":0,"night_from":20,"night_to":7,"sunday_pct":0,"van_pct":0}');
  PERFORM app.admin_save_zone('{"zone":"dep:44","base_cents":800,"per_km_cents":210,"per_min_cents":0,"minimum_cents":2500,"night_pct":0,"night_from":20,"night_to":7,"sunday_pct":0,"van_pct":0}');
  BEGIN PERFORM app.admin_save_zone('{"zone":"france","base_cents":500,"per_km_cents":200,"per_min_cents":0,"minimum_cents":2000,"night_pct":0,"night_from":20,"night_to":7,"sunday_pct":0,"van_pct":0,"options":{"waiting":5}}'); msg := 'fait'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Option inconnue';
  PERFORM app.admin_order_settings(true, 2, 24, 60);
  ASSERT jsonb_array_length(app.admin_zone_tariffs()->'zones') = 2 AND (app.admin_zone_tariffs()->'settings'->>'open')::boolean, 'Réglages lus';
  RESET ROLE;
  SELECT * INTO r FROM app.public_zone_tariff(ARRAY['dep:44', 'region:pays-de-la-loire', 'france']); ASSERT r.zone = 'dep:44' AND (r.tariff->>'baseCents')::int = 800, 'Département d''abord';
  SELECT * INTO r FROM app.public_zone_tariff(ARRAY['dep:75', 'france']); ASSERT r.zone = 'france' AND (r.tariff->>'vanPct')::int = 30, 'France entière sinon';
  ASSERT (SELECT count(*) FROM app.audit_logs WHERE entity = 'zone_tariffs' AND at >= now() - interval '1 minute') >= 3, 'Tarifs journalisés';

  -- Confirmée au client, proposée en même temps à ceux qui conviennent, XCELL prévenue ; deux envois : une seule commande
  SELECT * INTO r FROM app.place_order(base); tok := r.tracking_token; ASSERT r.offered = 2, format('Propositions : %s', r.offered);
  SELECT * INTO o FROM app.orders WHERE tracking_token = tok; ASSERT o.status = 'searching' AND o.total_cents = 5000, 'Commande confirmée';
  SELECT * INTO r FROM app.place_order(base); ASSERT r.tracking_token = tok AND (SELECT count(*) FROM app.orders) = 1, 'Double envoi';
  BEGIN PERFORM app.place_order(base || '{"fingerprint":"f2"}'); msg := 'fait'; EXCEPTION WHEN SQLSTATE 'P4090' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Même formulaire, autre trajet';
  ASSERT NOT EXISTS (SELECT 1 FROM app.order_offers WHERE driver_id = far), 'Voiture trop petite';
  ASSERT (SELECT count(*) FROM app.notifications WHERE title = 'Course à prendre') = 2 AND (SELECT count(*) FROM app.notifications WHERE recipient_id = x AND link = '/admin/courses/' || o.id) = 1, 'Tous prévenus';
  SELECT string_agg(kind || ':' || to_email, ',' ORDER BY kind, to_email) INTO k FROM app.claim_order_emails(); ASSERT k = 'order_alert:x@example.test,order_confirmed:client@example.test,order_offer:a@example.test,order_offer:z@example.test', format('E-mails : %s', k);
  PERFORM app.note_booking_visit(o.reference, 'google', '/trajets'); PERFORM set_config('app.user_id', x::text, true);
  ASSERT (SELECT requests || '/' || confirmed FROM app.admin_acquisition(7) WHERE page = '/trajets') = '1/1', 'Source de la commande';
  SELECT * INTO r FROM app.public_order(tok); ASSERT r.status = 'searching' AND r.can_cancel AND r.external IS NULL, 'Suivi du client';

  -- Le chauffeur voit le trajet, jamais le client ; un autre ne peut pas prendre une course qui ne lui est pas proposée
  PERFORM set_config('app.user_id', far::text, true); SET LOCAL ROLE app_user;
  ASSERT NOT EXISTS (SELECT 1 FROM app.my_order_offers()), 'Rien pour lui';
  BEGIN PERFORM app.accept_order(o.id); msg := 'fait'; EXCEPTION WHEN SQLSTATE 'P0118' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Course non proposée';
  PERFORM set_config('app.user_id', a::text, true);
  SELECT * INTO r FROM app.my_order_offers(); ASSERT r.order_id = o.id AND r.km = 3 AND r.free AND to_jsonb(r)::text NOT LIKE '%Client Fictif%' AND to_jsonb(r)::text NOT LIKE '%0600000118%', 'Offre sans coordonnées';
  bk := app.accept_order(o.id); ASSERT app.accept_order(o.id) = bk, 'Deux appuis';
  SELECT * INTO b FROM app.bookings WHERE id = bk; ASSERT b.status = 'accepted' AND b.source = 'public' AND b.assigned_driver_id = a AND b.tracking_token = tok AND b.reference = o.reference, 'Course créée, même lien';
  PERFORM set_config('app.user_id', z::text, true);
  BEGIN PERFORM app.accept_order(o.id); msg := 'fait'; EXCEPTION WHEN SQLSTATE 'P0118' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Un seul gagnant';
  ASSERT NOT EXISTS (SELECT 1 FROM app.my_order_offers()) AND NOT EXISTS (SELECT 1 FROM app.bookings WHERE id = bk), 'Le perdant ne voit plus rien';
  RESET ROLE;
  ASSERT NOT EXISTS (SELECT 1 FROM app.notifications WHERE title = 'Course à prendre'), 'Alertes retirées';
  PERFORM set_config('app.user_id', x::text, true); ASSERT (SELECT requests || '/' || confirmed FROM app.admin_acquisition(7) WHERE page = '/trajets') = '1/1', 'Source gardée, une seule fois';
  SELECT string_agg(kind, ',') INTO k FROM app.claim_email_batch(); ASSERT k = 'client_driver_found', format('Chauffeur trouvé : %s', k);
  ASSERT NOT EXISTS (SELECT 1 FROM app.public_order(tok)) AND (SELECT status FROM app.public_tracking(tok)) = 'accepted', 'Même lien, course ouverte';

  -- Ni annulation dans le dos du client, ni partage
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user;
  BEGIN PERFORM app.set_booking_status(bk, 'cancelled'); msg := 'fait'; EXCEPTION WHEN SQLSTATE 'P0118' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Annulation par le chauffeur';
  RESET ROLE;
  -- Agenda occupé : refus, sauf s'il insiste
  SELECT * INTO r FROM app.place_order(base || jsonb_build_object('requestId', gen_random_uuid(), 'phone', '+33600000128', 'near', '[]'::jsonb)); 
  SELECT * INTO o FROM app.orders WHERE tracking_token = r.tracking_token; ASSERT r.offered = 0, 'Personne : XCELL cherche';
  ASSERT (SELECT title FROM app.notifications WHERE link = '/admin/courses/' || o.id) = 'Course confirmée : trouve un chauffeur', 'Alerte sans chauffeur';
  PERFORM set_config('app.user_id', x::text, true); SET LOCAL ROLE app_user;
  ASSERT app.admin_offer_order(o.id, '[{"slug":"fictif-118-a"}]') = 0, 'Occupé : pas proposé d''office';
  ASSERT app.admin_offer_order(o.id, '[{"slug":"fictif-118-a"}]', false) = 1, 'Proposé à la main';
  PERFORM set_config('app.user_id', a::text, true); ASSERT NOT (SELECT free FROM app.my_order_offers()), 'Conflit signalé';
  BEGIN PERFORM app.accept_order(o.id); msg := 'fait'; EXCEPTION WHEN SQLSTATE 'P0119' THEN msg := 'occupé'; END; ASSERT msg = 'occupé', 'Agenda occupé';
  PERFORM app.decline_order(o.id); ASSERT NOT EXISTS (SELECT 1 FROM app.my_order_offers()), 'Refus';
  RESET ROLE;
  ASSERT EXISTS (SELECT 1 FROM app.notifications WHERE link = '/admin/courses/' || o.id AND title LIKE 'Plus aucun%'), 'XCELL prévenue du refus';

  -- Chauffeur extérieur : vérification obligatoire, le client voit qui vient, puis la course se clôt seule
  PERFORM set_config('app.user_id', x::text, true); SET LOCAL ROLE app_user;
  BEGIN PERFORM app.admin_external_order(o.id, '{"company":"Ext","phone":"+33600000199","vehicle":"Berline"}', false); msg := 'fait'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Carte non vérifiée';
  PERFORM app.admin_external_order(o.id, '{"company":"Fictif extérieur","phone":"+33600000199","vehicle":"Berline noire","plate":"AA-000-AA"}', true);
  j := app.admin_orders(); ASSERT jsonb_array_length(j) = 2 AND jsonb_array_length(app.admin_orders(o.id)) = 1, 'Liste XCELL';
  RESET ROLE;
  SELECT * INTO r FROM app.public_order(o.tracking_token); ASSERT r.external->>'company' = 'Fictif extérieur', 'Chauffeur montré au client';
  PERFORM app.follow_orders(t + interval '4 hours'); ASSERT (SELECT status FROM app.orders WHERE id = o.id) = 'done', 'Close après le trajet';

  -- Désistement : même lien, même prix, l'ancien chauffeur ne garde rien, l'autre est rappelé
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user;
  ASSERT (SELECT can_release FROM app.my_order(bk)), 'Peut passer la main'; PERFORM app.release_order(bk);
  RESET ROLE;
  SELECT * INTO o FROM app.orders WHERE tracking_token = tok; ASSERT o.status = 'searching' AND o.booking_id IS NULL, 'De nouveau cherchée';
  SELECT * INTO b FROM app.bookings WHERE id = bk; ASSERT b.status = 'cancelled' AND b.tracking_token <> tok AND b.reference <> o.reference, 'Ancienne course détachée';
  ASSERT (SELECT full_name FROM app.booking_passengers WHERE booking_id = bk) = 'Client effacé' AND (SELECT phone FROM app.clients WHERE id = b.client_id) IS NULL, 'Coordonnées effacées';
  ASSERT (SELECT status FROM app.order_offers WHERE order_id = o.id AND driver_id = z) = 'offered' AND (SELECT status FROM app.order_offers WHERE order_id = o.id AND driver_id = a) = 'released', 'L''autre est rappelé';
  ASSERT EXISTS (SELECT 1 FROM app.order_emails WHERE order_id = o.id AND kind = 'order_changed'), 'Client prévenu';
  PERFORM set_config('app.user_id', z::text, true); SET LOCAL ROLE app_user; bk2 := app.accept_order(o.id);
  PERFORM app.set_booking_status(bk2, 'en_route'); PERFORM app.set_booking_status(bk2, 'arrived'); PERFORM app.set_booking_status(bk2, 'on_board'); PERFORM app.set_booking_status(bk2, 'completed');
  RESET ROLE;
  ASSERT (SELECT status FROM app.orders WHERE id = o.id) = 'done', 'Commande faite';
  tx := app.record_booking_settlement(bk2, 'test-0118'); ASSERT (SELECT sum(amount_cents) FROM app.ledger_entries WHERE transaction_id = tx) = 0, 'Registre équilibré';
  ASSERT (SELECT -e.amount_cents FROM app.ledger_entries e JOIN app.ledger_accounts l ON l.id = e.account_id WHERE e.transaction_id = tx AND l.kind = 'platform_revenue') BETWEEN 730 AND 750, 'Commission de 15 %';

  -- Délais : 2 h avec un chauffeur proche, 24 h sans ; annulation du client ; relances par palier
  BEGIN PERFORM app.place_order(base || jsonb_build_object('requestId', gen_random_uuid(), 'phone', '+33600000129', 'pickupAt', now() + interval '5 hours', 'near', '[]'::jsonb)); msg := 'fait'; EXCEPTION WHEN SQLSTATE 'P0001' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Trop proche sans chauffeur';
  SELECT * INTO r FROM app.place_order(base || jsonb_build_object('requestId', gen_random_uuid(), 'phone', '+33600000129', 'pickupAt', now() + interval '5 hours')); ASSERT r.offered = 2, 'Proche avec chauffeurs';
  SELECT * INTO o FROM app.orders WHERE tracking_token = r.tracking_token;
  ASSERT app.follow_orders(now()) = 0, 'Trop tôt pour relancer';
  ASSERT app.follow_orders(now() + interval '30 minutes') = 1 AND app.follow_orders(now() + interval '31 minutes') = 0 AND app.follow_orders(now() + interval '150 minutes') = 1, 'Une relance par palier';
  PERFORM app.public_cancel_order(o.tracking_token); SELECT * INTO r FROM app.public_order(o.tracking_token); ASSERT r.status = 'cancelled', 'Annulée par le client';
  ASSERT NOT EXISTS (SELECT 1 FROM app.notifications WHERE link = '/espace/propositions/xcell/' || o.id), 'Plus proposée';
  -- Annulation du client une fois le chauffeur trouvé
  SELECT * INTO r FROM app.place_order(base || jsonb_build_object('requestId', gen_random_uuid(), 'phone', '+33600000130', 'pickupAt', t + interval '1 day'));
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user; bk := app.accept_order((SELECT order_id FROM app.my_order_offers())); RESET ROLE;
  PERFORM app.public_cancel_by_client(r.tracking_token); ASSERT (SELECT status || cancelled_by FROM app.orders WHERE booking_id = bk) = 'cancelledclient', 'Commande annulée avec la course';
  -- Réglage du chauffeur, conservation
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user; UPDATE app.drivers SET xcell_rides = false WHERE id = a; RESET ROLE;
  ASSERT (SELECT count(*) FROM app.order_drivers() WHERE slug LIKE 'fictif-118%') = 2, 'Le chauffeur peut couper';
  ASSERT app.erase_old_orders(now() + interval '2 years') = 2, 'Annulées effacées après un an'; ASSERT app.erase_old_orders(now() + interval '4 years') = 2, 'Faites effacées après trois ans';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
