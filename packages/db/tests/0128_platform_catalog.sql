-- Recette entièrement fictive : catalogue, références isolées, droits et immutabilité.
DO $test$
DECLARE
 a uuid:='12800000-0000-4000-8000-00000000000a';
 b uuid:='12800000-0000-4000-8000-00000000000b';
 first_id uuid:=gen_random_uuid(); second_id uuid:=gen_random_uuid();
 duplicate_id uuid:=gen_random_uuid(); other_id uuid:=gen_random_uuid();
 city_id uuid:=gen_random_uuid(); airports_id uuid:=gen_random_uuid();
 rejected boolean:=false; n int; fld text; pattern text;
 pv uuid; month_start date; month_end date; net bigint; complete_count bigint;
BEGIN
 ASSERT enum_range(NULL::app.ride_platform)::text[]=ARRAY['booking_taxi','transferz','welcome_pickups','transfeero','gettransfer','mozio','jayride','holidaytaxis','sixt_ride','trip_com','oulvgo','get_e','ta_connections','kiwitaxi','talixo','cartrawler','mytransfers','city_airport_taxis','airports_taxi_transfers','ziptransfers','suntransfers','rolzo','itransfers','limolane','airporttaxis','transferise','bookvion','taxiqo','spatnik','expatride','jamtransfer','autre'], 'Catalogue app.ride_platform incomplet ou ordre différent';
 INSERT INTO app.profiles (id,display_name) VALUES (a,'Chauffeur A fictif'),(b,'Chauffeur B fictif');
 INSERT INTO app.drivers (id,slug,company_name,status) VALUES (a,'fictif-128-a','Fictif A','verified'),(b,'fictif-128-b','Fictif B','verified');
 SET LOCAL ROLE app_user;
 PERFORM set_config('app.user_id',a::text,true);
 INSERT INTO app.bookings(id,owner_driver_id,source,status,pickup_address,dropoff_address,pickup_at,platform,platform_ref)
 VALUES(first_id,a,'platform','draft','Gare fictive','Aéroport fictif',now()+interval '3 hours','sixt_ride','REF-128');
 INSERT INTO app.bookings(id,owner_driver_id,source,status,pickup_address,dropoff_address,pickup_at,platform,platform_ref)
 VALUES(second_id,a,'platform','draft','Gare fictive','Aéroport fictif',now()+interval '4 hours','trip_com','REF-128');
 BEGIN
  INSERT INTO app.bookings(id,owner_driver_id,source,status,pickup_address,dropoff_address,pickup_at,platform,platform_ref)
  VALUES(duplicate_id,a,'platform','draft','Gare fictive','Aéroport fictif',now()+interval '5 hours','sixt_ride','ref-128');
 EXCEPTION WHEN unique_violation THEN rejected:=true; END;
 ASSERT rejected, 'Référence dupliquée sur le même compte plateforme acceptée';
 rejected:=false;
 BEGIN UPDATE app.bookings SET platform='oulvgo' WHERE id=first_id;
 EXCEPTION WHEN SQLSTATE 'P0001' OR insufficient_privilege THEN rejected:=true; END;
 ASSERT rejected, 'Source plateforme modifiée après création';
 PERFORM set_config('app.user_id',b::text,true);
 SELECT count(*) INTO n FROM app.bookings WHERE id IN (first_id,second_id);
 ASSERT n=0, 'Un autre chauffeur accède au dossier';
 INSERT INTO app.bookings(id,owner_driver_id,source,status,pickup_address,dropoff_address,pickup_at,platform,platform_ref)
 VALUES(other_id,b,'platform','draft','Gare fictive','Aéroport fictif',now()+interval '3 hours','sixt_ride','REF-128');
 SELECT count(*) INTO n FROM app.bookings WHERE id=other_id;
 ASSERT n=1, 'Référence individuelle non isolée par chauffeur';
 -- Même filtre que la liste web ; le périmètre est celui du détenteur.
 fld:='sixt_ride'; pattern:='%ref-128%';
 SELECT count(*) INTO n FROM app.bookings r
 WHERE (r.owner_driver_id=b OR r.assigned_driver_id=b) AND
   (fld='all' OR (r.owner_driver_id=b AND ((fld='platforms' AND r.platform IS NOT NULL) OR r.platform::text=fld)))
   AND (r.owner_driver_id=b AND r.platform_ref ILIKE pattern);
 ASSERT n=1, 'Recherche par référence externe traverse les comptes';
 PERFORM set_config('app.user_id',a::text,true);
 SELECT count(*) INTO n FROM app.bookings r
 WHERE (r.owner_driver_id=a OR r.assigned_driver_id=a) AND
   (fld='all' OR (r.owner_driver_id=a AND ((fld='platforms' AND r.platform IS NOT NULL) OR r.platform::text=fld)))
   AND (r.owner_driver_id=a AND r.platform_ref ILIKE pattern);
 ASSERT n=1, 'Filtre SIXT doit distinguer une référence identique Trip.com';
 fld:='platforms';
 SELECT count(*) INTO n FROM app.bookings r
 WHERE (r.owner_driver_id=a OR r.assigned_driver_id=a) AND
   (fld='all' OR (r.owner_driver_id=a AND ((fld='platforms' AND r.platform IS NOT NULL) OR r.platform::text=fld)))
   AND (r.owner_driver_id=a AND r.platform_ref ILIKE pattern);
 ASSERT n=2, 'Recherche toutes plateformes incomplète';
 -- Le relevé agrège uniquement le montant enregistré des courses terminées du détenteur.
 INSERT INTO app.booking_passengers(booking_id,full_name) VALUES(first_id,'Passager fictif 128');
 INSERT INTO app.price_versions(booking_id,total_cents) VALUES(first_id,3755) RETURNING id INTO pv;
 UPDATE app.bookings SET price_version_id=pv WHERE id=first_id;
 PERFORM app.set_booking_status(first_id,'confirmed');
 PERFORM app.set_booking_status(first_id,'accepted'); -- Le détenteur prend explicitement la course.
 PERFORM app.set_booking_status(first_id,'en_route');
 PERFORM app.set_booking_status(first_id,'arrived');
 PERFORM app.set_booking_status(first_id,'on_board');
 PERFORM app.set_booking_status(first_id,'completed');
 SELECT date_trunc('month',pickup_at AT TIME ZONE 'Europe/Paris')::date INTO month_start FROM app.bookings WHERE id=first_id;
 month_end:=(month_start+interval '1 month')::date;
 SELECT count(*) FILTER(WHERE r.status='completed'),coalesce(sum(p.total_cents) FILTER(WHERE r.status='completed' AND p.total_cents>0),0)
 INTO complete_count,net
 FROM app.bookings r LEFT JOIN app.price_versions p ON p.id=r.price_version_id AND p.booking_id=r.id
 WHERE r.owner_driver_id=a AND r.source='platform' AND r.platform IS NOT NULL
 AND r.pickup_at>=(month_start::timestamp AT TIME ZONE 'Europe/Paris')
 AND r.pickup_at<(month_end::timestamp AT TIME ZONE 'Europe/Paris');
 ASSERT complete_count=1 AND net=3755,'Relevé de plateforme montant NET terminé incorrect';
 PERFORM set_config('app.user_id',b::text,true);
 SELECT count(*) FILTER(WHERE r.status='completed'),coalesce(sum(p.total_cents) FILTER(WHERE r.status='completed' AND p.total_cents>0),0)
 INTO complete_count,net
 FROM app.bookings r LEFT JOIN app.price_versions p ON p.id=r.price_version_id AND p.booking_id=r.id
 WHERE r.owner_driver_id=b AND r.source='platform' AND r.platform IS NOT NULL
 AND r.pickup_at>=(month_start::timestamp AT TIME ZONE 'Europe/Paris')
 AND r.pickup_at<(month_end::timestamp AT TIME ZONE 'Europe/Paris');
 ASSERT complete_count=0 AND net=0,'Relevé plateforme divulgue les montants d’un autre chauffeur';
 -- Les deux marques WEBY représentent deux sources et non un même numéro de course.
 PERFORM set_config('app.user_id',a::text,true);
 INSERT INTO app.bookings(id,owner_driver_id,source,status,pickup_address,dropoff_address,pickup_at,platform,platform_ref)
 VALUES(city_id,a,'platform','draft','Gare fictive','Aéroport fictif',now()+interval '6 hours','city_airport_taxis','WEBY-128'),
       (airports_id,a,'platform','draft','Gare fictive','Aéroport fictif',now()+interval '7 hours','airports_taxi_transfers','WEBY-128');
 SELECT count(*) INTO n FROM app.bookings WHERE owner_driver_id=a AND platform_ref='WEBY-128'
 AND platform::text IN ('city_airport_taxis','airports_taxi_transfers');
 ASSERT n=2,'Les deux sources WEBY ont été fusionnées';
 SELECT count(*) INTO n FROM app.bookings WHERE owner_driver_id=a AND platform_ref='WEBY-128' AND platform::text='city_airport_taxis';
 ASSERT n=1,'Le filtre City Airport Taxis confond les marques';
 rejected:=false;
 BEGIN INSERT INTO app.bookings(id,owner_driver_id,source,status,pickup_address,dropoff_address,pickup_at,platform,platform_ref)
 VALUES(gen_random_uuid(),a,'platform','draft','Gare fictive','Aéroport fictif',now()+interval '8 hours','airports_taxi_transfers','weby-128');
 EXCEPTION WHEN unique_violation THEN rejected:=true;END;
 ASSERT rejected,'Référence dupliquée pour la même marque WEBY';
 RESET ROLE;
 ASSERT (SELECT count(*) FROM app.bookings WHERE id IN (first_id,second_id,other_id))=3, 'Dossiers distincts attendus';
 RAISE EXCEPTION 'TESTS_OK';
END $test$;
