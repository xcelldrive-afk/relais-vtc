DO $test$
DECLARE
  a uuid:='11111111-1111-1111-1111-111111111111'; p uuid:='22222222-2222-2222-2222-222222222222'; q uuid:='33333333-3333-3333-3333-333333333333';
  c uuid:=gen_random_uuid(); data jsonb; payload jsonb; r record; bid uuid;
BEGIN
  INSERT INTO app.profiles(id,display_name,role) VALUES(a,'A fictif','driver');
  INSERT INTO app.drivers(id,slug,company_name,status) VALUES(a,'test-a','Société A','verified');
  INSERT INTO app.clients(id,owner_driver_id,full_name,email,phone) VALUES(c,a,'Client fictif','client@example.test','+33600000001');
  INSERT INTO app.client_account_links(client_id,passenger_user_id) VALUES(c,p);
  payload:=jsonb_build_object('slug','test-a','linkedAccountId',p,'clientName','Passager fictif','phone','+33600000002',
    'email','contact@example.test','pickupLabel','Gare fictive','pickupLon',-1.54,'pickupLat',47.21,'dropoffLabel','Aéroport fictif','dropoffLon',-1.60,'dropoffLat',47.15,
    'pickupAt',now()+interval '2 days','passengers',1,'luggage',0,'totalCents',7000,'distanceM',11000,'durationS',1200);
  SELECT * INTO r FROM app.public_booking_request_once(gen_random_uuid(),repeat('a',64),payload);
  SELECT id INTO bid FROM app.bookings WHERE reference=r.reference;
  -- Une course saisie par le chauffeur sur la même fiche ne devient pas automatiquement visible.
  INSERT INTO app.bookings(owner_driver_id,client_id,source,status,pickup_address,dropoff_address,pickup_at) VALUES(a,c,'own','draft','Autre trajet confidentiel','Autre arrivée',now()+interval '3 days');
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id',q::text,true);
  data:=app.passenger_own_bookings('upcoming',1); ASSERT data#>>'{counts,upcoming}'='0';
  PERFORM set_config('app.user_id',p::text,true);
  data:=app.passenger_own_bookings('upcoming',1);
  ASSERT data#>>'{counts,upcoming}'='1' AND data#>>'{items,0,reference}'=r.reference;
  ASSERT data#>>'{items,0,tracking_token}'=r.tracking_token;
  ASSERT position('Autre trajet confidentiel' IN data::text)=0;
  ASSERT NOT ((data#>'{items,0}') ?| ARRAY['client_id','phone','account_id','driver_id','passenger_name']);
  PERFORM app.unlink_passenger_client();
  ASSERT app.passenger_own_bookings('upcoming',1)#>>'{counts,upcoming}'='1';
  RESET ROLE;
  UPDATE app.bookings SET status='cancelled' WHERE client_id=c;
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id',p::text,true);
  ASSERT app.passenger_own_bookings('past',1)#>>'{counts,past}'='1';
  PERFORM set_config('app.user_id',a::text,true);
  PERFORM app.client_erase(c);
  PERFORM set_config('app.user_id',p::text,true);
  ASSERT app.passenger_own_bookings('past',1)#>>'{counts,past}'='0';
  RESET ROLE;
  ASSERT EXISTS(SELECT 1 FROM app.bookings WHERE id=bid);
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
