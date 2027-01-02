DO $test$
DECLARE
 a uuid:='11111111-1111-1111-1111-111111111111';
 p uuid:='22222222-2222-2222-2222-222222222222';
 q uuid:='33333333-3333-3333-3333-333333333333';
 s uuid:=gen_random_uuid(); guest_id uuid:=gen_random_uuid(); bid uuid; c uuid; payload jsonb;
 receipt record; replay record; guest record; data jsonb; denied boolean:=false;
BEGIN
 INSERT INTO app.profiles(id,display_name,role) VALUES(a,'Fictif','driver');
 INSERT INTO app.drivers(id,slug,company_name,status) VALUES(a,'test-a','Société test','verified');
 payload:=jsonb_build_object('slug','test-a','clientName','Passager fictif','phone','+33600000002',
 'email','contact@example.test','pickupLabel','Gare fictive','pickupLon',-1.54,'pickupLat',47.21,'dropoffLabel','Aéroport fictif','dropoffLon',-1.60,'dropoffLat',47.15,
 'pickupAt',now()+interval '2 days','passengers',1,'luggage',0,'totalCents',7000,'distanceM',11000,'durationS',1200);
 -- A previous guest request never becomes visible because the contact or request ID matches.
 SELECT * INTO STRICT guest FROM app.public_booking_request_once(guest_id,repeat('b',64),payload);
 BEGIN PERFORM app.public_booking_account_once(guest_id,repeat('b',64),payload,p); EXCEPTION WHEN SQLSTATE 'P4090' THEN denied:=true; END; ASSERT denied;
 SELECT * INTO STRICT receipt FROM app.public_booking_account_once(s,repeat('a',64),payload,p);
 SELECT id,client_id INTO bid,c FROM app.bookings WHERE reference=receipt.reference;
 ASSERT EXISTS(SELECT 1 FROM app.passenger_booking_accounts WHERE booking_id=bid AND passenger_user_id=p);
 ASSERT NOT EXISTS(SELECT 1 FROM app.client_account_links WHERE passenger_user_id=p);
 ASSERT NOT EXISTS(SELECT 1 FROM app.booking_network_preferences WHERE booking_id=bid);
 SELECT * INTO STRICT replay FROM app.public_booking_account_once(s,repeat('a',64),payload,p);
 ASSERT replay.reference=receipt.reference AND replay.tracking_token IS NOT DISTINCT FROM receipt.tracking_token;
 SELECT * INTO STRICT replay FROM app.public_booking_account_replay(s,repeat('a',64),p); ASSERT replay.reference=receipt.reference;
 denied:=false; BEGIN PERFORM app.public_booking_account_replay(s,repeat('a',64),q); EXCEPTION WHEN SQLSTATE 'P4090' THEN denied:=true; END; ASSERT denied;
 denied:=false;
 BEGIN PERFORM app.public_booking_account_once(s,repeat('a',64),payload,q); EXCEPTION WHEN SQLSTATE 'P4090' THEN denied:=true; END; ASSERT denied;
 denied:=false;
 BEGIN PERFORM app.public_booking_account_once(s,repeat('c',64),payload,p); EXCEPTION WHEN SQLSTATE 'P4090' THEN denied:=true; END; ASSERT denied;
 ASSERT (SELECT count(*) FROM app.bookings WHERE owner_driver_id=a)=2;
 SET LOCAL ROLE app_user;
 PERFORM set_config('app.user_id',q::text,true);
 ASSERT app.passenger_own_bookings('upcoming',1)#>>'{counts,upcoming}'='0';
 PERFORM set_config('app.user_id',p::text,true);
 data:=app.passenger_own_bookings('upcoming',1); ASSERT data#>>'{counts,upcoming}'='1' AND data#>>'{items,0,reference}'=receipt.reference;
 denied:=false; BEGIN PERFORM app.public_booking_account_once(gen_random_uuid(),repeat('a',64),payload,p); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END; ASSERT denied;
 RESET ROLE;
 INSERT INTO app.client_account_invites(client_id,token_hash,expires_at,identity_kind) VALUES(c,repeat('f',64),now()+interval '1 day','email');
 SET LOCAL ROLE app_user;
 PERFORM set_config('app.user_id',p::text,true);
 ASSERT app.claim_client_invite_v2(repeat('f',64),'contact@example.test',NULL)='linked';
 RESET ROLE;
 denied:=false; BEGIN PERFORM app.public_booking_account_once(gen_random_uuid(),repeat('d',64),payload,p); EXCEPTION WHEN SQLSTATE 'P4091' THEN denied:=true; END; ASSERT denied;
 SELECT * INTO STRICT replay FROM app.public_booking_account_once(s,repeat('a',64),payload,p);
 ASSERT replay.reference=receipt.reference;
 denied:=false; BEGIN PERFORM app.public_booking_account_once(gen_random_uuid(),repeat('e',64),payload||jsonb_build_object('networkRequested',true),q); EXCEPTION WHEN SQLSTATE 'P4091' THEN denied:=true; END; ASSERT denied;
 ASSERT (SELECT count(*) FROM app.bookings WHERE owner_driver_id=a)=2;
 RAISE EXCEPTION 'TESTS_OK';
END $test$;
