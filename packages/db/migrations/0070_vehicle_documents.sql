-- Pièces par véhicule séparées des pièces chauffeur utilisées pour le dispatch.
-- Réservation privée de l'objet avant envoi ; seule la confirmation serveur rend le document accessible.
BEGIN;
CREATE TABLE app.vehicle_documents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 vehicle_id uuid NOT NULL REFERENCES app.vehicles(id) ON DELETE RESTRICT,
 driver_id uuid NOT NULL REFERENCES app.drivers(id) ON DELETE RESTRICT,
 kind text NOT NULL CHECK(kind IN ('carte_grise','assurance_vehicule','controle_technique')),
 sha256 text NOT NULL CHECK(sha256 ~ '^[0-9a-f]{64}$'),
 mime text NOT NULL CHECK(mime IN ('application/pdf','image/jpeg','image/png')),
 bytes int NOT NULL CHECK(bytes BETWEEN 1 AND 4000000),
 expires_on date CHECK(expires_on BETWEEN DATE '2000-01-01' AND DATE '2100-12-31'),
 storage_key text NOT NULL UNIQUE,
 status text NOT NULL DEFAULT 'uploading' CHECK(status IN ('uploading','submitted','approved','rejected')),
 created_at timestamptz NOT NULL DEFAULT now(),
 uploaded_at timestamptz,
 CHECK((status='uploading')=(uploaded_at IS NULL)),
 CHECK(storage_key='documents-vehicule/'||driver_id||'/'||vehicle_id||'/'||id||CASE mime WHEN 'application/pdf' THEN '.pdf' WHEN 'image/jpeg' THEN '.jpg' ELSE '.png' END),
 UNIQUE NULLS NOT DISTINCT(vehicle_id,kind,sha256,expires_on)
);
CREATE INDEX ON app.vehicle_documents(driver_id,vehicle_id,created_at DESC);
ALTER TABLE app.vehicle_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.vehicle_documents FROM PUBLIC,app_user;

CREATE FUNCTION app.prepare_vehicle_document(p_vehicle uuid,p_kind text,p_sha text,p_mime text,p_bytes int,p_expires date) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id(); d app.vehicle_documents; new_id uuid:=gen_random_uuid(); ext text;
BEGIN
 IF p_kind IS NULL OR p_kind NOT IN ('carte_grise','assurance_vehicule','controle_technique') OR p_sha IS NULL OR p_sha !~ '^[0-9a-f]{64}$'
  OR p_mime IS NULL OR p_mime NOT IN ('application/pdf','image/jpeg','image/png') OR p_bytes IS NULL OR p_bytes NOT BETWEEN 1 AND 4000000
  OR (p_expires IS NOT NULL AND p_expires NOT BETWEEN DATE '2000-01-01' AND DATE '2100-12-31') THEN RAISE EXCEPTION 'Document invalide' USING ERRCODE='22023'; END IF;
 PERFORM 1 FROM app.vehicles WHERE id=p_vehicle AND driver_id=me FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT * INTO d FROM app.vehicle_documents WHERE vehicle_id=p_vehicle AND driver_id=me AND kind=p_kind AND sha256=p_sha AND expires_on IS NOT DISTINCT FROM p_expires;
 IF FOUND THEN
  IF d.mime<>p_mime OR d.bytes<>p_bytes THEN RETURN NULL; END IF;
 ELSE
  -- Les tentatives interrompues restent privées et réutilisables. Aucun effacement de fichier sur une confirmation incertaine.
  IF (SELECT count(*) FROM app.vehicle_documents WHERE vehicle_id=p_vehicle)>=60 THEN RETURN NULL; END IF;
  ext:=CASE p_mime WHEN 'application/pdf' THEN 'pdf' WHEN 'image/jpeg' THEN 'jpg' ELSE 'png' END;
  INSERT INTO app.vehicle_documents(id,vehicle_id,driver_id,kind,sha256,mime,bytes,expires_on,storage_key)
  VALUES(new_id,p_vehicle,me,p_kind,p_sha,p_mime,p_bytes,p_expires,'documents-vehicule/'||me||'/'||p_vehicle||'/'||new_id||'.'||ext) RETURNING * INTO d;
 END IF;
 RETURN jsonb_build_object('id',d.id,'key',d.storage_key,'state',d.status);
END $$;

-- Exécutée seulement par le propriétaire SQL après succès du stockage, jamais à la main par app_user.
CREATE FUNCTION app.complete_vehicle_document(p_doc uuid,p_driver uuid,p_vehicle uuid,p_sha text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE d app.vehicle_documents;
BEGIN
 PERFORM 1 FROM app.vehicles WHERE id=p_vehicle AND driver_id=p_driver FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 SELECT * INTO d FROM app.vehicle_documents WHERE id=p_doc AND driver_id=p_driver AND vehicle_id=p_vehicle AND sha256=p_sha FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 IF d.status='uploading' THEN UPDATE app.vehicle_documents SET status='submitted',uploaded_at=now() WHERE id=d.id; END IF;
 RETURN true;
END $$;

CREATE FUNCTION app.vehicle_documents_for_driver(p_driver uuid) RETURNS TABLE(id uuid,vehicle_id uuid,make text,model text,plate text,kind text,status text,expires_on text,bytes int,uploaded_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT d.id,d.vehicle_id,v.make,v.model,v.plate,d.kind,d.status,to_char(d.expires_on,'YYYY-MM-DD'),d.bytes,COALESCE(d.uploaded_at,d.created_at)
 FROM app.vehicle_documents d JOIN app.vehicles v ON v.id=d.vehicle_id AND v.driver_id=d.driver_id
 WHERE d.driver_id=p_driver AND (p_driver=app.current_user_id() OR app.is_admin())
 ORDER BY d.vehicle_id,d.kind,COALESCE(d.uploaded_at,d.created_at) DESC,d.id
$$;

-- Ne donne une clé qu'au serveur qui charge le fichier après authentification. Pas de lien signé remis au navigateur.
CREATE FUNCTION app.vehicle_document_download_ref(p_doc uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT jsonb_build_object('key',d.storage_key,'driver_id',d.driver_id,'vehicle_id',d.vehicle_id,'mime',d.mime,'bytes',d.bytes,'sha256',d.sha256)
 FROM app.vehicle_documents d JOIN app.vehicles v ON v.id=d.vehicle_id AND v.driver_id=d.driver_id
 WHERE d.id=p_doc AND d.status<>'uploading' AND (d.driver_id=app.current_user_id() OR app.is_admin())
$$;
REVOKE ALL ON FUNCTION app.complete_vehicle_document(uuid,uuid,uuid,text) FROM PUBLIC,app_user;
REVOKE ALL ON FUNCTION app.prepare_vehicle_document(uuid,text,text,text,int,date),app.vehicle_documents_for_driver(uuid),app.vehicle_document_download_ref(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.prepare_vehicle_document(uuid,text,text,text,int,date),app.vehicle_documents_for_driver(uuid),app.vehicle_document_download_ref(uuid) TO app_user;
COMMIT;
