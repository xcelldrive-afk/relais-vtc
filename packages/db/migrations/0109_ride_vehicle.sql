-- Véhicule des courses : le chauffeur le choisit parmi ses fiches. Un seul à la fois, celui que voient les clients et le dispatch.
-- Jusqu'ici, une fiche ajoutée dans « Mes véhicules » restait non active sans issue, alors que la facturation publiait un véhicule sans contrôle.
-- Désormais l'administrateur est prévenu de chaque choix, et rien ne change pendant une course en cours.
BEGIN;

CREATE FUNCTION app.set_ride_vehicle(p_vehicle uuid) RETURNS TABLE (result text, too_small int)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid := app.current_user_id(); v app.vehicles; n int;
BEGIN
  PERFORM 1 FROM app.drivers WHERE id = me FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Accès interdit' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v FROM app.vehicles x WHERE x.id = p_vehicle AND x.driver_id = me;
  IF NOT FOUND THEN RETURN QUERY SELECT 'unavailable', 0; RETURN; END IF;
  IF v.plate IS NULL THEN RETURN QUERY SELECT 'plate', 0; RETURN; END IF;
  IF EXISTS (SELECT 1 FROM app.bookings b WHERE COALESCE(b.assigned_driver_id, b.owner_driver_id) = me AND b.status IN ('en_route', 'arrived', 'on_board')) THEN
    RETURN QUERY SELECT 'busy', 0; RETURN; END IF;
  SELECT count(*) INTO n FROM app.bookings b WHERE COALESCE(b.assigned_driver_id, b.owner_driver_id) = me AND b.status IN ('confirmed', 'accepted') AND b.pickup_at > now() AND b.passengers > v.seats;
  IF v.is_active AND NOT EXISTS (SELECT 1 FROM app.vehicles x WHERE x.driver_id = me AND x.is_active AND x.id <> v.id) THEN RETURN QUERY SELECT 'same', n; RETURN; END IF;
  UPDATE app.vehicles x SET is_active = (x.id = v.id) WHERE x.driver_id = me AND x.is_active <> (x.id = v.id);
  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  SELECT p.id, 'account_update', 'Véhicule à contrôler', d.company_name || ' · ' || v.make || ' ' || v.model || ' · ' || v.plate, '/admin/chauffeurs/' || me || '/vehicules'
  FROM app.profiles p CROSS JOIN app.drivers d WHERE p.role = 'admin' AND d.id = me;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id) VALUES (me, 'vehicle.chosen', 'vehicles', v.id);
  RETURN QUERY SELECT 'done', n;
END $$;
REVOKE ALL ON FUNCTION app.set_ride_vehicle(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.set_ride_vehicle(uuid) TO app_user;

COMMIT;
