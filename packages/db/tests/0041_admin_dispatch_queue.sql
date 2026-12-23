DO $test$
DECLARE
  admin_id uuid := '11111111-1111-1111-1111-111111111111';
  a uuid := '22222222-2222-2222-2222-222222222222';
  b uuid := '33333333-3333-3333-3333-333333333333';
  x app.bookings;
  current_offer uuid;
  price uuid;
  flags jsonb;
  denied boolean := false;
BEGIN
  INSERT INTO app.profiles (id,display_name,role) VALUES (admin_id,'Admin','admin'),(a,'Driver A','driver'),(b,'Driver B','driver');
  INSERT INTO app.drivers (id,slug,company_name,status) VALUES (a,'triage-a','A','verified'),(b,'triage-b','B','verified');
  INSERT INTO app.bookings (owner_driver_id, source, reference, pickup_at, pickup_address, dropoff_address, channel)
  SELECT a,'public',r,now() + delay,'ADRESSE CONFIDENTIELLE','Y',channel
  FROM (VALUES
    ('RV-2612-990001',interval '30 min','page'),
    ('RV-2612-990002',interval '90 min','qr'),
    ('RV-2612-990003',interval '2 hours','page'),
    ('RV-2612-990004',interval '3 hours','page'),
    ('RV-2612-990005',interval '4 hours','page'),
    ('RV-2612-990006',interval '5 hours','page'),
    ('RV-2612-990007',interval '6 hours','page'),
    ('RV-2612-990008',interval '8 days','page'),
    ('RV-2612-990009',interval '10 hours',NULL),
    ('RV-2612-990010',interval '11 hours','page')
  ) v(r,delay,channel);
  FOR x IN SELECT * FROM app.bookings WHERE reference LIKE 'RV-2612-99%' AND reference <> 'RV-2612-990007' LOOP
    INSERT INTO app.price_versions (booking_id,total_cents,created_by) VALUES(x.id,10000,a) RETURNING id INTO price;
    UPDATE app.bookings SET price_version_id=price WHERE id=x.id;
    UPDATE app.bookings SET status='confirmed' WHERE id=x.id;
    -- Fixture de suivi : le choix du détenteur existe, si la migration 0055 est présente.
    IF to_regclass('app.booking_dispatch_commission_choices') IS NOT NULL AND x.channel IS NOT NULL THEN
      EXECUTE 'INSERT INTO app.booking_dispatch_commission_choices(booking_id,commission_bp) VALUES($1,1000)' USING x.id;
    END IF;
    IF x.reference IN ('RV-2612-990002','RV-2612-990003','RV-2612-990004','RV-2612-990005') THEN
      INSERT INTO app.shares(booking_id,from_driver_id,to_driver_id,commission_bp,expires_at)
      VALUES (x.id,a,b,1000,now() + CASE WHEN x.reference='RV-2612-990002' THEN interval '20 min' ELSE interval '-10 min' END)
      RETURNING id INTO current_offer;
      IF x.reference <> 'RV-2612-990005' THEN
        INSERT INTO app.audit_logs(actor_id,action,entity,entity_id) VALUES(admin_id,'dispatch.offer_created','shares',current_offer);
      END IF;
      IF x.reference='RV-2612-990004' THEN
        UPDATE app.shares SET status='expired' WHERE id=current_offer;
        UPDATE app.bookings SET assigned_driver_id=a WHERE id=x.id;
      END IF;
    END IF;
    IF x.reference='RV-2612-990006' THEN
      UPDATE app.bookings SET assigned_driver_id=b WHERE id=x.id;
    ELSIF x.reference='RV-2612-990010' THEN
      UPDATE app.bookings SET assigned_driver_id=a WHERE id=x.id;
    END IF;
  END LOOP;
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id',b::text,true);
  BEGIN PERFORM app.admin_dispatch_queue('toutes',1); EXCEPTION WHEN insufficient_privilege THEN denied := true; END;
  ASSERT denied;
  PERFORM set_config('app.user_id',admin_id::text,true);
  flags := app.admin_dispatch_queue('toutes',1);
  ASSERT flags #>> '{counts,toutes}'='5' AND flags #>> '{counts,attente}'='1' AND flags #>> '{counts,action}'='4';
  ASSERT flags #>> '{items,0,status}'='sans_offre' AND flags #>> '{items,0,urgent}'='true';
  ASSERT flags #>> '{items,1,status}'='attente';
  ASSERT flags #>> '{items,2,status}'='expiree';
  ASSERT flags #>> '{items,3,status}'='reproposer';
  ASSERT flags #>> '{items,4,status}'='partage_existant';
  ASSERT jsonb_array_length(app.admin_dispatch_queue('attente',1)->'items')=1;
  ASSERT jsonb_array_length(app.admin_dispatch_queue('action',2)->'items')=0;
  ASSERT position('ADRESSE CONFIDENTIELLE' IN flags::text)=0;
  ASSERT NOT ((flags #> '{items,0}') ?| ARRAY['driver_id','client_id','phone','pickup_address','coordinates']);
  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
