-- Journal d'entretien déclaratif et privé. Les dépenses ne sont ni factures ni écritures financières.
BEGIN;
CREATE TABLE app.vehicle_maintenance_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 vehicle_id uuid NOT NULL REFERENCES app.vehicles(id) ON DELETE RESTRICT,
 driver_id uuid NOT NULL REFERENCES app.drivers(id) ON DELETE RESTRICT,
 request_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('entretien','reparation','pneumatiques','controle','autre')),
 performed_on date NOT NULL CHECK(performed_on BETWEEN DATE '2000-01-01' AND DATE '2100-12-31'),
 odometer_km int CHECK(odometer_km BETWEEN 0 AND 3000000),
 cost_cents int CHECK(cost_cents BETWEEN 0 AND 10000000),
 note text CHECK(note IS NULL OR length(note)<=300),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(driver_id,vehicle_id,request_id)
);
CREATE INDEX ON app.vehicle_maintenance_events(vehicle_id,performed_on DESC,created_at DESC,id DESC);
CREATE TABLE app.vehicle_maintenance_cancellations (
 event_id uuid PRIMARY KEY REFERENCES app.vehicle_maintenance_events(id) ON DELETE RESTRICT,
 driver_id uuid NOT NULL REFERENCES app.drivers(id) ON DELETE RESTRICT,
 note text NOT NULL CHECK(length(btrim(note)) BETWEEN 1 AND 300),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE app.vehicle_maintenance_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.vehicle_maintenance_cancellations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.vehicle_maintenance_events,app.vehicle_maintenance_cancellations FROM PUBLIC,app_user;

CREATE FUNCTION app.add_vehicle_maintenance(p_vehicle uuid,p_request uuid,p_kind text,p_date date,p_km int,p_cents int,p_note text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id(); e app.vehicle_maintenance_events;
BEGIN
 p_note:=NULLIF(btrim(p_note),'');
 IF p_request IS NULL OR p_kind IS NULL OR p_kind NOT IN ('entretien','reparation','pneumatiques','controle','autre') OR p_date IS NULL OR p_date NOT BETWEEN DATE '2000-01-01' AND LEAST(DATE '2100-12-31',(now() AT TIME ZONE 'Europe/Paris')::date)
 OR (p_km IS NOT NULL AND p_km NOT BETWEEN 0 AND 3000000) OR (p_cents IS NOT NULL AND p_cents NOT BETWEEN 0 AND 10000000) OR (p_note IS NOT NULL AND length(p_note)>300)
 THEN RAISE EXCEPTION 'Intervention invalide' USING ERRCODE='22023'; END IF;
 PERFORM 1 FROM app.vehicles WHERE id=p_vehicle AND driver_id=me FOR UPDATE;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT * INTO e FROM app.vehicle_maintenance_events WHERE vehicle_id=p_vehicle AND driver_id=me AND request_id=p_request;
 IF FOUND THEN
  IF e.kind=p_kind AND e.performed_on=p_date AND e.odometer_km IS NOT DISTINCT FROM p_km AND e.cost_cents IS NOT DISTINCT FROM p_cents AND e.note IS NOT DISTINCT FROM p_note THEN RETURN 'existing'; END IF;
  RETURN 'conflict';
 END IF;
 INSERT INTO app.vehicle_maintenance_events(vehicle_id,driver_id,request_id,kind,performed_on,odometer_km,cost_cents,note) VALUES(p_vehicle,me,p_request,p_kind,p_date,p_km,p_cents,p_note);
 RETURN 'created';
END $$;

CREATE FUNCTION app.cancel_vehicle_maintenance(p_vehicle uuid,p_event uuid,p_note text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id();
BEGIN
 p_note:=NULLIF(btrim(p_note),'');IF p_note IS NULL OR length(p_note)>300 THEN RETURN 'invalid'; END IF;
 PERFORM 1 FROM app.vehicles WHERE id=p_vehicle AND driver_id=me FOR UPDATE;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 IF NOT EXISTS(SELECT 1 FROM app.vehicle_maintenance_events WHERE id=p_event AND vehicle_id=p_vehicle AND driver_id=me) THEN RETURN 'unavailable'; END IF;
 INSERT INTO app.vehicle_maintenance_cancellations(event_id,driver_id,note) VALUES(p_event,me,p_note) ON CONFLICT(event_id) DO NOTHING;
 IF FOUND THEN RETURN 'cancelled'; ELSE RETURN 'existing'; END IF;
END $$;

-- Les dépenses et notes restent uniquement visibles par le chauffeur titulaire, même pas par l'admin.
CREATE FUNCTION app.vehicle_maintenance_log(p_vehicle uuid,p_page int) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id();
BEGIN
 IF p_page IS NULL OR p_page NOT BETWEEN 1 AND 9999 THEN RAISE EXCEPTION 'Page invalide' USING ERRCODE='22023'; END IF;
 IF NOT EXISTS(SELECT 1 FROM app.vehicles WHERE id=p_vehicle AND driver_id=me) THEN RETURN NULL; END IF;
 RETURN (WITH rows AS MATERIALIZED (
  SELECT e.*,c.note AS cancel_note FROM app.vehicle_maintenance_events e LEFT JOIN app.vehicle_maintenance_cancellations c ON c.event_id=e.id
  WHERE e.vehicle_id=p_vehicle AND e.driver_id=me
 ), active AS MATERIALIZED (SELECT * FROM rows WHERE cancel_note IS NULL), last_km AS (
  SELECT odometer_km,performed_on FROM active WHERE odometer_km IS NOT NULL ORDER BY performed_on DESC,created_at DESC,id DESC LIMIT 1
 ), page_rows AS (
  SELECT * FROM rows ORDER BY performed_on DESC,created_at DESC,id DESC LIMIT 20 OFFSET (p_page-1)*20
 ) SELECT jsonb_build_object('count',(SELECT count(*) FROM active),'cost_count',(SELECT count(cost_cents) FROM active),
   'total_cents',(SELECT COALESCE(sum(cost_cents),0) FROM active),'last_km',(SELECT odometer_km FROM last_km),'last_km_date',(SELECT to_char(performed_on,'YYYY-MM-DD') FROM last_km),
   'matched',(SELECT count(*) FROM rows),'items',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',id,'kind',kind,'date',to_char(performed_on,'YYYY-MM-DD'),'km',odometer_km,'cents',cost_cents,'note',note,'cancel_note',cancel_note) ORDER BY performed_on DESC,created_at DESC,id DESC) FROM page_rows),'[]'::jsonb)));
END $$;
REVOKE ALL ON FUNCTION app.add_vehicle_maintenance(uuid,uuid,text,date,int,int,text),app.cancel_vehicle_maintenance(uuid,uuid,text),app.vehicle_maintenance_log(uuid,int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.add_vehicle_maintenance(uuid,uuid,text,date,int,int,text),app.cancel_vehicle_maintenance(uuid,uuid,text),app.vehicle_maintenance_log(uuid,int) TO app_user;
COMMIT;
