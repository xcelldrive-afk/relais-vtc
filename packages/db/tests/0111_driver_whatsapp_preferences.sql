-- Données fictives, annulées par TESTS_OK.
DO $test$
DECLARE a uuid := '11110000-0000-4000-8000-00000000000a'; b uuid := '11110000-0000-4000-8000-00000000000b';
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a,'Chauffeur A','driver'),(b,'Chauffeur B','driver');
  INSERT INTO app.drivers (id, slug, company_name) VALUES (a,'test-wa-111-a','A'),(b,'test-wa-111-b','B');
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  ASSERT NOT EXISTS (SELECT 1 FROM app.driver_whatsapp_preferences WHERE driver_id = a), 'Pas de consentement implicite';
  INSERT INTO app.driver_whatsapp_preferences(driver_id,opted_in) VALUES(a,true);
  ASSERT (SELECT opted_in FROM app.driver_whatsapp_preferences WHERE driver_id=a), 'Consentement A';
  PERFORM set_config('app.user_id', b::text, true);
  ASSERT NOT EXISTS(SELECT 1 FROM app.driver_whatsapp_preferences WHERE driver_id=a), 'Préférence privée';
  BEGIN
    INSERT INTO app.driver_whatsapp_preferences(driver_id,opted_in) VALUES(a,false);
    RAISE EXCEPTION 'Écriture étrangère autorisée';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  INSERT INTO app.driver_whatsapp_preferences(driver_id) VALUES(b);
  ASSERT NOT (SELECT opted_in FROM app.driver_whatsapp_preferences WHERE driver_id=b), 'Valeur par défaut false';
  PERFORM set_config('app.user_id', a::text, true);
  UPDATE app.driver_whatsapp_preferences SET opted_in=false WHERE driver_id=a;
  ASSERT NOT (SELECT opted_in FROM app.driver_whatsapp_preferences WHERE driver_id=a), 'Révocation A';
  RESET ROLE; RAISE EXCEPTION 'TESTS_OK';
END $test$;
