DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  c uuid := '33333333-3333-3333-3333-333333333333';
  adm uuid := '99999999-9999-9999-9999-999999999999';
  cl uuid := gen_random_uuid(); bk uuid; bk2 uuid; sh uuid; tok text; tok2 text; n int; failed boolean; r record; rid uuid;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver'), (b, 'B (test)', 'driver'), (c, 'C (test)', 'driver'), (adm, 'Admin (test)', 'admin');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'test-a', 'Société A', 'verified'), (b, 'test-b', 'Société B', 'verified'), (c, 'test-c', 'Société C', 'verified');
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl, a, 'Client fictif');
  -- bk : course de A partagée et roulée par B, terminée ; bk2 : course de A seulement confirmée
  FOR n IN 1..2 LOOP
    INSERT INTO app.bookings (owner_driver_id, client_id, status, pickup_address, dropoff_address, pickup_at)
    VALUES (a, cl, 'draft', 'Gare', 'Aéroport', now() + interval '1 hour') RETURNING id, tracking_token INTO bk, tok;
    INSERT INTO app.price_versions (booking_id, total_cents, created_by) VALUES (bk, 5000, a);
    UPDATE app.bookings SET price_version_id = (SELECT id FROM app.price_versions WHERE booking_id = bk), status = 'confirmed' WHERE id = bk;
    IF n = 2 THEN bk2 := bk; tok2 := tok; END IF;
  END LOOP;
  SELECT id, tracking_token INTO bk, tok FROM app.bookings WHERE owner_driver_id = a AND id <> bk2;
  INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp) VALUES (bk, a, b, 1000) RETURNING id INTO sh;
  PERFORM set_config('app.user_id', b::text, true);
  PERFORM app.accept_share(sh);
  UPDATE app.bookings SET status = 'en_route' WHERE id = bk;
  UPDATE app.bookings SET status = 'arrived' WHERE id = bk;
  UPDATE app.bookings SET status = 'on_board' WHERE id = bk;
  UPDATE app.bookings SET status = 'completed' WHERE id = bk;

  -- 1. Le lien de suivi propose l'avis seulement après la course
  SELECT * INTO r FROM app.public_tracking(tok); ASSERT r.can_review AND NOT r.reviewed, format('Suivi terminé : %s', r);
  SELECT * INTO r FROM app.public_tracking(tok2); ASSERT NOT r.can_review, 'Avis proposé avant la course';
  failed := false;
  BEGIN PERFORM app.public_submit_review(tok2, 5, 'x', NULL); EXCEPTION WHEN raise_exception THEN failed := true; END;
  ASSERT failed, 'Avis accepté avant la course';

  -- 2. Avis donné : va au chauffeur qui a roulé, une seule fois
  PERFORM app.public_submit_review(tok, 4, '  Très ponctuel  ', 'Mme D.');
  SELECT * INTO r FROM app.reviews WHERE booking_id = bk;
  ASSERT r.driver_id = b AND r.owner_driver_id = a AND r.rating = 4 AND r.comment = 'Très ponctuel' AND r.display_name = 'Mme D.', format('Avis : %s', r);
  rid := r.id;
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = b AND title = 'Nouvel avis : 4/5'; ASSERT n = 1, 'Chauffeur non prévenu';
  failed := false;
  BEGIN PERFORM app.public_submit_review(tok, 1, NULL, NULL); EXCEPTION WHEN unique_violation THEN failed := true; END;
  ASSERT failed, 'Deuxième avis accepté';
  SELECT * INTO r FROM app.public_tracking(tok); ASSERT NOT r.can_review AND r.reviewed, 'Suivi après avis';
  failed := false;
  BEGIN PERFORM app.public_submit_review(tok2, 6, NULL, NULL); EXCEPTION WHEN raise_exception OR invalid_parameter_value THEN failed := true; END;
  ASSERT failed, 'Note hors limites';

  -- 3. Lecture : B (qui a roulé) et A (détenteur) voient l'avis, C non ; personne ne le modifie ni ne le supprime
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', b::text, true);
  SELECT count(*) INTO n FROM app.reviews; ASSERT n = 1, 'B ne voit pas son avis';
  failed := false;
  BEGIN UPDATE app.reviews SET rating = 5 WHERE id = rid; EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Avis modifié par le chauffeur';
  failed := false;
  BEGIN DELETE FROM app.reviews WHERE id = rid; EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Avis supprimé par le chauffeur';
  PERFORM set_config('app.user_id', a::text, true);
  SELECT count(*) INTO n FROM app.reviews; ASSERT n = 1, 'A ne voit pas l''avis de sa course';
  PERFORM set_config('app.user_id', c::text, true);
  SELECT count(*) INTO n FROM app.reviews; ASSERT n = 0, 'C voit un avis qui ne le concerne pas';

  -- 4. Publication : seulement si B l'active
  PERFORM set_config('app.user_id', b::text, true);
  RESET ROLE;
  SELECT count(*) INTO n FROM app.public_driver_reviews('test-b'); ASSERT n = 0, 'Avis publiés sans accord';
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', b::text, true);
  UPDATE app.drivers SET show_reviews = true WHERE id = b;
  RESET ROLE;
  SELECT * INTO r FROM app.public_driver_reviews('test-b'); ASSERT r.rating = 4 AND r.display_name = 'Mme D.', 'Avis non publié';

  -- 5. Masquage par XCELL seulement, motif obligatoire, journalisé
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', b::text, true);
  failed := false;
  BEGIN PERFORM app.admin_hide_review(rid, 'je n''aime pas'); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Le chauffeur masque un avis';
  PERFORM set_config('app.user_id', adm::text, true);
  failed := false;
  BEGIN PERFORM app.admin_hide_review(rid, ' '); EXCEPTION WHEN invalid_parameter_value THEN failed := true; END;
  ASSERT failed, 'Masquage sans motif';
  PERFORM app.admin_hide_review(rid, 'Propos injurieux');
  RESET ROLE;
  SELECT count(*) INTO n FROM app.public_driver_reviews('test-b'); ASSERT n = 0, 'Avis masqué encore publié';
  SELECT count(*) INTO n FROM app.audit_logs WHERE action = 'review.hidden' AND entity_id = rid; ASSERT n = 1, 'Journal';

  RAISE EXCEPTION 'TESTS_OK';
END $test$;
