DO $test$
DECLARE
  admin_id uuid := '11111111-1111-1111-1111-111111111111';
  a uuid := '22222222-2222-2222-2222-222222222222';
  b uuid := '33333333-3333-3333-3333-333333333333';
  booker uuid := '44444444-4444-4444-4444-444444444444';
  org_a uuid; org_b uuid; ref_a uuid; ref_b uuid; ref_booker uuid;
  center_a uuid; center_b uuid;
BEGIN
  INSERT INTO app.profiles(id,display_name,role) VALUES(admin_id,'Admin','admin');
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id',a::text,true);
  ref_a := app.business_register_account();
  PERFORM set_config('app.user_id',b::text,true);
  ref_b := app.business_register_account();
  PERFORM set_config('app.user_id',booker::text,true);
  ref_booker := app.business_register_account();
  PERFORM set_config('app.user_id',admin_id::text,true);
  org_a := app.admin_create_business_org('Société A',ref_a);
  org_b := app.admin_create_business_org('Société B',ref_b);
  PERFORM app.admin_set_business_member(org_a,ref_booker,'booker');
  PERFORM set_config('app.user_id',a::text,true);
  center_a := app.business_create_cost_center(org_a,' ops ',' Exploitation ');
  ASSERT (SELECT code='OPS' AND label='Exploitation' AND archived_at IS NULL
    FROM app.business_cost_centers WHERE id=center_a);
  BEGIN
    PERFORM app.business_create_cost_center(org_a,'ops','Doublon');
    RAISE EXCEPTION 'Doublon accepté';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  BEGIN
    PERFORM app.business_create_cost_center(org_a,'!?','Invalide');
    RAISE EXCEPTION 'Code invalide accepté';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  PERFORM set_config('app.user_id',b::text,true);
  center_b := app.business_create_cost_center(org_b,'OPS','Autre société');
  ASSERT (SELECT count(*)=1 FROM app.business_cost_centers);
  ASSERT NOT EXISTS (SELECT 1 FROM app.business_cost_centers WHERE id=center_a);
  PERFORM set_config('app.user_id',booker::text,true);
  ASSERT (SELECT count(*)=1 FROM app.business_cost_centers);
  ASSERT EXISTS (SELECT 1 FROM app.business_cost_centers WHERE id=center_a);
  BEGIN
    PERFORM app.business_create_cost_center(org_a,'FIN','Finance');
    RAISE EXCEPTION 'Réservant autorisé à créer';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM app.business_archive_cost_center(org_a,center_a);
    RAISE EXCEPTION 'Réservant autorisé à archiver';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('app.user_id',a::text,true);
  BEGIN
    PERFORM app.business_archive_cost_center(org_a,center_b);
    RAISE EXCEPTION 'Archivage hors société autorisé';
  EXCEPTION WHEN no_data_found THEN NULL; END;
  PERFORM app.business_archive_cost_center(org_a,center_a);
  PERFORM app.business_archive_cost_center(org_a,center_a);
  ASSERT (SELECT archived_at IS NOT NULL FROM app.business_cost_centers WHERE id=center_a);
  PERFORM set_config('app.user_id',admin_id::text,true);
  ASSERT NOT EXISTS (SELECT 1 FROM app.business_cost_centers);
  PERFORM app.admin_set_business_member(org_a,ref_booker,'revoke');
  PERFORM set_config('app.user_id',booker::text,true);
  ASSERT NOT EXISTS (SELECT 1 FROM app.business_cost_centers);
  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
