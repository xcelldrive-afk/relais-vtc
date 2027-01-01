-- Rattachement des fiches entreprises à une organisation déjà ouverte, sans changement des accès.
BEGIN;
ALTER TABLE app.admin_network_contacts ADD COLUMN linked_business_org_id uuid UNIQUE REFERENCES app.business_orgs(id) ON DELETE SET NULL,
 ADD CONSTRAINT admin_network_business_kind CHECK(linked_business_org_id IS NULL OR kind='business');
-- "Lié" représente uniquement un dossier métier, jamais une connexion API ou un accord commercial.
ALTER TABLE app.admin_network_contacts ADD COLUMN network_link_state text GENERATED ALWAYS AS (
 CASE WHEN kind NOT IN ('driver','business','assistance','referrer') THEN 'not_applicable'
 WHEN linked_driver_id IS NOT NULL OR linked_business_org_id IS NOT NULL OR assistance_company_id IS NOT NULL OR referrer_partner_id IS NOT NULL THEN 'linked'
 ELSE 'unlinked' END) STORED;
CREATE INDEX admin_network_link_filter ON app.admin_network_contacts(state,network_link_state,created_at DESC,id);
CREATE FUNCTION app.admin_set_network_business(p_id uuid,p_revision uuid,p_org uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE r app.admin_network_contacts;
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM app.admin_network_contacts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR r.kind<>'business' OR r.state<>'draft' THEN RAISE EXCEPTION 'Fiche invalide' USING ERRCODE='22023'; END IF;
 IF r.linked_business_org_id IS NOT DISTINCT FROM p_org THEN RETURN; END IF;
 IF r.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Fiche modifiée' USING ERRCODE='40001'; END IF;
 IF p_org IS NOT NULL THEN
  IF r.linked_business_org_id IS NOT NULL THEN RAISE EXCEPTION 'Dissocier d’abord l’entreprise actuelle' USING ERRCODE='22023'; END IF;
  PERFORM 1 FROM app.business_orgs WHERE id=p_org FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Entreprise inexistante' USING ERRCODE='P0002'; END IF;
 END IF;
 UPDATE app.admin_network_contacts SET linked_business_org_id=p_org,revision=gen_random_uuid(),updated_at=now() WHERE id=p_id;
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id) VALUES(app.current_user_id(),CASE WHEN p_org IS NULL THEN 'network.business_unlinked' ELSE 'network.business_linked' END,'admin_network_contacts',p_id);
END $$;
CREATE FUNCTION app.admin_network_business_choices() RETURNS TABLE(org_id uuid,org_name text,siret text,members integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT o.id,o.name,o.siret,(SELECT count(*)::int FROM app.business_members m WHERE m.org_id=o.id)
 FROM app.business_orgs o WHERE NOT EXISTS(SELECT 1 FROM app.admin_network_contacts n WHERE n.linked_business_org_id=o.id)
 ORDER BY o.name,o.id LIMIT 500;
END $$;
CREATE FUNCTION app.admin_network_business_summary(p_ids uuid[]) RETURNS TABLE(contact_id uuid,org_id uuid,org_name text,siret text,members integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs' USING ERRCODE='42501'; END IF;
 IF p_ids IS NULL OR cardinality(p_ids)>50 THEN RAISE EXCEPTION 'Liste invalide' USING ERRCODE='22023'; END IF;
 RETURN QUERY SELECT n.id,o.id,o.name,o.siret,(SELECT count(*)::int FROM app.business_members m WHERE m.org_id=o.id)
 FROM app.admin_network_contacts n JOIN app.business_orgs o ON o.id=n.linked_business_org_id WHERE n.id=ANY(p_ids);
END $$;
REVOKE ALL ON FUNCTION app.admin_set_network_business(uuid,uuid,uuid),app.admin_network_business_choices(),app.admin_network_business_summary(uuid[]) FROM PUBLIC,app_user;
GRANT EXECUTE ON FUNCTION app.admin_set_network_business(uuid,uuid,uuid),app.admin_network_business_choices(),app.admin_network_business_summary(uuid[]) TO app_user;
COMMIT;
