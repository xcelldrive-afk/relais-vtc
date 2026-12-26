-- Contrôle documentaire privé, indépendant de la disponibilité et du dispatch.
BEGIN;
ALTER TABLE app.vehicle_documents ADD COLUMN review_note text CHECK(review_note IS NULL OR length(review_note)<=300),
 ADD COLUMN reviewed_at timestamptz, ADD COLUMN reviewed_by uuid REFERENCES app.profiles(id),
 ADD COLUMN review_make text, ADD COLUMN review_model text, ADD COLUMN review_plate text,
 ADD CONSTRAINT vehicle_doc_review_integrity CHECK((status IN ('approved','rejected'))=(reviewed_at IS NOT NULL AND reviewed_by IS NOT NULL));

-- Seule la version déposée la plus récente est soumise à une décision; une tentative incomplète ne la remplace pas.
CREATE FUNCTION app.current_vehicle_document(p_vehicle uuid,p_kind text) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT d.id FROM app.vehicle_documents d JOIN app.vehicles v ON v.id=d.vehicle_id AND v.driver_id=d.driver_id
 WHERE d.vehicle_id=p_vehicle AND d.kind=p_kind AND d.status<>'uploading' ORDER BY d.uploaded_at DESC,d.created_at DESC,d.id DESC LIMIT 1
$$;
REVOKE ALL ON FUNCTION app.current_vehicle_document(uuid,text) FROM PUBLIC,app_user;

-- Propriétaire SQL seulement : le serveur vérifie d'abord rôle, confirmation humaine et intégrité du fichier stocké.
-- La serrure du véhicule est aussi prise par prepare/complete (0070).
CREATE FUNCTION app.review_vehicle_document(p_admin uuid,p_driver uuid,p_vehicle uuid,p_doc uuid,p_approve boolean,p_note text,p_make text,p_model text,p_plate text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE v app.vehicles; d app.vehicle_documents; decision text;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM app.profiles WHERE id=p_admin AND role='admin') THEN RETURN 'unavailable'; END IF;
 p_note:=NULLIF(btrim(p_note),'');
 IF p_approve IS NULL OR (p_note IS NOT NULL AND length(p_note)>300) OR (NOT p_approve AND p_note IS NULL) THEN RETURN 'invalid'; END IF;
 SELECT * INTO v FROM app.vehicles WHERE id=p_vehicle AND driver_id=p_driver FOR UPDATE;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT * INTO d FROM app.vehicle_documents WHERE id=p_doc AND vehicle_id=p_vehicle AND driver_id=p_driver FOR UPDATE;
 IF NOT FOUND OR d.status='uploading' THEN RETURN 'unavailable'; END IF;
 IF d.status<>'submitted' OR app.current_vehicle_document(v.id,d.kind) IS DISTINCT FROM d.id OR v.make IS DISTINCT FROM p_make OR v.model IS DISTINCT FROM p_model OR v.plate IS DISTINCT FROM p_plate THEN RETURN 'stale'; END IF;
 IF p_approve AND (v.plate IS NULL OR length(btrim(v.plate))<4) THEN RETURN 'invalid'; END IF;
 decision:=CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END;
 UPDATE app.vehicle_documents SET status=decision,reviewed_at=now(),reviewed_by=p_admin,review_note=p_note,review_make=v.make,review_model=v.model,review_plate=v.plate WHERE id=d.id;
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id) VALUES(p_admin,'vehicle_document.'||decision,'vehicle_documents',d.id);
 RETURN decision;
END $$;
REVOKE ALL ON FUNCTION app.review_vehicle_document(uuid,uuid,uuid,uuid,boolean,text,text,text,text) FROM PUBLIC,app_user;

DROP FUNCTION app.vehicle_documents_for_driver(uuid);
CREATE FUNCTION app.vehicle_documents_for_driver(p_driver uuid) RETURNS TABLE(id uuid,vehicle_id uuid,make text,model text,plate text,kind text,status text,expires_on text,bytes int,uploaded_at timestamptz,is_current boolean,reviewed_at timestamptz,review_note text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT d.id,d.vehicle_id,v.make,v.model,v.plate,d.kind,d.status,to_char(d.expires_on,'YYYY-MM-DD'),d.bytes,COALESCE(d.uploaded_at,d.created_at),COALESCE(d.id=app.current_vehicle_document(v.id,d.kind),false),d.reviewed_at,d.review_note
 FROM app.vehicle_documents d JOIN app.vehicles v ON v.id=d.vehicle_id AND v.driver_id=d.driver_id
 WHERE d.driver_id=p_driver AND (p_driver=app.current_user_id() OR app.is_admin())
 ORDER BY d.vehicle_id,d.kind,COALESCE(d.uploaded_at,d.created_at) DESC,d.id
$$;
REVOKE ALL ON FUNCTION app.vehicle_documents_for_driver(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.vehicle_documents_for_driver(uuid) TO app_user;

-- L'administrateur et le chauffeur voient le même état documentaire par véhicule, y compris les dossiers vides.
-- Ne pas confondre date déclarative du carnet et pièce approuvée ; aucune écriture de statut véhicule.
CREATE FUNCTION app.vehicle_document_compliance(p_driver uuid) RETURNS TABLE(vehicle_id uuid,make text,model text,plate text,is_active boolean,states jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT v.id,v.make,v.model,v.plate,v.is_active,
 (SELECT jsonb_object_agg(k.kind,CASE
   WHEN d.id IS NULL THEN CASE WHEN EXISTS(SELECT 1 FROM app.vehicle_documents u WHERE u.vehicle_id=v.id AND u.driver_id=v.driver_id AND u.kind=k.kind AND u.status='uploading') THEN 'uploading' ELSE 'missing' END
   WHEN d.status<>'approved' THEN d.status
   WHEN d.review_make IS DISTINCT FROM v.make OR d.review_model IS DISTINCT FROM v.model OR d.review_plate IS DISTINCT FROM v.plate THEN 'identity_changed'
   WHEN d.expires_on IS NULL AND k.kind<>'carte_grise' THEN 'date_missing'
   WHEN d.expires_on < (now() AT TIME ZONE 'Europe/Paris')::date THEN 'expired'
   WHEN d.expires_on <= (now() AT TIME ZONE 'Europe/Paris')::date+30 THEN 'expiring'
   ELSE 'approved' END)
   FROM (VALUES ('carte_grise'),('assurance_vehicule'),('controle_technique')) k(kind)
   LEFT JOIN app.vehicle_documents d ON d.id=app.current_vehicle_document(v.id,k.kind))
 FROM app.vehicles v WHERE v.driver_id=p_driver AND (p_driver=app.current_user_id() OR app.is_admin())
 ORDER BY v.is_active DESC,v.created_at,v.id
$$;
REVOKE ALL ON FUNCTION app.vehicle_document_compliance(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.vehicle_document_compliance(uuid) TO app_user;
COMMIT;
