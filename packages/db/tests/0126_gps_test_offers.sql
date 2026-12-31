DO $test$
DECLARE a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); sa text:='qa-a-'||substr(a::text,1,8); sb text:='qa-b-'||substr(b::text,1,8); sc text:='qa-c-'||substr(c::text,1,8); sid uuid; slot_now bigint:=floor(extract(epoch from clock_timestamp())/900)::bigint; near jsonb; rejected boolean;
BEGIN
 INSERT INTO app.profiles(id,display_name,role) VALUES(a,'Test A','driver'),(b,'Test B','driver'),(c,'Test C','driver');
 INSERT INTO app.drivers(id,slug,company_name,status,xcell_rides) VALUES(a,sa,'Test A','verified',true),(b,sb,'Test B','verified',true),(c,sc,'Test C','verified',true);
 INSERT INTO app.push_subscriptions(driver_id,endpoint) VALUES(a,'ExpoPushToken[aaa111111111]'),(b,'ExpoPushToken[bbb111111111]'),(c,'ExpoPushToken[ccc111111111]');
 INSERT INTO app.driver_gps_presence(driver_id,session_id,expires_at,lat,lon,accuracy,captured_at)
 VALUES(a,gen_random_uuid(),clock_timestamp()+interval '1 hour',47.21,-1.55,10,clock_timestamp()),
       (b,gen_random_uuid(),clock_timestamp()+interval '1 hour',47.21,-1.54,10,clock_timestamp()-interval '61 seconds'),
       (c,gen_random_uuid(),clock_timestamp()+interval '1 hour',47.21,-1.53,10,clock_timestamp());
 near:=jsonb_build_array(jsonb_build_object('slug',sa,'km',1.2),jsonb_build_object('slug',sb,'km',0.1),jsonb_build_object('slug',sc,'km',0.01));
 ASSERT (SELECT count(*) FROM app.gps_test_prepare(slot_now,ARRAY[a,b],near,'Gare fictive','Commerce fictif',clock_timestamp()+interval '20 minutes'))=1,'GPS périmé ou compte non autorisé retenu';
 ASSERT (SELECT count(*) FROM app.gps_test_prepare(slot_now,ARRAY[a,b],near,'Gare fictive','Commerce fictif',clock_timestamp()+interval '20 minutes'))=0,'Doublon';
 ASSERT (SELECT count(*) FROM app.gps_test_offers WHERE slot=slot_now)=1,'Une seule proposition';
 ASSERT (SELECT count(*) FROM app.notifications WHERE recipient_id=a AND link='/espace/propositions/test/'||slot_now::text AND pushed_at IS NOT NULL)=1,'Notification de test séparée';
 ASSERT NOT EXISTS(SELECT 1 FROM app.bookings WHERE owner_driver_id IN(a,b,c)),'Course réelle créée';
 PERFORM set_config('app.user_id',b::text,true);SET LOCAL ROLE app_user;
 ASSERT (SELECT count(*) FROM app.my_gps_test(slot_now))=0,'Accès non destinataire';
 ASSERT NOT app.answer_gps_test(slot_now,'accepted'),'Autre chauffeur répond';
 rejected:=false;BEGIN PERFORM * FROM app.gps_test_prepare(slot_now,ARRAY[b],near,'X','Y',now());EXCEPTION WHEN insufficient_privilege THEN rejected:=true;END;
 ASSERT rejected,'Envoi accessible à un chauffeur';
 PERFORM set_config('app.user_id',a::text,true);
 ASSERT (SELECT count(*) FROM app.my_gps_test(slot_now))=1,'Destinataire ne voit pas le test';
 ASSERT app.answer_gps_test(slot_now,'accepted'),'Réponse refusée';
 ASSERT NOT app.answer_gps_test(slot_now,'declined'),'Réponse modifiée';
 RESET ROLE;
 ASSERT (SELECT answer FROM app.gps_test_offers WHERE slot=slot_now AND driver_id=a)='accepted','Réponse non enregistrée';
 UPDATE app.gps_test_runs SET created_at=clock_timestamp()-interval '8 days' WHERE slot=slot_now;
 PERFORM app.gps_test_cleanup();
 ASSERT NOT EXISTS(SELECT 1 FROM app.gps_test_offers WHERE slot=slot_now),'Résultats conservés';
 ASSERT NOT EXISTS(SELECT 1 FROM app.notifications WHERE link='/espace/propositions/test/'||slot_now::text),'Notification conservée';
 RAISE EXCEPTION 'TESTS_OK';
END $test$;
