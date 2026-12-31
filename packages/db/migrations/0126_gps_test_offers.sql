-- Exercices de répartition isolés des commandes, réservations, clients et commissions.
BEGIN;
CREATE TABLE app.gps_test_runs(
 slot bigint PRIMARY KEY, pickup text NOT NULL, dropoff text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(), pickup_at timestamptz NOT NULL,
 offers int NOT NULL DEFAULT 0, devices int NOT NULL DEFAULT 0, accepted_push int,
 CHECK(offers>=0 AND devices>=0 AND (accepted_push IS NULL OR accepted_push BETWEEN 0 AND devices))
);
CREATE TABLE app.gps_test_offers(
 slot bigint REFERENCES app.gps_test_runs(slot) ON DELETE CASCADE,
 driver_id uuid REFERENCES app.drivers(id) ON DELETE CASCADE,
 distance_m int NOT NULL CHECK(distance_m>=0),
 rank int NOT NULL CHECK(rank>0),
 answer text CHECK(answer IN ('accepted','declined')), answered_at timestamptz,
 PRIMARY KEY(slot,driver_id)
);
ALTER TABLE app.gps_test_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.gps_test_offers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.gps_test_runs,app.gps_test_offers FROM PUBLIC,app_user;

-- Une exécution par créneau, même si deux requêtes arrivent en même temps.
-- Le serveur transmet la liste figée des comptes autorisés et les distances calculées sur le GPS.
CREATE FUNCTION app.gps_test_prepare(p_slot bigint,p_ids uuid[],p_near jsonb,p_pickup text,p_dropoff text,p_at timestamptz)
RETURNS TABLE(endpoint text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE n int; count_devices int;
BEGIN
  IF p_slot<>floor(extract(epoch from clock_timestamp())/900)::bigint OR cardinality(p_ids)<1 OR cardinality(p_ids)>50 THEN RETURN; END IF;
  INSERT INTO app.gps_test_runs(slot,pickup,dropoff,pickup_at) VALUES(p_slot,p_pickup,p_dropoff,p_at)
  ON CONFLICT(slot) DO NOTHING;
  IF NOT FOUND THEN RETURN; END IF;
  WITH fresh AS(
    SELECT DISTINCT d.id AS did,(x->>'km')::float8 AS km
    FROM jsonb_array_elements(p_near) x JOIN app.drivers d ON d.slug=x->>'slug'
    JOIN app.driver_gps_presence g ON g.driver_id=d.id
    WHERE d.id=ANY(p_ids) AND d.status='verified' AND d.xcell_rides
      AND g.expires_at>clock_timestamp() AND g.captured_at BETWEEN clock_timestamp()-interval '60 seconds' AND clock_timestamp()
      AND (x->>'km')::float8 BETWEEN 0 AND 30
      AND EXISTS(SELECT 1 FROM app.push_subscriptions s WHERE s.driver_id=d.id AND s.endpoint LIKE 'Expo%')
    ORDER BY km,did LIMIT 3
  ), added AS(
    INSERT INTO app.gps_test_offers(slot,driver_id,distance_m,rank)
    SELECT p_slot,did,round(km*1000)::int,row_number() OVER(ORDER BY km,did)::int FROM fresh RETURNING driver_id
  )
  INSERT INTO app.notifications(recipient_id,kind,title,body,link,pushed_at)
    SELECT driver_id,'new_offer','[TEST] Proposition de course','Exercice fictif : aucun déplacement, aucun client, aucun paiement. Ouvre pour répondre.',
      '/espace/propositions/test/'||p_slot::text,clock_timestamp() FROM added;
  GET DIAGNOSTICS n=ROW_COUNT;
  SELECT count(*) INTO count_devices FROM app.gps_test_offers o JOIN app.push_subscriptions s ON s.driver_id=o.driver_id WHERE o.slot=p_slot AND s.endpoint LIKE 'Expo%';
  UPDATE app.gps_test_runs SET offers=n,devices=count_devices WHERE slot=p_slot;
  RETURN QUERY SELECT s.endpoint FROM app.gps_test_offers o JOIN app.push_subscriptions s ON s.driver_id=o.driver_id WHERE o.slot=p_slot AND s.endpoint LIKE 'Expo%';
END $$;
CREATE FUNCTION app.my_gps_test(p_slot bigint) RETURNS TABLE(pickup text,dropoff text,pickup_at timestamptz,distance_m int,rank int,answer text,expired boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
  SELECT r.pickup,r.dropoff,r.pickup_at,o.distance_m,o.rank,o.answer,r.created_at+interval '15 minutes'<=now()
  FROM app.gps_test_runs r JOIN app.gps_test_offers o ON o.slot=r.slot
  WHERE r.slot=p_slot AND o.driver_id=app.current_user_id()
$$;
CREATE FUNCTION app.answer_gps_test(p_slot bigint,p_answer text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
 IF p_answer NOT IN ('accepted','declined') OR p_answer IS NULL THEN RETURN false;END IF;
 UPDATE app.gps_test_offers o SET answer=p_answer,answered_at=clock_timestamp()
 WHERE o.slot=p_slot AND o.driver_id=app.current_user_id() AND o.answer IS NULL
 AND EXISTS(SELECT 1 FROM app.gps_test_runs r WHERE r.slot=o.slot AND r.created_at+interval '15 minutes'>clock_timestamp());
 RETURN FOUND;
END $$;
-- Les résultats d’exercice sont temporaires, ainsi que leurs notifications.
CREATE FUNCTION app.gps_test_cleanup() RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=app,pg_temp AS $$
 DELETE FROM app.notifications WHERE link IN (SELECT '/espace/propositions/test/'||slot::text FROM app.gps_test_runs WHERE created_at<clock_timestamp()-interval '7 days') AND title='[TEST] Proposition de course';
 DELETE FROM app.gps_test_runs WHERE created_at<clock_timestamp()-interval '7 days';
$$;
REVOKE ALL ON FUNCTION app.gps_test_cleanup() FROM PUBLIC,app_user;
REVOKE ALL ON FUNCTION app.gps_test_prepare(bigint,uuid[],jsonb,text,text,timestamptz),app.my_gps_test(bigint),app.answer_gps_test(bigint,text) FROM PUBLIC,app_user;
GRANT EXECUTE ON FUNCTION app.my_gps_test(bigint),app.answer_gps_test(bigint,text) TO app_user;
COMMIT;
