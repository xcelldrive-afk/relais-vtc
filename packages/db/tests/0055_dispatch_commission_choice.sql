DO $test$
DECLARE
  a uuid:='11111111-1111-1111-1111-111111111111'; b uuid:='22222222-2222-2222-2222-222222222222'; admin_id uuid:='33333333-3333-3333-3333-333333333333';
  c uuid:=gen_random_uuid(); bk uuid:=gen_random_uuid(); pv uuid:=gen_random_uuid(); ref text;
  d jsonb; denied boolean:=false;
BEGIN
  INSERT INTO app.profiles(id,display_name,role) VALUES(a,'A fictif','driver'),(b,'B fictif','driver'),(admin_id,'Admin fictif','admin');
  INSERT INTO app.drivers(id,slug,company_name,status) VALUES(a,'test-a','A','verified'),(b,'test-b','B','verified');
  INSERT INTO app.clients(id,owner_driver_id,full_name) VALUES(c,a,'Client fictif');
  INSERT INTO app.bookings(id,owner_driver_id,client_id,source,status,pickup_address,dropoff_address,pickup_at,channel)
    VALUES(bk,a,c,'own','draft','Gare fictive','Aéroport fictif',now()+interval '2 days','page') RETURNING reference INTO ref;
  INSERT INTO app.price_versions(id,booking_id,total_cents,created_by) VALUES(pv,bk,7000,a);
  UPDATE app.bookings SET price_version_id=pv WHERE id=bk;
  UPDATE app.bookings SET status='confirmed' WHERE id=bk;
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id',admin_id::text,true);
  d:=app.admin_dispatch_agenda(ref); ASSERT d#>>'{offer,state}'='pending_commission';
  ASSERT app.admin_create_dispatch_offer(ref,b,1000,5839)='unavailable';
  ASSERT app.admin_dispatch_queue('action',1)#>>'{items,0,status}'='commission_attente';
  PERFORM set_config('app.user_id',b::text,true);
  ASSERT app.booking_commission_choice(bk) IS NULL;
  denied:=false; BEGIN PERFORM app.set_booking_commission_choice(bk,0); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END; ASSERT denied;
  PERFORM set_config('app.user_id',a::text,true);
  denied:=false; BEGIN PERFORM app.set_booking_commission_choice(bk,100); EXCEPTION WHEN invalid_parameter_value THEN denied:=true; END; ASSERT denied;
  ASSERT app.set_booking_commission_choice(bk,0)='saved';
  ASSERT app.booking_commission_choice(bk)->>'commission_bp'='0';
  PERFORM set_config('app.user_id',admin_id::text,true);
  d:=app.admin_dispatch_agenda(ref); ASSERT d#>>'{offer,state}'='ready' AND d#>>'{offer,commission_bp}'='0' AND d#>>'{offer,net_cents}'='6526';
  ASSERT app.admin_create_dispatch_offer(ref,b,1500,5495)='price_changed';
  PERFORM set_config('app.user_id',a::text,true);
  ASSERT app.set_booking_commission_choice(bk,1500)='saved';
  INSERT INTO app.shares(booking_id,from_driver_id,to_driver_id,commission_bp,expires_at) VALUES(bk,a,b,1500,now()+interval '1 hour');
  ASSERT app.set_booking_commission_choice(bk,0)='locked';
  ASSERT app.booking_commission_choice(bk)->>'commission_bp'='1500';
  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
