-- Recette sur base jetable : plus de 50 demandes, recherche au-delà du premier lot, droits et compteurs.
DO $test$
DECLARE
  adm uuid := '12700000-0000-4000-8000-000000000001';
  mgr uuid := '12700000-0000-4000-8000-000000000002';
  ref_m uuid; org uuid; center uuid; rid uuid; ver uuid; special uuid; waiting uuid; declined uuid;
  dep timestamp := (now() AT TIME ZONE 'Europe/Paris') + interval '2 days';
  result jsonb;
BEGIN
  INSERT INTO app.profiles(id,display_name,role) VALUES(adm,'Admin fictif','admin');
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id',mgr::text,true);
  ref_m := app.business_register_account();
  PERFORM set_config('app.user_id',adm::text,true);
  org := app.admin_create_business_org('Société fictive pagination',ref_m);
  PERFORM set_config('app.user_id',mgr::text,true);
  center := app.business_create_cost_center(org,'OPS','Exploitation');
  FOR i IN 1..57 LOOP
    rid := app.business_save_ride_draft(org,NULL,center,dep + i * interval '1 minute',
      CASE WHEN i=55 THEN 'Aéroport Belfast fictif' ELSE 'Gare fictive Nantes' END,'Hôtel fictif',2);
    SELECT review_version INTO ver FROM app.business_ride_drafts WHERE id=rid AND org_id=org;
    PERFORM app.business_transition_ride_draft(org,rid,ver,'submit',NULL);
    SELECT review_version INTO ver FROM app.business_ride_drafts WHERE id=rid AND org_id=org;
    PERFORM app.business_transition_ride_draft(org,rid,ver,'approve',NULL);
    SELECT review_version INTO ver FROM app.business_ride_drafts WHERE id=rid AND org_id=org;
    PERFORM app.business_send_to_ops(org,rid,ver);
    IF i=55 THEN special:=rid; ELSIF i=56 THEN waiting:=rid; ELSIF i=57 THEN declined:=rid; END IF;
  END LOOP;
  PERFORM app.business_save_ride_draft(org,NULL,center,dep,'Belfast non transmis','Hôtel fictif',1);
  PERFORM set_config('app.user_id',adm::text,true);
  FOR rid IN SELECT unnest(ARRAY[waiting,declined]) LOOP
    PERFORM app.admin_save_business_quote(org,rid,NULL,4500,dep - interval '1 day');
    RESET ROLE;
    SELECT q.version INTO ver FROM app.business_quote_drafts q WHERE q.org_id=org AND q.ride_id=rid;
    SET LOCAL ROLE app_user;
    PERFORM app.admin_publish_business_quote(org,rid,ver);
  END LOOP;
  PERFORM set_config('app.user_id',mgr::text,true);
  PERFORM app.business_respond_quote(org,declined,'decline');
  BEGIN
    PERFORM app.admin_business_ops_queue_page('all','',1);
    RAISE EXCEPTION 'Lecture référent non autorisée';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('app.user_id',adm::text,true);

  result := app.admin_business_ops_queue_page('all','',1);
  ASSERT result->'counts' = '{"all":57,"action":55,"waiting":1,"history":1}'::jsonb, 'Compteurs globaux';
  ASSERT jsonb_array_length(result->'rows')=50 AND (result->>'page')::int=1, 'Première page';
  ASSERT NOT EXISTS(SELECT 1 FROM jsonb_array_elements(result->'rows') x WHERE x->>'id'=special::text), 'Dossier au-delà du premier lot';
  result := app.admin_business_ops_queue_page('all','',2);
  ASSERT jsonb_array_length(result->'rows')=7, 'Deuxième page';
  ASSERT EXISTS(SELECT 1 FROM jsonb_array_elements(result->'rows') x WHERE x->>'id'=special::text), 'Dossier ancien accessible';
  result := app.admin_business_ops_queue_page('action','',99);
  ASSERT (result->>'page')::int=2 AND jsonb_array_length(result->'rows')=5, 'Page bornée';
  result := app.admin_business_ops_queue_page('all','  bElFaSt  ',1);
  ASSERT (result->'counts'->>'all')::int=1 AND result->'rows'->0->>'id'=special::text, 'Recherche complète, insensible à la casse, seulement transmise';
  result := app.admin_business_ops_queue_page('waiting','',1);
  ASSERT jsonb_array_length(result->'rows')=1 AND result->'rows'->0->>'id'=waiting::text, 'Attente';
  result := app.admin_business_ops_queue_page('history','',1);
  ASSERT jsonb_array_length(result->'rows')=1 AND result->'rows'->0->>'id'=declined::text, 'Historique';
  ASSERT (app.admin_business_ops_queue_page('all','%',1)->'counts'->>'all')::int=0, 'Recherche littérale';
  BEGIN
    PERFORM app.admin_business_ops_queue_page('invalid','',1);
    RAISE EXCEPTION 'Vue invalide acceptée';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
