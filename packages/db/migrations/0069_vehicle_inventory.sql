-- Carnet véhicule privé et déclaratif. Les nouvelles fiches restent non actives :
-- ne pas diffuser un véhicule non vérifié (ni changer l'identité des courses existantes).
BEGIN;
CREATE TABLE app.vehicle_operations (
 vehicle_id uuid PRIMARY KEY REFERENCES app.vehicles(id) ON DELETE CASCADE,
 insurance_until date CHECK(insurance_until BETWEEN DATE '2000-01-01' AND DATE '2100-12-31'),
 inspection_due date CHECK(inspection_due BETWEEN DATE '2000-01-01' AND DATE '2100-12-31'),
 maintenance_due date CHECK(maintenance_due BETWEEN DATE '2000-01-01' AND DATE '2100-12-31'),
 revision int NOT NULL DEFAULT 1 CHECK(revision>0),
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE app.vehicle_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.vehicle_operations FROM PUBLIC,app_user;

CREATE FUNCTION app.my_vehicle_inventory() RETURNS TABLE(id uuid,make text,model text,plate text,category text,seats smallint,luggage_capacity smallint,is_active boolean,insurance_until text,inspection_due text,maintenance_due text,revision int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT v.id,v.make,v.model,v.plate,v.category::text,v.seats,v.luggage_capacity,v.is_active,
 to_char(o.insurance_until,'YYYY-MM-DD'),to_char(o.inspection_due,'YYYY-MM-DD'),to_char(o.maintenance_due,'YYYY-MM-DD'),COALESCE(o.revision,0)
 FROM app.vehicles v LEFT JOIN app.vehicle_operations o ON o.vehicle_id=v.id
 WHERE v.driver_id=app.current_user_id()
 ORDER BY v.is_active DESC,v.created_at,v.id
$$;

CREATE FUNCTION app.add_inventory_vehicle(p_make text,p_model text,p_plate text,p_category text,p_seats int,p_luggage int) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id(); v app.vehicles; normalized text; n bigint;
BEGIN
 IF me IS NULL THEN RAISE EXCEPTION 'Accès interdit' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM app.drivers WHERE id=me FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Accès interdit' USING ERRCODE='42501'; END IF;
 p_make:=btrim(p_make);p_model:=btrim(p_model);p_plate:=regexp_replace(upper(btrim(p_plate)),'[[:space:]-]+','-','g');
 normalized:=replace(p_plate,'-','');
 IF p_make IS NULL OR length(p_make) NOT BETWEEN 1 AND 60 OR p_model IS NULL OR length(p_model) NOT BETWEEN 1 AND 60
  OR p_plate IS NULL OR p_plate !~ '^[A-Z0-9]+(-[A-Z0-9]+)*$' OR length(p_plate) NOT BETWEEN 4 AND 15 OR length(normalized) NOT BETWEEN 4 AND 12
  OR p_category IS NULL OR p_category NOT IN ('berline','van','premium','electrique') OR p_seats IS NULL OR p_seats NOT BETWEEN 1 AND 8
  OR (p_luggage IS NOT NULL AND p_luggage NOT BETWEEN 0 AND 12) THEN RAISE EXCEPTION 'Véhicule invalide' USING ERRCODE='22023'; END IF;
 SELECT count(*) INTO n FROM app.vehicles WHERE driver_id=me AND regexp_replace(upper(plate),'[^A-Z0-9]','','g')=normalized;
 IF n>1 THEN RETURN 'duplicate'; END IF;
 IF n=1 THEN
   SELECT * INTO v FROM app.vehicles WHERE driver_id=me AND regexp_replace(upper(plate),'[^A-Z0-9]','','g')=normalized;
   IF NOT v.is_active AND v.make=p_make AND v.model=p_model AND v.category::text=p_category AND v.seats=p_seats AND v.luggage_capacity IS NOT DISTINCT FROM p_luggage THEN RETURN 'existing'; END IF;
   RETURN 'duplicate';
 END IF;
 INSERT INTO app.vehicles(driver_id,make,model,plate,category,seats,luggage_capacity,is_active)
 VALUES(me,p_make,p_model,p_plate,p_category::app.vehicle_cat,p_seats,p_luggage,false);
 RETURN 'created';
END $$;

CREATE FUNCTION app.save_vehicle_dates(p_vehicle uuid,p_revision int,p_insurance date,p_inspection date,p_maintenance date) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE current_revision int;
BEGIN
 IF p_revision IS NULL OR p_revision<0 OR p_revision>=2147483647 OR
  (p_insurance IS NOT NULL AND p_insurance NOT BETWEEN DATE '2000-01-01' AND DATE '2100-12-31') OR
  (p_inspection IS NOT NULL AND p_inspection NOT BETWEEN DATE '2000-01-01' AND DATE '2100-12-31') OR
  (p_maintenance IS NOT NULL AND p_maintenance NOT BETWEEN DATE '2000-01-01' AND DATE '2100-12-31')
 THEN RAISE EXCEPTION 'Échéance invalide' USING ERRCODE='22023'; END IF;
 PERFORM 1 FROM app.vehicles WHERE id=p_vehicle AND driver_id=app.current_user_id() FOR UPDATE;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT revision INTO current_revision FROM app.vehicle_operations WHERE vehicle_id=p_vehicle;
 IF COALESCE(current_revision,0)<>p_revision THEN RETURN 'stale'; END IF;
 INSERT INTO app.vehicle_operations(vehicle_id,insurance_until,inspection_due,maintenance_due)
 VALUES(p_vehicle,p_insurance,p_inspection,p_maintenance)
 ON CONFLICT(vehicle_id) DO UPDATE SET insurance_until=excluded.insurance_until,inspection_due=excluded.inspection_due,
 maintenance_due=excluded.maintenance_due,revision=app.vehicle_operations.revision+1,updated_at=now();
 RETURN 'saved';
END $$;
REVOKE ALL ON FUNCTION app.my_vehicle_inventory(),app.add_inventory_vehicle(text,text,text,text,int,int),app.save_vehicle_dates(uuid,int,date,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.my_vehicle_inventory(),app.add_inventory_vehicle(text,text,text,text,int,int),app.save_vehicle_dates(uuid,int,date,date,date) TO app_user;
COMMIT;
