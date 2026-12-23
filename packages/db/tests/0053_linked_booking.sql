DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  p uuid := '33333333-3333-3333-3333-333333333333';
  c uuid := gen_random_uuid(); request_id uuid := gen_random_uuid();
  payload jsonb; receipt record; replay record; bid uuid; denied boolean:=false; idx int;
BEGIN
  INSERT INTO app.profiles(id,display_name,role) VALUES(a,'A fictif','driver'),(b,'B fictif','driver');
  INSERT INTO app.drivers(id,slug,company_name,status) VALUES(a,'test-a','A','verified'),(b,'test-b','B','verified');
  INSERT INTO app.clients(id,owner_driver_id,full_name,email,phone) VALUES(c,a,'Client historique','client@example.test','+33600000001');
  INSERT INTO app.client_account_links(client_id,passenger_user_id) VALUES(c,p);
  payload:=jsonb_build_object('slug','test-a','linkedAccountId',p,'clientName','Passager fictif','phone','+33600000002',
    'email','contact@example.test','pickupLabel','Gare fictive','pickupLon',-1.54,'pickupLat',47.21,'dropoffLabel','Aéroport fictif','dropoffLon',-1.60,'dropoffLat',47.15,
    'pickupAt',now()+interval '2 days','passengers',1,'luggage',0,'totalCents',7000,'distanceM',11000,'durationS',1200);
  SELECT * INTO receipt FROM app.public_booking_request_once(request_id,repeat('a',64),payload);
  SELECT id INTO bid FROM app.bookings WHERE reference=receipt.reference;
  ASSERT (SELECT client_id FROM app.bookings WHERE id=bid)=c;
  ASSERT (SELECT data->>'account_linked' FROM app.audit_logs WHERE entity_id=bid AND action='booking.requested')='true';
  ASSERT (SELECT count(*) FROM app.clients WHERE owner_driver_id=a)=1;
  ASSERT (SELECT phone FROM app.booking_passengers WHERE booking_id=bid)='+33600000002';
  SELECT * INTO replay FROM app.public_booking_request_once(request_id,repeat('a',64),payload);
  ASSERT replay.reference=receipt.reference AND replay.tracking_token=receipt.tracking_token;
  ASSERT (SELECT count(*) FROM app.bookings WHERE client_id=c)=1;
  denied:=false;
  BEGIN PERFORM app.public_booking_request_once(gen_random_uuid(),repeat('b',64),payload||jsonb_build_object('slug','test-b')); EXCEPTION WHEN SQLSTATE 'P4091' THEN denied:=true; END;
  ASSERT denied;
  SELECT * INTO replay FROM app.public_booking_request_once(gen_random_uuid(),repeat('c',64),(payload-'linkedAccountId')||jsonb_build_object('phone','+33600000001'));
  ASSERT (SELECT client_id FROM app.bookings WHERE reference=replay.reference)<>c;
  -- Changer le téléphone ne contourne pas le quota de la fiche authentifiée.
  FOR idx IN 1..4 LOOP
    PERFORM app.public_booking_request_once(gen_random_uuid(),repeat('e',64),payload||jsonb_build_object('phone','+3360000001'||idx));
  END LOOP;
  denied:=false;
  BEGIN PERFORM app.public_booking_request_once(gen_random_uuid(),repeat('f',64),payload||jsonb_build_object('phone','+33600000019')); EXCEPTION WHEN SQLSTATE 'P0001' THEN denied:=true; END;
  ASSERT denied;
  DELETE FROM app.client_account_links WHERE client_id=c;
  denied:=false;
  BEGIN PERFORM app.public_booking_request_once(gen_random_uuid(),repeat('d',64),payload); EXCEPTION WHEN SQLSTATE 'P4091' THEN denied:=true; END;
  ASSERT denied;
  ASSERT (SELECT count(*) FROM app.bookings WHERE client_id=c)=5;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
