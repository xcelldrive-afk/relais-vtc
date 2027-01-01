-- Le répertoire est distinct de l'exploitation. Rattacher/créer sans mission, compte, ni notification.
BEGIN;
ALTER TABLE app.admin_network_contacts ADD COLUMN assistance_company_id uuid UNIQUE REFERENCES app.assistance_companies(id),
 ADD CONSTRAINT admin_network_assistance_kind CHECK(assistance_company_id IS NULL OR kind='assistance');

CREATE FUNCTION app.admin_activate_network_assistance(p_id uuid,p_revision uuid,p_days int,p_margin int,p_fees text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE r app.admin_network_contacts; c app.assistance_companies; new_id uuid; fees text:=NULLIF(btrim(p_fees),'');
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs' USING ERRCODE='42501'; END IF;
 IF p_days IS NULL OR p_days NOT BETWEEN 0 AND 180 OR p_margin IS NULL OR p_margin NOT BETWEEN 500 AND 2000 OR char_length(fees)>300 THEN
  RAISE EXCEPTION 'Conditions invalides' USING ERRCODE='22023'; END IF;
 SELECT * INTO r FROM app.admin_network_contacts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR r.kind<>'assistance' OR r.state<>'draft' OR char_length(r.name)>80 OR char_length(r.email)>200 THEN
  RAISE EXCEPTION 'Fiche assistance invalide' USING ERRCODE='22023'; END IF;
 IF r.assistance_company_id IS NOT NULL THEN
  SELECT * INTO c FROM app.assistance_companies WHERE id=r.assistance_company_id;
  -- Un rejeu confirme uniquement les conditions effectivement enregistrées, ne les écrase jamais.
  IF c.name=r.name AND c.payment_days=p_days AND c.margin_bp=p_margin AND c.accepted_fees IS NOT DISTINCT FROM fees
    AND c.contact_email IS NOT DISTINCT FROM r.email AND c.active THEN RETURN c.id; END IF;
  RAISE EXCEPTION 'Une société est déjà rattachée' USING ERRCODE='22023';
 END IF;
 IF r.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Fiche modifiée' USING ERRCODE='40001'; END IF;
 -- Sérialise le contrôle normalisé avec les autres insertions (dont l'ancien écran admin).
 LOCK TABLE app.assistance_companies IN SHARE ROW EXCLUSIVE MODE;
 IF EXISTS(SELECT 1 FROM app.assistance_companies e WHERE lower(regexp_replace(btrim(e.name),'[[:space:]]+',' ','g'))=lower(r.name)) THEN
  RAISE EXCEPTION 'Société déjà connue : sélectionner la fiche existante' USING ERRCODE='23505'; END IF;
 INSERT INTO app.assistance_companies(name,payment_days,margin_bp,accepted_fees,contact_email,active)
 VALUES(r.name,p_days,p_margin,fees,r.email,true) RETURNING id INTO new_id;
 UPDATE app.admin_network_contacts SET assistance_company_id=new_id,revision=gen_random_uuid(),updated_at=now() WHERE id=p_id;
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id) VALUES(app.current_user_id(),'network.assistance_created','admin_network_contacts',p_id);
 RETURN new_id;
END $$;

CREATE FUNCTION app.admin_link_network_assistance(p_id uuid,p_revision uuid,p_company uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE r app.admin_network_contacts;
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM app.admin_network_contacts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR r.kind<>'assistance' OR r.state<>'draft' OR p_company IS NULL THEN
  RAISE EXCEPTION 'Fiche assistance invalide' USING ERRCODE='22023'; END IF;
 IF r.assistance_company_id=p_company THEN RETURN p_company; END IF;
 IF r.assistance_company_id IS NOT NULL THEN RAISE EXCEPTION 'Société déjà rattachée' USING ERRCODE='22023'; END IF;
 IF r.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Fiche modifiée' USING ERRCODE='40001'; END IF;
 PERFORM 1 FROM app.assistance_companies WHERE id=p_company FOR KEY SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Société introuvable' USING ERRCODE='P0002'; END IF;
 UPDATE app.admin_network_contacts SET assistance_company_id=p_company,revision=gen_random_uuid(),updated_at=now() WHERE id=p_id;
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id) VALUES(app.current_user_id(),'network.assistance_linked','admin_network_contacts',p_id);
 RETURN p_company;
END $$;
REVOKE ALL ON FUNCTION app.admin_activate_network_assistance(uuid,uuid,int,int,text),
 app.admin_link_network_assistance(uuid,uuid,uuid) FROM PUBLIC,app_user;
GRANT EXECUTE ON FUNCTION app.admin_activate_network_assistance(uuid,uuid,int,int,text),
 app.admin_link_network_assistance(uuid,uuid,uuid) TO app_user;
COMMIT;
