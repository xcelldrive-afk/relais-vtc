-- Test du consentement explicite et de la révocation. Données fictives, annulation par TESTS_OK.
DO $test$
DECLARE a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); r uuid := gen_random_uuid(); c uuid := gen_random_uuid(); pv uuid; s1 uuid; s2 uuid; rejected boolean;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a,'Test A','driver'),(b,'Test B','driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a,'consent-a-'||substr(a::text,1,8),'Test A','verified'),(b,'consent-b-'||substr(b::text,1,8),'Test B','verified');
  INSERT INTO app.clients (id,owner_driver_id,full_name) VALUES (c,a,'Client fictif');
  INSERT INTO app.bookings (id,owner_driver_id,client_id,reference,source,pickup_at,pickup_address,dropoff_address,status)
  VALUES (r,a,c,'RV-2612-990083','own',now()+interval '2 hours','Gare fictive','Aéroport fictif','draft');
  INSERT INTO app.price_versions (booking_id,total_cents,created_by) VALUES (r,7000,a) RETURNING id INTO pv;
  UPDATE app.bookings SET price_version_id=pv,status='confirmed' WHERE id=r;
  PERFORM set_config('app.user_id',a::text,true); SET LOCAL ROLE app_user;
  PERFORM app.set_booking_status(r,'accepted');
  ASSERT app.ride_position_begin(r) IS NULL,'Partage avant départ';
  PERFORM app.set_booking_status(r,'en_route');
  s1:=app.ride_position_begin(r); ASSERT s1 IS NOT NULL,'Consentement absent';
  ASSERT app.ride_position_set_authorized(r,s1,47.2,-1.5),'Position refusée pendant partage';
  rejected:=false; BEGIN PERFORM app.ride_position_set(r,47.2,-1.5); EXCEPTION WHEN insufficient_privilege THEN rejected:=true; END;
  ASSERT rejected,'Ancienne fonction accessible sans session';
  PERFORM set_config('app.user_id',b::text,true);
  ASSERT app.ride_position_begin(r) IS NULL,'Autre chauffeur ouvre une session';
  ASSERT NOT app.ride_position_set_authorized(r,s1,0,0),'Autre chauffeur écrit';
  ASSERT NOT app.ride_position_stop_authorized(r,s1),'Autre chauffeur révoque';
  PERFORM set_config('app.user_id',a::text,true);
  ASSERT app.ride_position_stop_authorized(r,s1),'Révocation refusée';
  ASSERT NOT app.ride_position_set_authorized(r,s1,47.2,-1.5),'Ancien jeton réactive le partage';
  s2:=app.ride_position_begin(r); ASSERT s2 IS NOT NULL AND s2<>s1,'Nonce réutilisé';
  ASSERT NOT app.ride_position_stop_authorized(r,s1),'Ancien arrêt coupe une nouvelle session';
  ASSERT NOT app.ride_position_set_authorized(r,s1,47.2,-1.5),'Ancien jeton accepté après réactivation';
  ASSERT app.ride_position_set_authorized(r,s2,47.2,-1.5),'Nouvelle session refusée';
  RESET ROLE; UPDATE app.ride_position_consents SET expires_at=now()-interval '1 second' WHERE booking_id=r;
  SET LOCAL ROLE app_user; ASSERT NOT app.ride_position_set_authorized(r,s2,47.2,-1.5),'Session expirée acceptée';
  s2:=app.ride_position_begin(r); ASSERT s2 IS NOT NULL,'Réactivation volontaire refusée';
  PERFORM app.set_booking_status(r,'arrived'); PERFORM app.set_booking_status(r,'no_show');
  ASSERT NOT app.ride_position_set_authorized(r,s2,47.2,-1.5),'Session acceptée après la course';
  RESET ROLE; ASSERT NOT EXISTS(SELECT 1 FROM app.ride_position_consents WHERE booking_id=r),'Consentement conservé après la course';
  ASSERT NOT EXISTS(SELECT 1 FROM app.ride_positions WHERE booking_id=r),'Position conservée';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
