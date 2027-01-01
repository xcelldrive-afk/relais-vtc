-- Liaison explicite au dossier apporteur du chauffeur, sans ouverture de portail ni copie de contacts privés.
BEGIN;
ALTER TABLE app.admin_network_contacts ADD COLUMN referrer_partner_id uuid UNIQUE REFERENCES app.partners(id) ON DELETE SET NULL,
 ADD CONSTRAINT admin_network_referrer_kind CHECK(referrer_partner_id IS NULL OR kind='referrer');

CREATE FUNCTION app.admin_create_network_referrer(p_id uuid,p_revision uuid,p_owner uuid,p_kind text,p_margin int) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE r app.admin_network_contacts; p app.partners; new_id uuid;
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs' USING ERRCODE='42501'; END IF;
 IF p_owner IS NULL OR p_kind IS NULL OR NOT EXISTS(SELECT 1 FROM unnest(enum_range(NULL::app.partner_kind)) k WHERE k::text=p_kind)
   OR p_margin IS NULL OR p_margin NOT BETWEEN 500 AND 1500 THEN RAISE EXCEPTION 'Conditions invalides' USING ERRCODE='22023'; END IF;
 SELECT * INTO r FROM app.admin_network_contacts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR r.kind<>'referrer' OR r.state<>'draft' THEN RAISE EXCEPTION 'Fiche invalide' USING ERRCODE='22023'; END IF;
 PERFORM 1 FROM app.drivers WHERE id=p_owner AND status='verified' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Chauffeur non vérifié' USING ERRCODE='22023'; END IF;
 IF r.referrer_partner_id IS NOT NULL THEN
  SELECT * INTO p FROM app.partners WHERE id=r.referrer_partner_id;
  IF p.owner_driver_id=p_owner AND p.name=r.name AND p.kind::text=p_kind AND p.commission_bp=p_margin THEN RETURN p.id; END IF;
  RAISE EXCEPTION 'Fiche déjà rattachée' USING ERRCODE='22023';
 END IF;
 IF r.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Fiche modifiée' USING ERRCODE='40001'; END IF;
 LOCK TABLE app.partners IN SHARE ROW EXCLUSIVE MODE;
 IF EXISTS(SELECT 1 FROM app.partners e WHERE e.owner_driver_id=p_owner AND lower(regexp_replace(btrim(e.name),'[[:space:]]+',' ','g'))=lower(r.name)) THEN
  RAISE EXCEPTION 'Partenaire déjà connu : choisir le dossier existant' USING ERRCODE='23505'; END IF;
 INSERT INTO app.partners(owner_driver_id,name,kind,commission_bp,active)
 VALUES(p_owner,r.name,p_kind::app.partner_kind,p_margin,false) RETURNING id INTO new_id;
 UPDATE app.admin_network_contacts SET referrer_partner_id=new_id,revision=gen_random_uuid(),updated_at=now() WHERE id=p_id;
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id) VALUES(app.current_user_id(),'network.referrer_created','admin_network_contacts',p_id);
 RETURN new_id;
END $$;

CREATE FUNCTION app.admin_link_network_referrer(p_id uuid,p_revision uuid,p_owner uuid,p_partner uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE r app.admin_network_contacts;
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM app.admin_network_contacts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR r.kind<>'referrer' OR r.state<>'draft' OR p_owner IS NULL OR p_partner IS NULL THEN RAISE EXCEPTION 'Fiche invalide' USING ERRCODE='22023'; END IF;
 PERFORM 1 FROM app.drivers WHERE id=p_owner AND status='verified' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Chauffeur non vérifié' USING ERRCODE='22023'; END IF;
 PERFORM 1 FROM app.partners WHERE id=p_partner AND owner_driver_id=p_owner FOR KEY SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Apporteur introuvable pour ce chauffeur' USING ERRCODE='P0002'; END IF;
 IF r.referrer_partner_id=p_partner THEN RETURN p_partner; END IF;
 IF r.referrer_partner_id IS NOT NULL THEN RAISE EXCEPTION 'Fiche déjà rattachée' USING ERRCODE='22023'; END IF;
 IF r.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Fiche modifiée' USING ERRCODE='40001'; END IF;
 UPDATE app.admin_network_contacts SET referrer_partner_id=p_partner,revision=gen_random_uuid(),updated_at=now() WHERE id=p_id;
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id) VALUES(app.current_user_id(),'network.referrer_linked','admin_network_contacts',p_id);
 RETURN p_partner;
END $$;

CREATE FUNCTION app.admin_network_referrer_choices() RETURNS TABLE(partner_id uuid,partner_name text,driver_id uuid,driver_name text,active boolean,commission_bp integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT p.id,p.name,d.id,d.company_name,p.active,p.commission_bp FROM app.partners p
 JOIN app.drivers d ON d.id=p.owner_driver_id AND d.status='verified'
 WHERE NOT EXISTS(SELECT 1 FROM app.admin_network_contacts n WHERE n.referrer_partner_id=p.id)
 ORDER BY d.company_name,p.name,p.id LIMIT 500;
END $$;

CREATE FUNCTION app.admin_network_referrer_summary(p_ids uuid[]) RETURNS TABLE(contact_id uuid,partner_id uuid,partner_name text,driver_name text,active boolean,commission_bp integer,driver_verified boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs' USING ERRCODE='42501'; END IF;
 IF p_ids IS NULL OR cardinality(p_ids)>50 THEN RAISE EXCEPTION 'Liste invalide' USING ERRCODE='22023'; END IF;
 RETURN QUERY SELECT n.id,p.id,p.name,d.company_name,p.active,p.commission_bp,d.status='verified' FROM app.admin_network_contacts n
 JOIN app.partners p ON p.id=n.referrer_partner_id JOIN app.drivers d ON d.id=p.owner_driver_id WHERE n.id=ANY(p_ids);
END $$;
REVOKE ALL ON FUNCTION app.admin_create_network_referrer(uuid,uuid,uuid,text,int),app.admin_link_network_referrer(uuid,uuid,uuid,uuid),
 app.admin_network_referrer_choices(),app.admin_network_referrer_summary(uuid[]) FROM PUBLIC,app_user;
GRANT EXECUTE ON FUNCTION app.admin_create_network_referrer(uuid,uuid,uuid,text,int),app.admin_link_network_referrer(uuid,uuid,uuid,uuid),
 app.admin_network_referrer_choices(),app.admin_network_referrer_summary(uuid[]) TO app_user;
COMMIT;
