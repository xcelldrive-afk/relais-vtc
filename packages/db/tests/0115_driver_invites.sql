-- Test : liens d'invitation des chauffeurs. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  adm uuid := 'a1150000-0000-4000-8000-00000000000a'; d uuid := 'a1150000-0000-4000-8000-00000000000b'; tok text; tok2 text; r record; failed boolean; n int;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (adm, 'Admin fictif', 'admin'), (d, 'Chauffeur fictif', 'driver');
  PERFORM set_config('app.user_id', d::text, true); SET LOCAL ROLE app_user;
  failed := false; BEGIN PERFORM app.admin_create_driver_invite('X', 1, 1); EXCEPTION WHEN insufficient_privilege THEN failed := true; END; ASSERT failed, 'Chauffeur crée un lien';
  failed := false; BEGIN PERFORM app.admin_driver_invites(); EXCEPTION WHEN insufficient_privilege THEN failed := true; END; ASSERT failed, 'Chauffeur lit les liens';
  failed := false; BEGIN PERFORM app.claim_driver_invite('x', 'a@example.test'); EXCEPTION WHEN insufficient_privilege THEN failed := true; END; ASSERT failed, 'Place prise hors serveur';
  failed := false; BEGIN PERFORM 1 FROM app.driver_invite_claims; EXCEPTION WHEN insufficient_privilege THEN failed := true; END; ASSERT failed, 'Adresses lisibles';
  PERFORM set_config('app.user_id', adm::text, true);
  failed := false; BEGIN PERFORM app.admin_create_driver_invite('X', 0, 7); EXCEPTION WHEN invalid_parameter_value THEN failed := true; END; ASSERT failed, 'Zéro place';
  tok := app.admin_create_driver_invite('  Testeurs Nantes ', 2, 14); tok2 := app.admin_create_driver_invite('', 5, 7); ASSERT tok ~ '^[A-Za-z0-9_-]{24}$' AND tok <> tok2, 'Lien';
  RESET ROLE;
  ASSERT app.driver_invite_open(tok) AND NOT app.driver_invite_open('faux') AND NOT app.driver_invite_open(NULL), 'Ouvert';
  ASSERT NOT app.is_invited('un@example.test'), 'Invité trop tôt';
  ASSERT app.claim_driver_invite(tok, ' Un@Example.test '), 'Première place'; ASSERT app.is_invited('UN@example.test'), 'Invité reconnu';
  ASSERT app.claim_driver_invite(tok, 'un@example.test'), 'Même adresse, même place';
  ASSERT app.claim_driver_invite(tok, 'deux@example.test'), 'Deuxième place'; ASSERT NOT app.claim_driver_invite(tok, 'trois@example.test'), 'Complet';
  ASSERT NOT app.driver_invite_open(tok) AND NOT app.is_invited('trois@example.test'), 'Fermé une fois complet';
  ASSERT NOT app.claim_driver_invite('faux', 'quatre@example.test'), 'Faux lien';
  SET LOCAL ROLE app_user; SELECT * INTO r FROM app.admin_driver_invites() WHERE token = tok; ASSERT r.used = 2 AND r.max_uses = 2 AND NOT r.open AND NOT r.revoked AND r.label = 'Testeurs Nantes', format('Liste : %s', r);
  SELECT * INTO r FROM app.admin_driver_invites() WHERE token = tok2; ASSERT r.open AND r.label IS NULL, 'Second lien';
  PERFORM app.admin_revoke_driver_invite(r.id);
  failed := false; BEGIN PERFORM app.admin_revoke_driver_invite(r.id); EXCEPTION WHEN no_data_found THEN failed := true; END; ASSERT failed, 'Déjà coupé';
  RESET ROLE; ASSERT NOT app.driver_invite_open(tok2) AND NOT app.claim_driver_invite(tok2, 'cinq@example.test') AND app.is_invited('un@example.test'), 'Coupé';
  UPDATE app.driver_invites SET max_uses = 3, created_at = now() - interval '2 days', expires_at = now() - interval '1 day' WHERE token = tok; ASSERT NOT app.claim_driver_invite(tok, 'six@example.test'), 'Expiré';
  SELECT count(*) INTO n FROM app.audit_logs WHERE entity = 'driver_invites' AND actor_id = adm; ASSERT n = 3, 'Journal';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
