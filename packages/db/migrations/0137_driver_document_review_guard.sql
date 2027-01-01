-- Contrôle de décision du justificatif chauffeur : version, dossier et acte explicite.
BEGIN;
CREATE FUNCTION app.admin_review_driver_document(p_driver uuid,p_id uuid,p_key text,p_approve boolean,p_note text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE d app.driver_documents; latest uuid; label text;
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE='42501'; END IF;
 p_note:=NULLIF(btrim(p_note),'');
 IF p_approve IS NULL OR (p_note IS NOT NULL AND length(p_note)>300) OR (NOT p_approve AND p_note IS NULL) THEN
  RAISE EXCEPTION 'Décision ou motif invalide' USING ERRCODE='22023';
 END IF;
 -- Même ordre de verrou pour chaque décision. Le FK du dépôt sérialise avec ce verrou chauffeur.
 PERFORM 1 FROM app.drivers WHERE id=p_driver FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Pièce introuvable' USING ERRCODE='P0002'; END IF;
 SELECT * INTO d FROM app.driver_documents WHERE id=p_id AND driver_id=p_driver AND storage_key=p_key FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Pièce introuvable' USING ERRCODE='P0002'; END IF;
 SELECT id INTO latest FROM app.driver_documents WHERE driver_id=p_driver AND kind=d.kind ORDER BY uploaded_at DESC,id DESC LIMIT 1;
 IF d.status<>'submitted' OR latest IS DISTINCT FROM d.id THEN
  RAISE EXCEPTION 'Version obsolète ou déjà contrôlée' USING ERRCODE='40001';
 END IF;
 UPDATE app.driver_documents SET status=CASE WHEN p_approve THEN 'approved'::app.driver_doc_status ELSE 'rejected' END,
  review_note=p_note,reviewed_at=now(),reviewed_by=app.current_user_id() WHERE id=d.id;
 label:=CASE d.kind WHEN 'carte_vtc' THEN 'Carte professionnelle VTC' WHEN 'permis' THEN 'Permis de conduire'
 WHEN 'registre_vtc' THEN 'Inscription au registre VTC' WHEN 'assurance_rc' THEN 'Assurance RC professionnelle'
 WHEN 'kbis' THEN 'Kbis ou avis de situation' WHEN 'carte_grise' THEN 'Carte grise' ELSE 'Contrôle technique' END;
 INSERT INTO app.notifications(recipient_id,kind,title,body,link) VALUES(d.driver_id,'account_update',
  CASE WHEN p_approve THEN 'Document validé' ELSE 'Document refusé' END,label||COALESCE(' · '||p_note,''),'/espace/pieces');
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id) VALUES(app.current_user_id(),
  CASE WHEN p_approve THEN 'document.approved' ELSE 'document.rejected' END,'driver_documents',d.id);
END $$;
REVOKE ALL ON FUNCTION app.admin_review_driver_document(uuid,uuid,text,boolean,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_review_driver_document(uuid,uuid,text,boolean,text) TO app_user;
-- Compatibilité de l'ancien pilote, sans possibilité de relecture d'une version obsolète.
CREATE OR REPLACE FUNCTION app.admin_review_document(p_id uuid,p_approve boolean,p_note text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE d app.driver_documents;
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE='42501'; END IF;
 SELECT * INTO d FROM app.driver_documents WHERE id=p_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Pièce introuvable' USING ERRCODE='P0002'; END IF;
 PERFORM app.admin_review_driver_document(d.driver_id,d.id,d.storage_key,p_approve,p_note);
END $$;
REVOKE ALL ON FUNCTION app.admin_review_document(uuid,boolean,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_review_document(uuid,boolean,text) TO app_user;
COMMIT;
