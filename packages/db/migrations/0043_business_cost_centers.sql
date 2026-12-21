-- Centres de coûts du pilote : le code est propre à chaque entreprise et conservé après archivage.
BEGIN;
CREATE TABLE app.business_cost_centers (
  org_id uuid NOT NULL REFERENCES app.business_orgs(id) ON DELETE CASCADE,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  code text NOT NULL CHECK (code COLLATE "C" ~ '^[A-Z0-9][A-Z0-9_-]{1,23}$'),
  label text NOT NULL CHECK (char_length(btrim(label)) BETWEEN 2 AND 80),
  archived_at timestamptz,
  PRIMARY KEY (org_id,id),
  UNIQUE (org_id,code)
);
ALTER TABLE app.business_cost_centers ENABLE ROW LEVEL SECURITY;
CREATE POLICY cost_center_member ON app.business_cost_centers FOR SELECT TO app_user USING (
  EXISTS (SELECT 1 FROM app.business_members m
    WHERE m.org_id=business_cost_centers.org_id AND m.user_id=app.current_user_id())
);
GRANT SELECT ON app.business_cost_centers TO app_user;

CREATE FUNCTION app.business_create_cost_center(p_org uuid, p_code text, p_label text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE clean_code text := upper(btrim(p_code) COLLATE "C"); clean_label text := btrim(p_label); new_id uuid;
BEGIN
  -- Même ordre que la révocation : société puis rattachement.
  PERFORM 1 FROM app.business_orgs o WHERE o.id=p_org AND EXISTS (
    SELECT 1 FROM app.business_members m WHERE m.org_id=o.id AND m.user_id=app.current_user_id() AND m.role='manager'
  ) FOR KEY SHARE OF o;
  IF NOT FOUND THEN RAISE EXCEPTION 'Action réservée au référent de cette entreprise' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM app.business_members WHERE org_id=p_org AND user_id=app.current_user_id()
    AND role='manager' FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Action réservée au référent de cette entreprise' USING ERRCODE='42501'; END IF;
  IF clean_code IS NULL OR clean_code COLLATE "C" !~ '^[A-Z0-9][A-Z0-9_-]{1,23}$'
    OR clean_label IS NULL OR char_length(clean_label) NOT BETWEEN 2 AND 80 THEN
    RAISE EXCEPTION 'Code ou libellé invalide' USING ERRCODE='22023';
  END IF;
  INSERT INTO app.business_cost_centers(org_id,code,label)
    VALUES(p_org,clean_code,clean_label) RETURNING id INTO new_id;
  INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
    VALUES(app.current_user_id(),'business.cost_center_created','business_cost_centers',new_id,jsonb_build_object('org_id',p_org));
  RETURN new_id;
END $$;

CREATE FUNCTION app.business_archive_cost_center(p_org uuid, p_center uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  -- Même ordre que la révocation : société puis rattachement.
  PERFORM 1 FROM app.business_orgs o WHERE o.id=p_org AND EXISTS (
    SELECT 1 FROM app.business_members m WHERE m.org_id=o.id AND m.user_id=app.current_user_id() AND m.role='manager'
  ) FOR KEY SHARE OF o;
  IF NOT FOUND THEN RAISE EXCEPTION 'Action réservée au référent de cette entreprise' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM app.business_members WHERE org_id=p_org AND user_id=app.current_user_id()
    AND role='manager' FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Action réservée au référent de cette entreprise' USING ERRCODE='42501'; END IF;
  UPDATE app.business_cost_centers SET archived_at=now() WHERE org_id=p_org AND id=p_center AND archived_at IS NULL;
  IF NOT FOUND THEN
    IF EXISTS (SELECT 1 FROM app.business_cost_centers WHERE org_id=p_org AND id=p_center) THEN RETURN; END IF;
    RAISE EXCEPTION 'Centre introuvable' USING ERRCODE='P0002';
  END IF;
  INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
    VALUES(app.current_user_id(),'business.cost_center_archived','business_cost_centers',p_center,jsonb_build_object('org_id',p_org));
END $$;

REVOKE ALL ON FUNCTION app.business_create_cost_center(uuid,text,text), app.business_archive_cost_center(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.business_create_cost_center(uuid,text,text), app.business_archive_cost_center(uuid,uuid) TO app_user;
COMMIT;
