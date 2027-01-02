-- Première échéance CT des véhicules récents, uniquement sur preuve de carte grise vérifiée.
BEGIN;
ALTER TABLE app.vehicle_documents ADD COLUMN first_registered_on date,
 ADD COLUMN registration_verified_at timestamptz, ADD COLUMN registration_verified_by uuid REFERENCES app.profiles(id),
 ADD CONSTRAINT vehicle_registration_proof CHECK (
 (first_registered_on IS NULL AND registration_verified_at IS NULL AND registration_verified_by IS NULL) OR
 (kind='carte_grise' AND status='approved' AND first_registered_on IS NOT NULL AND first_registered_on BETWEEN DATE '1900-01-01' AND DATE '2100-12-31' AND registration_verified_at IS NOT NULL AND registration_verified_by IS NOT NULL)
 );
CREATE FUNCTION app.confirm_vehicle_registration_date(p_admin uuid,p_driver uuid,p_vehicle uuid,p_doc uuid,p_date date,p_make text,p_model text,p_plate text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE v app.vehicles; d app.vehicle_documents; today date:=(now() AT TIME ZONE 'Europe/Paris')::date;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM app.profiles WHERE id=p_admin AND role='admin') THEN RETURN 'unavailable'; END IF;
 IF p_date IS NULL OR p_date<DATE '1900-01-01' OR p_date>today OR p_date>DATE '2100-12-31' OR p_plate IS NULL OR length(btrim(p_plate))<4 THEN RETURN 'invalid'; END IF;
 SELECT * INTO v FROM app.vehicles WHERE id=p_vehicle AND driver_id=p_driver FOR UPDATE;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT * INTO d FROM app.vehicle_documents WHERE id=p_doc AND vehicle_id=p_vehicle AND driver_id=p_driver FOR UPDATE;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 IF d.kind<>'carte_grise' OR d.status<>'approved' OR app.current_vehicle_document(v.id,'carte_grise') IS DISTINCT FROM d.id
 OR v.make IS DISTINCT FROM p_make OR v.model IS DISTINCT FROM p_model OR v.plate IS DISTINCT FROM p_plate
 OR d.review_make IS DISTINCT FROM v.make OR d.review_model IS DISTINCT FROM v.model OR d.review_plate IS DISTINCT FROM v.plate THEN RETURN 'stale'; END IF;
 IF d.first_registered_on IS NOT DISTINCT FROM p_date THEN RETURN 'same'; END IF;
 UPDATE app.vehicle_documents SET first_registered_on=p_date,registration_verified_at=now(),registration_verified_by=p_admin WHERE id=d.id;
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id) VALUES(p_admin,'vehicle_document.first_registration_confirmed','vehicle_documents',d.id);
 RETURN 'saved';
END $$;
REVOKE ALL ON FUNCTION app.confirm_vehicle_registration_date(uuid,uuid,uuid,uuid,date,text,text,text) FROM PUBLIC,app_user;

-- Le stockage d'une date vérifiée n'active ni véhicule, ni dossier chauffeur. L'ancien rapport reste compatible.
CREATE FUNCTION app.vehicle_document_compliance_v2(p_driver uuid) RETURNS TABLE(vehicle_id uuid,make text,model text,plate text,is_active boolean,states jsonb,first_inspection_due text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT b.vehicle_id,b.make,b.model,b.plate,b.is_active,
 CASE WHEN b.states->>'controle_technique'='missing' AND e.due_date>(now() AT TIME ZONE 'Europe/Paris')::date
 THEN jsonb_set(b.states,'{controle_technique}','"not_yet_due"'::jsonb) ELSE b.states END,
 CASE WHEN b.states->>'controle_technique'='missing' THEN to_char(e.due_date,'YYYY-MM-DD') ELSE NULL END
 FROM app.vehicle_document_compliance(p_driver) b
 LEFT JOIN LATERAL (
  SELECT (d.first_registered_on+interval '1 year')::date AS due_date
  FROM app.vehicle_documents d
  WHERE d.id=app.current_vehicle_document(b.vehicle_id,'carte_grise') AND d.kind='carte_grise' AND d.status='approved'
   AND d.vehicle_id=b.vehicle_id AND d.driver_id=p_driver AND b.states->>'carte_grise'='approved'
   AND d.review_make IS NOT DISTINCT FROM b.make AND d.review_model IS NOT DISTINCT FROM b.model AND d.review_plate IS NOT DISTINCT FROM b.plate
   AND d.first_registered_on IS NOT NULL AND d.registration_verified_at IS NOT NULL AND d.registration_verified_by IS NOT NULL
 ) e ON true
 WHERE p_driver=app.current_user_id() OR app.is_admin()
 ORDER BY b.is_active DESC,b.vehicle_id
$$;
REVOKE ALL ON FUNCTION app.vehicle_document_compliance_v2(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.vehicle_document_compliance_v2(uuid) TO app_user;
COMMIT;
