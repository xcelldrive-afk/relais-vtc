-- Test : un nouveau chauffeur prévient les administrateurs XCELL (données fictives).
-- À lancer sur une branche de test, jamais sur main. Résultat attendu : ERROR TESTS_OK (tout est annulé).
DO $test$
DECLARE
  adm uuid := '11111111-1111-1111-1111-111111111111';
  other uuid := '22222222-2222-2222-2222-222222222222';
  newbie uuid := '33333333-3333-3333-3333-333333333333';
  n int; t text; l text;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (adm, 'Admin (test)', 'admin'), (other, 'Autre (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (other, 'test-autre', 'Autre VTC', 'verified');

  -- Inscription d'un chauffeur, comme le fait l'appli (rôle app_user, sa propre session)
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', newbie::text, true);
  INSERT INTO app.profiles (id, role, display_name) VALUES (newbie, 'driver', 'Nouveau (test)');
  INSERT INTO app.drivers (id, slug, company_name, city) VALUES (newbie, 'test-nouveau', 'Nouveau VTC', 'Nantes');
  RESET ROLE;

  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = adm AND kind = 'driver_signup';
  ASSERT n = 1, format('Administrateur : %s notification(s) au lieu de 1', n);
  SELECT title || ' | ' || body, link INTO t, l FROM app.notifications WHERE recipient_id = adm AND kind = 'driver_signup';
  ASSERT t = 'Nouveau chauffeur à vérifier | Nouveau VTC · Nantes', format('Texte inattendu : %s', t);
  ASSERT l = '/admin/chauffeurs?statut=pending', format('Lien inattendu : %s', l);
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id IN (other, newbie) AND kind = 'driver_signup';
  ASSERT n = 0, 'Un chauffeur a reçu l''alerte d''inscription';

  -- Validation par l'administrateur : l'alerte passe en lue
  PERFORM set_config('app.user_id', adm::text, true);
  PERFORM app.admin_set_driver_status(newbie, 'verified', NULL);
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = adm AND kind = 'driver_signup' AND read_at IS NULL;
  ASSERT n = 0, 'Alerte encore non lue après la validation';

  -- Un administrateur qui crée sa propre fiche ne se prévient pas lui-même
  INSERT INTO app.drivers (id, slug, company_name) VALUES (adm, 'test-admin', 'Admin VTC');
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = adm AND kind = 'driver_signup';
  ASSERT n = 1, 'L''administrateur s''est prévenu lui-même';

  RAISE EXCEPTION 'TESTS_OK';
END
$test$;
