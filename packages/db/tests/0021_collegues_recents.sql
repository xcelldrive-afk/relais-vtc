DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  c uuid := '33333333-3333-3333-3333-333333333333';
  e uuid := '44444444-4444-4444-4444-444444444444';
  cla uuid := gen_random_uuid(); clc uuid := gen_random_uuid(); bk uuid; sh uuid; n int; r record;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver'), (b, 'B (test)', 'driver'), (c, 'C (test)', 'driver'), (e, 'E (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status, city) VALUES
    (a, 'test-a', 'Société A', 'verified', 'Nantes'), (b, 'test-b', 'Société B', 'verified', 'Nantes'),
    (c, 'test-c', 'Société C', 'verified', 'Rennes'), (e, 'test-e', 'Société E', 'verified', NULL);
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cla, a, 'Client A'), (clc, c, 'Client C');
  -- A confie deux courses à B (prises) ; C confie une course à A (prise par A) ; A propose à E (pas prise)
  FOR n IN 1..4 LOOP
    INSERT INTO app.bookings (owner_driver_id, client_id, status, pickup_address, dropoff_address, pickup_at)
    VALUES (CASE n WHEN 3 THEN c ELSE a END, CASE n WHEN 3 THEN clc ELSE cla END, 'draft', 'Gare', 'Aéroport', now() + n * interval '1 day') RETURNING id INTO bk;
    INSERT INTO app.price_versions (booking_id, total_cents, created_by) VALUES (bk, 7000, CASE n WHEN 3 THEN c ELSE a END);
    UPDATE app.bookings SET price_version_id = (SELECT id FROM app.price_versions WHERE booking_id = bk), status = 'confirmed' WHERE id = bk;
    INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp)
    VALUES (bk, CASE n WHEN 3 THEN c ELSE a END, CASE n WHEN 3 THEN a WHEN 4 THEN e ELSE b END, 1000) RETURNING id INTO sh;
    IF n < 4 THEN
      PERFORM set_config('app.user_id', (CASE n WHEN 3 THEN a ELSE b END)::text, true);
      PERFORM app.accept_share(sh);
    END IF;
  END LOOP;

  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  SELECT count(*) INTO n FROM app.recent_colleagues(); ASSERT n = 2, format('A : %s collègues (B et C, pas E)', n);
  SELECT * INTO r FROM app.recent_colleagues() WHERE id = b; ASSERT r.rides = 2 AND r.company_name = 'Société B' AND r.city = 'Nantes', format('B : %s', r);
  SELECT * INTO r FROM app.recent_colleagues() WHERE id = c; ASSERT r.rides = 1, format('C : %s', r);
  PERFORM set_config('app.user_id', e::text, true);
  SELECT count(*) INTO n FROM app.recent_colleagues(); ASSERT n = 0, 'E a des collègues récents';
  PERFORM set_config('app.user_id', b::text, true);
  SELECT count(*) INTO n FROM app.recent_colleagues() WHERE id = a; ASSERT n = 1, 'B ne voit pas A';
  RESET ROLE;
  -- Collègue suspendu : n'apparaît plus
  UPDATE app.drivers SET status = 'suspended' WHERE id = b;
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  SELECT count(*) INTO n FROM app.recent_colleagues() WHERE id = b; ASSERT n = 0, 'Collègue suspendu proposé';
  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
