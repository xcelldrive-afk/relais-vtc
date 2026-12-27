-- Relais VTC — migration 0022 : pièces justificatives du chauffeur (vérification par XCELL).
-- Carte professionnelle VTC, permis, inscription au registre VTC, assurance RC, Kbis, carte grise, contrôle technique.
-- Fichiers dans le stockage privé (clé « documents-chauffeur/<chauffeur>/… ») ; lecture par adresse signée de courte durée.
-- Le chauffeur dépose et retire ses pièces non validées ; seul un administrateur les valide ou les refuse (fonction).

BEGIN;

CREATE TYPE app.driver_doc_kind AS ENUM ('carte_vtc', 'permis', 'registre_vtc', 'assurance_rc', 'kbis', 'carte_grise', 'controle_technique');
CREATE TYPE app.driver_doc_status AS ENUM ('submitted', 'approved', 'rejected');

CREATE TABLE app.driver_documents (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id   uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  kind        app.driver_doc_kind NOT NULL,
  storage_key text NOT NULL UNIQUE,
  mime        text NOT NULL CHECK (mime IN ('application/pdf', 'image/jpeg', 'image/png')),
  expires_on  date,
  status      app.driver_doc_status NOT NULL DEFAULT 'submitted',
  review_note text CHECK (review_note IS NULL OR length(review_note) <= 300),
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES app.profiles(id),
  CHECK (storage_key LIKE 'documents-chauffeur/' || driver_id::text || '/%')
);
CREATE INDEX ON app.driver_documents (driver_id, kind, uploaded_at DESC);

ALTER TABLE app.driver_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY read_own_or_admin ON app.driver_documents FOR SELECT TO app_user
  USING (driver_id = app.current_user_id() OR app.is_admin());
CREATE POLICY own_insert ON app.driver_documents FOR INSERT TO app_user
  WITH CHECK (driver_id = app.current_user_id());
CREATE POLICY own_delete ON app.driver_documents FOR DELETE TO app_user
  USING (driver_id = app.current_user_id() AND status <> 'approved');
-- Pas d'UPDATE pour app_user ; à l'insertion, ni statut ni relecture (valeurs par défaut).
GRANT SELECT, DELETE ON app.driver_documents TO app_user;
GRANT INSERT (driver_id, kind, storage_key, mime, expires_on) ON app.driver_documents TO app_user;

CREATE OR REPLACE FUNCTION app.admin_review_document(p_id uuid, p_approve boolean, p_note text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  d app.driver_documents;
  label text;
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  IF NOT p_approve AND (p_note IS NULL OR length(trim(p_note)) = 0) THEN
    RAISE EXCEPTION 'Motif du refus obligatoire' USING ERRCODE = '22023';
  END IF;
  UPDATE app.driver_documents
     SET status = CASE WHEN p_approve THEN 'approved'::app.driver_doc_status ELSE 'rejected' END,
         review_note = NULLIF(trim(p_note), ''), reviewed_at = now(), reviewed_by = app.current_user_id()
   WHERE id = p_id
  RETURNING * INTO d;
  IF NOT FOUND THEN RAISE EXCEPTION 'Document introuvable' USING ERRCODE = 'P0002'; END IF;
  label := CASE d.kind
    WHEN 'carte_vtc' THEN 'Carte professionnelle VTC' WHEN 'permis' THEN 'Permis de conduire'
    WHEN 'registre_vtc' THEN 'Inscription au registre VTC' WHEN 'assurance_rc' THEN 'Assurance RC professionnelle'
    WHEN 'kbis' THEN 'Kbis ou avis de situation' WHEN 'carte_grise' THEN 'Carte grise' ELSE 'Contrôle technique' END;
  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  VALUES (d.driver_id, 'account_update', CASE WHEN p_approve THEN 'Document validé' ELSE 'Document refusé' END,
          label || COALESCE(' · ' || d.review_note, ''), '/espace/pieces');
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id)
  VALUES (app.current_user_id(), CASE WHEN p_approve THEN 'document.approved' ELSE 'document.rejected' END, 'driver_documents', d.id);
END $$;

REVOKE ALL ON FUNCTION app.admin_review_document(uuid, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_review_document(uuid, boolean, text) TO app_user;

COMMIT;
