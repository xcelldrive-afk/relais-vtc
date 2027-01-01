-- Recette entièrement fictive : une nouvelle tentative de série ne doit pas recouvrir une date existante.
DO $test$
DECLARE
 d uuid:='a1290000-0000-4000-8000-000000000001'; me uuid:='a1290000-0000-4000-8000-000000000002'; other uuid:='a1290000-0000-4000-8000-000000000003';
 sid uuid:='a1290000-0000-4000-8000-000000000004'; fp text:=repeat('a',64);
 base jsonb; second_base jsonb; selected jsonb; bk uuid; other_bk uuid; ref text; other_ref text; first_child uuid;
 t timestamptz:=date_trunc('hour',now())+interval '3 days'; n int; nb int; nn int; ne int; denied boolean;
BEGIN
 INSERT INTO app.profiles(id,display_name,email) VALUES(d,'Chauffeur fictif 129','driver129@example.test');
 INSERT INTO app.drivers(id,slug,company_name,city,status) VALUES(d,'fictif-serie-129','Fictif 129','Nantes','verified');
 base:=jsonb_build_object('slug','fictif-serie-129','clientName','Passager fictif','phone','+33600000129','email','passager129@example.test','pickupLabel','Gare fictive','pickupLon',-1.54,'pickupLat',47.21,'dropoffLabel','Aéroport fictif','dropoffLon',-1.60,'dropoffLat',47.15,'pickupAt',t,'passengers',2,'luggage',1,'totalCents',5000,'distanceM',16000,'durationS',1800,'instantOk',false);
 second_base:=base||jsonb_build_object('clientName','Autre fictif','phone','+33600000128','email','other129@example.test','pickupAt',t+interval '1 day');
 SELECT q.booking_id,q.reference INTO bk,ref FROM app.public_booking_request(base) q;
 SELECT q.booking_id,q.reference INTO other_bk,other_ref FROM app.public_booking_request(second_base) q;
 INSERT INTO app.passenger_booking_accounts(booking_id,passenger_user_id) VALUES(bk,me),(other_bk,other);
 SET LOCAL ROLE app_user;PERFORM set_config('app.user_id',d::text,true);
 PERFORM app.set_booking_status(bk,'confirmed');PERFORM app.set_booking_status(other_bk,'confirmed');RESET ROLE;
 selected:=jsonb_build_array(base||jsonb_build_object('pickupAt',t+interval '7 days'));
 SELECT count(*) INTO n FROM app.public_booking_series(sid,me,fp,ref,selected);ASSERT n=1,'Série initiale';
 SELECT booking_id INTO first_child FROM app.booking_series WHERE series_id=sid;
 SELECT count(*) INTO nb FROM app.bookings;SELECT count(*) INTO nn FROM app.notifications;SELECT count(*) INTO ne FROM app.email_queue;
 -- Un vrai renvoi du même UUID doit toujours fonctionner.
 SELECT count(*) INTO n FROM app.public_booking_series(sid,me,fp,ref,selected);ASSERT n=1,'Idempotence du même UUID';
 denied:=false;BEGIN PERFORM app.public_booking_series(gen_random_uuid(),me,fp,ref,selected);EXCEPTION WHEN SQLSTATE 'P4129' THEN denied:=true;END;
 ASSERT denied,'Un second UUID a créé une série en double';
 denied:=false;BEGIN PERFORM app.public_booking_series(gen_random_uuid(),me,fp,ref,jsonb_build_array(base||jsonb_build_object('pickupAt',t+interval '7 days 1 hour')));EXCEPTION WHEN SQLSTATE 'P4129' THEN denied:=true;END;
 ASSERT denied,'Une date à moins de 2 h d’une réservation a été acceptée';
 denied:=false;BEGIN PERFORM app.public_booking_series(gen_random_uuid(),me,fp,ref,jsonb_build_array(base||jsonb_build_object('pickupAt',t+interval '14 days'),base||jsonb_build_object('pickupAt',t+interval '14 days 1 hour')));EXCEPTION WHEN SQLSTATE 'P4129' THEN denied:=true;END;
 ASSERT denied,'Deux dates de la série se recouvrent';
 ASSERT (SELECT count(*) FROM app.bookings)=nb AND (SELECT count(*) FROM app.notifications)=nn AND (SELECT count(*) FROM app.email_queue)=ne,'Un refus a laissé des écritures ou alertes';
 -- Autre compte distinct, même chauffeur et horaire : ce n'est pas le doublon du premier passager.
 SELECT count(*) INTO n FROM app.public_booking_series(gen_random_uuid(),other,fp,other_ref,jsonb_build_array(second_base||jsonb_build_object('pickupAt',t+interval '7 days')));ASSERT n=1,'Autre passager bloqué';
 -- Le seuil est strict : exactement deux heures reste admissible.
 SELECT count(*) INTO n FROM app.public_booking_series(gen_random_uuid(),me,fp,ref,jsonb_build_array(base||jsonb_build_object('pickupAt',t+interval '7 days 2 hours')));ASSERT n=1,'Frontière à 2 h refusée';
 -- Une course annulée ne bloque pas une nouvelle demande à l'heure initiale.
 SET LOCAL ROLE app_user;PERFORM set_config('app.user_id',d::text,true);PERFORM app.set_booking_status(first_child,'cancelled');RESET ROLE;
 SELECT count(*) INTO n FROM app.public_booking_series(gen_random_uuid(),me,fp,ref,selected);ASSERT n=1,'Course annulée bloque encore la date';
 RAISE EXCEPTION 'TESTS_OK';
END $test$;
