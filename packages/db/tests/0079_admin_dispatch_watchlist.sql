DO $test$
DECLARE
 admin_id uuid:='11111111-1111-4111-8111-111111111111';
 a uuid:='22222222-2222-4222-8222-222222222222';
 b uuid:='33333333-3333-4333-8333-333333333333';
 x app.bookings; p uuid; result jsonb; denied boolean:=false;
BEGIN
 INSERT INTO app.profiles(id,display_name,role) VALUES(admin_id,'Admin','admin'),(a,'Driver A','driver'),(b,'Driver B','driver');
 INSERT INTO app.drivers(id,slug,company_name,status) VALUES(a,'fictif-a','Société A','verified'),(b,'fictif-b','Société B','verified');
 INSERT INTO app.bookings(owner_driver_id,source,channel,reference,pickup_at,pickup_address,dropoff_address)
 SELECT a,'public',v.channel,v.ref,now()+v.delay,'ADRESSE FICTIVE CONFIDENTIELLE','Y'
 FROM (VALUES
 ('RV-2612-990001','page',interval '-30 minutes'),
 ('RV-2612-990002','qr',interval '-60 minutes'),
 ('RV-2612-990003','page',interval '2 hours'),
 ('RV-2612-990004','page',interval '-2 hours'),
 ('RV-2612-990005','page',interval '-4 hours'),
 ('RV-2612-990006','page',interval '3 hours'),
 ('RV-2612-990007','page',interval '-8 days'),
 ('RV-2612-990008',NULL,interval '-2 hours'),
 ('RV-2612-990009','page',interval '-2 hours'),
 ('RV-2612-990010','page',interval '9 days'),
 ('RV-2612-990011','page',interval '-3 hours')
 ) v(ref,channel,delay);
 FOR x IN SELECT * FROM app.bookings WHERE reference LIKE 'RV-2612-99%' LOOP
   INSERT INTO app.price_versions(booking_id,total_cents,created_by) VALUES(x.id,10000,a) RETURNING id INTO p;
   UPDATE app.bookings SET price_version_id=p WHERE id=x.id;
   UPDATE app.bookings SET status='confirmed' WHERE id=x.id;
   IF x.reference='RV-2612-990002' THEN
     INSERT INTO app.booking_network_preferences(booking_id) VALUES(x.id);
     UPDATE app.bookings SET assigned_driver_id=a WHERE id=x.id;
     INSERT INTO app.shares(booking_id,from_driver_id,to_driver_id,commission_bp,expires_at) VALUES(x.id,a,b,1000,now()-interval '10 minutes');
   ELSIF x.reference IN ('RV-2612-990003','RV-2612-990010') THEN
     INSERT INTO app.shares(booking_id,from_driver_id,to_driver_id,commission_bp,expires_at,status,accepted_by)
     VALUES(x.id,a,b,1000,now()+interval '30 minutes','accepted',b);
   ELSIF x.reference IN ('RV-2612-990004','RV-2612-990006','RV-2612-990011') THEN
     UPDATE app.bookings SET assigned_driver_id=a,status='accepted' WHERE id=x.id;
     IF x.reference='RV-2612-990011' THEN UPDATE app.bookings SET status='en_route' WHERE id=x.id; UPDATE app.bookings SET status='arrived' WHERE id=x.id; END IF;
   ELSIF x.reference='RV-2612-990005' THEN
     UPDATE app.bookings SET status='cancelled' WHERE id=x.id;
   ELSIF x.reference='RV-2612-990009' THEN
     UPDATE app.bookings SET assigned_driver_id=a WHERE id=x.id;
   END IF;
 END LOOP;
 SET LOCAL ROLE app_user;
 PERFORM set_config('app.user_id',b::text,true);
 BEGIN PERFORM app.admin_dispatch_watchlist('all',1); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END; ASSERT denied;
 PERFORM set_config('app.user_id',admin_id::text,true);
 result:=app.admin_dispatch_watchlist('all',1);
 ASSERT (result#>>'{counts,all}')::int=4, result::text;
 ASSERT (result#>>'{counts,past_unassigned}')::int=1;
 ASSERT (result#>>'{counts,offer_check}')::int=1;
 ASSERT (result#>>'{counts,assignment_check}')::int=1;
 ASSERT (result#>>'{counts,progress_check}')::int=1;
 ASSERT result#>>'{items,0,status}'='assignment_check';
 ASSERT EXISTS(SELECT 1 FROM jsonb_array_elements(result->'items') i WHERE i->>'reference'='RV-2612-990002' AND i->>'network_requested'='true');
 ASSERT position('CONFIDENTIELLE' IN result::text)=0;
 ASSERT NOT ((result#>'{items,0}') ?| ARRAY['booking_id','driver_id','client_id','phone','pickup_address','coordinates']);
 ASSERT jsonb_array_length(app.admin_dispatch_watchlist('past_unassigned',1)->'items')=1;
 ASSERT jsonb_array_length(app.admin_dispatch_watchlist('all',2)->'items')=0;
 denied:=false; BEGIN PERFORM app.admin_dispatch_watchlist('invalid',1); EXCEPTION WHEN invalid_parameter_value THEN denied:=true; END; ASSERT denied;
 RESET ROLE;
 RAISE EXCEPTION 'TESTS_OK';
END $test$;
