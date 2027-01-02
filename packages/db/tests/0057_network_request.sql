DO $test$
DECLARE
  a uuid:='11111111-1111-1111-1111-111111111111'; b uuid:='22222222-2222-2222-2222-222222222222'; p uuid:='33333333-3333-3333-3333-333333333333'; admin_id uuid:='44444444-4444-4444-4444-444444444444';
  c uuid:=gen_random_uuid(); other_client uuid:=gen_random_uuid(); data jsonb; payload jsonb; r record; bid uuid; sh uuid; denied boolean:=false;
BEGIN
  INSERT INTO app.profiles(id,display_name,role) VALUES(a,'A fictif','driver'),(b,'B fictif','driver'),(admin_id,'Admin','admin');
  INSERT INTO app.drivers(id,slug,company_name,status) VALUES(a,'test-a','Société A','verified'),(b,'test-b','Société B','verified');
  INSERT INTO app.clients(id,owner_driver_id,full_name,email,phone) VALUES(c,a,'Client fictif','client@example.test','+33600000001');
  INSERT INTO app.client_account_links(client_id,passenger_user_id) VALUES(c,p);
  payload:=jsonb_build_object('slug','test-a','linkedAccountId',p,'networkRequested',true,'clientName','Passager fictif','phone','+33600000002',
    'email','contact@example.test','pickupLabel','Gare fictive','pickupLon',-1.54,'pickupLat',47.21,'dropoffLabel','Aéroport fictif','dropoffLon',-1.60,'dropoffLat',47.15,
    'pickupAt',now()+interval '2 days','passengers',1,'luggage',0,'totalCents',7000,'distanceM',11000,'durationS',1200);
  SELECT * INTO r FROM app.public_booking_request_once(gen_random_uuid(),repeat('a',64),payload);
  SELECT id INTO bid FROM app.bookings WHERE reference=r.reference;
  ASSERT (SELECT client_id FROM app.bookings WHERE id=bid)=c;
  ASSERT app.public_network_tracking(r.tracking_token)='requested';
  denied:=false;
  BEGIN PERFORM app.public_booking_request_once(gen_random_uuid(),repeat('b',64),payload-'linkedAccountId'); EXCEPTION WHEN SQLSTATE 'P4091' THEN denied:=true; END; ASSERT denied;
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id',a::text,true);
  ASSERT app.booking_network_requested(bid);
  INSERT INTO app.clients(id,owner_driver_id,full_name) VALUES(other_client,a,'Autre fictif');
  denied:=false;
  BEGIN UPDATE app.bookings SET client_id=other_client WHERE id=bid; EXCEPTION WHEN raise_exception THEN denied:=true; END; ASSERT denied;
  PERFORM app.set_booking_status(bid,'confirmed');
  RESET ROLE;
  ASSERT app.public_network_tracking(r.tracking_token)='pending';
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id',a::text,true);
  denied:=false;
  BEGIN PERFORM app.set_booking_status(bid,'accepted'); EXCEPTION WHEN raise_exception THEN denied:=true; END; ASSERT denied;
  ASSERT app.set_booking_commission_choice(bid,0)='saved';
  PERFORM set_config('app.user_id',admin_id::text,true);
  data:=app.admin_dispatch_queue('action',1);
  ASSERT data#>>'{items,0,network_requested}'='true';
  PERFORM set_config('app.user_id',a::text,true);
  INSERT INTO app.shares(booking_id,from_driver_id,to_driver_id,commission_bp,expires_at) VALUES(bid,a,b,0,now()+interval '1 hour') RETURNING id INTO sh;
  PERFORM set_config('app.user_id',b::text,true);
  PERFORM app.accept_share(sh);
  RESET ROLE;
  ASSERT app.public_network_tracking(r.tracking_token)='assigned';
  ASSERT (SELECT assigned_driver_id FROM app.bookings WHERE id=bid)=b;
  ASSERT (SELECT owner_driver_id FROM app.bookings WHERE id=bid)=a;
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id',p::text,true);
  ASSERT app.passenger_own_bookings('upcoming',1)#>>'{items,0,network_requested}'='true';
  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
