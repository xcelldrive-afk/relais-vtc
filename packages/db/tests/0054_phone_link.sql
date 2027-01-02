DO $test$
DECLARE
  a uuid:='11111111-1111-1111-1111-111111111111'; p uuid:='22222222-2222-2222-2222-222222222222';
  c uuid:=gen_random_uuid(); h text:=repeat('a',64);
BEGIN
  INSERT INTO app.profiles(id,display_name,role) VALUES(a,'A fictif','driver');
  INSERT INTO app.drivers(id,slug,company_name,status) VALUES(a,'test-a','Société A','verified');
  INSERT INTO app.clients(id,owner_driver_id,full_name,phone) VALUES(c,a,'Client fictif','06 00 00 00 01');
  ASSERT app.client_phone_e164('0033 6 00 00 00 01')='+33600000001';
  ASSERT app.client_phone_e164('06 00 00 00 01')='+33600000001';
  ASSERT app.client_phone_e164('0600') IS NULL;
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id',a::text,true);
  ASSERT app.driver_client_link_state(c)='unlinked';
  PERFORM app.invite_client_account_v2(c,h,'phone');
  PERFORM set_config('app.user_id',p::text,true);
  ASSERT app.preview_client_invite_v2(h,NULL,'+33600000002') IS NULL;
  ASSERT app.preview_client_invite_v2(h,NULL,'+33600000001')='Société A';
  ASSERT app.claim_client_invite_v2(h,'fake@example.test',NULL)='invalid';
  ASSERT app.claim_client_invite_v2(h,NULL,'+33600000001')='linked';
  ASSERT app.passenger_client_link()->>'company'='Société A';
  PERFORM set_config('app.user_id',a::text,true);
  UPDATE app.clients SET email='client@example.test' WHERE id=c;
  ASSERT app.driver_client_link_state(c)='linked';
  UPDATE app.clients SET phone='0600000002' WHERE id=c;
  ASSERT app.driver_client_link_state(c)='unlinked';
  PERFORM app.invite_client_account(c,h);
  PERFORM set_config('app.user_id',p::text,true);
  ASSERT app.claim_client_invite_v2(h,NULL,'+33600000002')='invalid';
  ASSERT app.claim_client_invite(h,'client@example.test')='linked';
  PERFORM set_config('app.user_id',a::text,true);
  UPDATE app.clients SET phone='0600000003' WHERE id=c;
  ASSERT app.driver_client_link_state(c)='linked';
  UPDATE app.clients SET email=NULL WHERE id=c;
  ASSERT app.driver_client_link_state(c)='unlinked';
  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
