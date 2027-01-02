-- Une seule fiche par véhicule : marque, modèle, immatriculation, catégorie, places et bagages se corrigent dans « Mes véhicules ».
-- L'administrateur est prévenu par un déclencheur, quel que soit l'écran, dès que le véhicule vu par les clients change.
BEGIN;

CREATE FUNCTION app.vehicle_to_check() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  SELECT p.id, 'account_update', 'Véhicule à contrôler', d.company_name || ' · ' || NEW.make || ' ' || NEW.model || ' · ' || COALESCE(NEW.plate, 'sans immatriculation'), '/admin/chauffeurs/' || d.id || '/vehicules'
  FROM app.profiles p CROSS JOIN app.drivers d WHERE p.role = 'admin' AND d.id = NEW.driver_id;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION app.vehicle_to_check() FROM PUBLIC;
CREATE TRIGGER vehicle_added_to_check AFTER INSERT ON app.vehicles FOR EACH ROW WHEN (NEW.is_active) EXECUTE FUNCTION app.vehicle_to_check();
CREATE TRIGGER vehicle_changed_to_check AFTER UPDATE OF is_active, make, model, plate ON app.vehicles FOR EACH ROW
  WHEN (NEW.is_active AND (NOT OLD.is_active OR NEW.make IS DISTINCT FROM OLD.make OR NEW.model IS DISTINCT FROM OLD.model OR NEW.plate IS DISTINCT FROM OLD.plate)) EXECUTE FUNCTION app.vehicle_to_check();

CREATE OR REPLACE FUNCTION app.set_ride_vehicle(p_vehicle uuid) RETURNS TABLE (result text, too_small int)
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
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id) VALUES (me, 'vehicle.chosen', 'vehicles', v.id);
  RETURN QUERY SELECT 'done', n;
END $$;

CREATE FUNCTION app.save_vehicle_card(p_vehicle uuid, p_make text, p_model text, p_plate text, p_category text, p_seats int, p_luggage int) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid := app.current_user_id(); v app.vehicles; bare text; renamed boolean;
BEGIN
  PERFORM 1 FROM app.drivers WHERE id = me FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Accès interdit' USING ERRCODE = '42501'; END IF;
  p_make := btrim(p_make); p_model := btrim(p_model); p_plate := regexp_replace(upper(btrim(p_plate)), '[[:space:]-]+', '-', 'g'); bare := replace(p_plate, '-', '');
  IF p_make IS NULL OR length(p_make) NOT BETWEEN 1 AND 60 OR p_model IS NULL OR length(p_model) NOT BETWEEN 1 AND 60
    OR p_plate IS NULL OR p_plate !~ '^[A-Z0-9]+(-[A-Z0-9]+)*$' OR length(p_plate) NOT BETWEEN 4 AND 15 OR length(bare) NOT BETWEEN 4 AND 12
    OR p_category IS NULL OR p_category NOT IN ('berline', 'van', 'premium', 'electrique') OR p_seats IS NULL OR p_seats NOT BETWEEN 1 AND 8
    OR (p_luggage IS NOT NULL AND p_luggage NOT BETWEEN 0 AND 12) THEN RAISE EXCEPTION 'Véhicule invalide' USING ERRCODE = '22023'; END IF;
  SELECT * INTO v FROM app.vehicles x WHERE x.id = p_vehicle AND x.driver_id = me;
  IF NOT FOUND THEN RETURN 'unavailable'; END IF;
  IF EXISTS (SELECT 1 FROM app.vehicles x WHERE x.driver_id = me AND x.id <> v.id AND regexp_replace(upper(x.plate), '[^A-Z0-9]', '', 'g') = bare) THEN RETURN 'duplicate'; END IF;
  renamed := (v.make, v.model, v.plate) IS DISTINCT FROM (p_make, p_model, p_plate);
  IF NOT renamed AND (v.category::text, v.seats::int, v.luggage_capacity::int) IS NOT DISTINCT FROM (p_category, p_seats, p_luggage) THEN RETURN 'same'; END IF;
  IF renamed AND v.is_active AND EXISTS (SELECT 1 FROM app.bookings b WHERE COALESCE(b.assigned_driver_id, b.owner_driver_id) = me AND b.status IN ('en_route', 'arrived', 'on_board')) THEN RETURN 'busy'; END IF;
  UPDATE app.vehicles x SET make = p_make, model = p_model, plate = p_plate, category = p_category::app.vehicle_cat, seats = p_seats, luggage_capacity = p_luggage WHERE x.id = v.id;
  IF renamed THEN INSERT INTO app.audit_logs (actor_id, action, entity, entity_id) VALUES (me, 'vehicle.renamed', 'vehicles', v.id); RETURN 'renamed'; END IF;
  RETURN 'saved';
END $$;
REVOKE ALL ON FUNCTION app.save_vehicle_card(uuid, text, text, text, text, int, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.save_vehicle_card(uuid, text, text, text, text, int, int) TO app_user;

COMMIT;
