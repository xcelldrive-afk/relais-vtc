DO $test$
DECLARE
  x uuid := '11111111-1111-1111-1111-111111111111';  -- XCELL (administrateur et chauffeur)
  b uuid := '22222222-2222-2222-2222-222222222222';  -- collègue du réseau
  co uuid; r record; bk uuid; sh uuid; n int; failed boolean; t text;
  p jsonb;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (x, 'XCELL (test)', 'admin'), (b, 'B (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status, vat_regime) VALUES (x, 'test-x', 'XCELL Test', 'verified', 'assujetti'), (b, 'test-b', 'Société B', 'verified', 'franchise');

  SET LOCAL ROLE app_user;
  -- 1. Seul XCELL gère les assisteurs
  PERFORM set_config('app.user_id', b::text, true);
  failed := false;
  BEGIN INSERT INTO app.assistance_companies (name) VALUES ('Intrus'); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Un chauffeur crée un assisteur';
  PERFORM set_config('app.user_id', x::text, true);
  INSERT INTO app.assistance_companies (name, payment_days, margin_bp, accepted_fees) VALUES ('Assisteur Fictif', 45, 1500, 'Attente, péages') RETURNING id INTO co;
  PERFORM set_config('app.user_id', b::text, true);
  SELECT count(*) INTO n FROM app.assistance_companies; ASSERT n = 0, 'Un chauffeur lit la liste des assisteurs';

  -- 2. XCELL saisit une mission : sans client, au montant accordé, confirmée
  p := jsonb_build_object('companyId', co, 'fileNumber', 'DOS-123', 'beneficiaryName', 'M. Bénéficiaire', 'beneficiaryPhone', '+33600000002',
        'pickupLabel', 'Garage', 'pickupLon', -1.55, 'pickupLat', 47.2, 'dropoffLabel', 'Gare', 'dropoffLon', -1.54, 'dropoffLat', 47.21,
        'pickupAt', (now() + interval '3 hours')::text, 'passengers', 1, 'amountCents', 8000, 'notes', 'Véhicule en panne');
  failed := false;
  BEGIN PERFORM app.admin_create_mission(p); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Un chauffeur crée une mission';
  PERFORM set_config('app.user_id', x::text, true);
  SELECT * INTO r FROM app.admin_create_mission(p); bk := r.booking_id;
  ASSERT r.reference LIKE 'RV-%', 'Référence absente';
  SELECT * INTO r FROM app.bookings WHERE id = bk;
  ASSERT r.source = 'assistance' AND r.status = 'confirmed' AND r.owner_driver_id = x AND r.client_id IS NULL AND r.file_number = 'DOS-123', format('Mission : %s', r);
  SELECT count(*) INTO n FROM app.booking_passengers WHERE booking_id = bk AND full_name = 'M. Bénéficiaire'; ASSERT n = 1, 'Bénéficiaire absent';
  -- même dossier chez le même assisteur : refusé
  failed := false;
  BEGIN PERFORM app.admin_create_mission(p || '{"fileNumber":"dos-123"}'); EXCEPTION WHEN unique_violation THEN failed := true; END;
  ASSERT failed, 'Dossier en double';
  -- assisteur inconnu ou inactif : refusé
  failed := false;
  BEGIN PERFORM app.admin_create_mission(p || jsonb_build_object('companyId', gen_random_uuid(), 'fileNumber', 'X1')); EXCEPTION WHEN no_data_found THEN failed := true; END;
  ASSERT failed, 'Assisteur inconnu accepté';

  -- 3. Un chauffeur ne crée pas lui-même une course « assistance »
  PERFORM set_config('app.user_id', b::text, true);
  failed := false;
  BEGIN
    INSERT INTO app.bookings (owner_driver_id, source, assistance_company_id, file_number, status, pickup_address, dropoff_address, pickup_at)
    VALUES (b, 'assistance', co, 'Y1', 'draft', 'A', 'B', now() + interval '1 day');
  EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Mission créée par un chauffeur';

  -- 4. Partagée au réseau avec la marge XCELL, faite par B : facture à l'assisteur avec le dossier, sous-traitance de B à XCELL
  PERFORM set_config('app.user_id', x::text, true);
  INSERT INTO app.shares (booking_id, from_driver_id, commission_bp) VALUES (bk, x, 1500) RETURNING id INTO sh;
  PERFORM set_config('app.user_id', b::text, true);
  PERFORM app.accept_share(sh);
  RESET ROLE;
  UPDATE app.bookings SET status = 'en_route' WHERE id = bk;
  UPDATE app.bookings SET status = 'arrived' WHERE id = bk;
  UPDATE app.bookings SET status = 'on_board' WHERE id = bk;
  UPDATE app.bookings SET status = 'completed' WHERE id = bk;
  SELECT recipient_label INTO t FROM app.documents WHERE booking_id = bk AND kind = 'facture' AND issuer_driver_id = x;
  ASSERT t = 'Assisteur Fictif · dossier DOS-123', format('Facture à l''assisteur : %s', t);
  SELECT recipient_label INTO t FROM app.documents WHERE booking_id = bk AND kind = 'facture' AND issuer_driver_id = b;
  ASSERT t = 'XCELL Test', format('Sous-traitance : %s', t);

  -- 5. Paiement de l'assisteur : seul XCELL le note ; le chauffeur qui a roulé est prévenu
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', b::text, true);
  failed := false;
  BEGIN PERFORM app.admin_mark_mission_paid(bk, current_date); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Un chauffeur note le paiement';
  PERFORM set_config('app.user_id', x::text, true);
  PERFORM app.admin_mark_mission_paid(bk, current_date);
  RESET ROLE;
  SELECT count(*) INTO n FROM app.bookings WHERE id = bk AND assistance_paid_on = current_date; ASSERT n = 1, 'Paiement non noté';
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = b AND title = 'Mission payée par l''assisteur'; ASSERT n = 1, 'Chauffeur non prévenu';
  SELECT count(*) INTO n FROM app.audit_logs WHERE action = 'mission.paid' AND entity_id = bk; ASSERT n = 1, 'Journal absent';

  -- 6. Liste des missions pour XCELL : assisteur, dossier, chauffeur, échéance de paiement
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', x::text, true);
  SELECT * INTO r FROM app.admin_list_missions() WHERE booking_id = bk;
  ASSERT r.company_name = 'Assisteur Fictif' AND r.file_number = 'DOS-123' AND r.driver_company = 'Société B' AND r.total_cents = 8000
     AND r.paid_on = current_date, format('Liste : %s', r);
  PERFORM set_config('app.user_id', b::text, true);
  failed := false;
  BEGIN PERFORM app.admin_list_missions(); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Un chauffeur lit les missions';
  RESET ROLE;

  RAISE EXCEPTION 'TESTS_OK';
END $test$;
