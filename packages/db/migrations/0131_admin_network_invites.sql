-- Préparer un compte chauffeur sans le créer ni le valider. Les liens génériques restent compatibles.
BEGIN;
ALTER TABLE app.admin_network_contacts ADD COLUMN revision uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE app.driver_invites ADD COLUMN network_contact_id uuid REFERENCES app.admin_network_contacts(id),
 ADD COLUMN target_email text,
 ADD CONSTRAINT driver_invite_nominal_pair CHECK ((network_contact_id IS NULL AND target_email IS NULL) OR
 (network_contact_id IS NOT NULL AND target_email IS NOT NULL AND max_uses=1 AND
 target_email=lower(btrim(target_email)) AND char_length(target_email)<=254 AND target_email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'));
CREATE UNIQUE INDEX driver_invite_contact_current ON app.driver_invites(network_contact_id) WHERE network_contact_id IS NOT NULL AND revoked_at IS NULL;
CREATE UNIQUE INDEX driver_invite_email_current ON app.driver_invites(target_email) WHERE target_email IS NOT NULL AND revoked_at IS NULL;

-- Ne coupe que les liens non utilisés, et conserve l'historique des accès déjà réclamés.
CREATE FUNCTION app.revoke_unused_network_invites(p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE i app.driver_invites;
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs' USING ERRCODE='42501'; END IF;
 FOR i IN SELECT * FROM app.driver_invites WHERE network_contact_id=p_id AND revoked_at IS NULL FOR UPDATE LOOP
  IF NOT EXISTS(SELECT 1 FROM app.driver_invite_claims c WHERE c.invite_id=i.id) THEN
   UPDATE app.driver_invites SET revoked_at=now() WHERE id=i.id;
   INSERT INTO app.audit_logs(actor_id,action,entity,entity_id) VALUES(app.current_user_id(),'driver_invite.revoked','driver_invites',i.id);
  END IF;
 END LOOP;
END $$;

CREATE FUNCTION app.admin_edit_network_contact(p_id uuid,p_revision uuid,p_name text,p_contact text,p_email text,p_phone text,p_city text,p_notes text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE r app.admin_network_contacts; mail text:=NULLIF(lower(btrim(p_email)),''); i app.driver_invites;
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM app.admin_network_contacts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR r.state<>'draft' THEN RAISE EXCEPTION 'Fiche indisponible' USING ERRCODE='P0002'; END IF;
 IF r.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Fiche modifiée' USING ERRCODE='40001'; END IF;
 IF r.email IS DISTINCT FROM mail THEN
  -- Empêche une modification pendant qu'une adresse est en train de réclamer son lien.
  FOR i IN SELECT * FROM app.driver_invites WHERE network_contact_id=p_id FOR UPDATE LOOP
   IF EXISTS(SELECT 1 FROM app.driver_invite_claims c WHERE c.invite_id=i.id) THEN
    RAISE EXCEPTION 'Adresse déjà réclamée, gérer le compte existant' USING ERRCODE='22023';
   END IF;
  END LOOP;
  PERFORM app.revoke_unused_network_invites(p_id);
 END IF;
 UPDATE app.admin_network_contacts SET name=regexp_replace(btrim(p_name),'[[:space:]]+',' ','g'),
  contact_name=NULLIF(btrim(p_contact),''),email=mail,phone=NULLIF(btrim(p_phone),''),
  city=regexp_replace(btrim(p_city),'[[:space:]]+',' ','g'),notes=NULLIF(btrim(p_notes),''),
  revision=gen_random_uuid(),updated_at=now() WHERE id=p_id;
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id) VALUES(app.current_user_id(),'network.edited','admin_network_contacts',p_id);
END $$;

CREATE OR REPLACE FUNCTION app.admin_archive_network_contact(p_id uuid,p_archive boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE desired text;
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs' USING ERRCODE='42501'; END IF;
 IF p_archive IS NULL THEN RAISE EXCEPTION 'Statut invalide' USING ERRCODE='22023'; END IF;
 desired:=CASE WHEN p_archive THEN 'archived' ELSE 'draft' END;
 UPDATE app.admin_network_contacts SET state=desired,revision=gen_random_uuid(),updated_at=now() WHERE id=p_id AND state<>desired;
 IF FOUND THEN
  IF p_archive THEN PERFORM app.revoke_unused_network_invites(p_id); END IF;
  INSERT INTO app.audit_logs(actor_id,action,entity,entity_id) VALUES(app.current_user_id(),CASE WHEN p_archive THEN 'network.archived' ELSE 'network.restored' END,'admin_network_contacts',p_id);
 ELSIF NOT EXISTS(SELECT 1 FROM app.admin_network_contacts WHERE id=p_id) THEN RAISE EXCEPTION 'Fiche introuvable' USING ERRCODE='P0002';
 END IF;
END $$;

CREATE FUNCTION app.admin_prepare_network_driver_invite(p_id uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE r app.admin_network_contacts; i app.driver_invites;
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM app.admin_network_contacts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR r.kind<>'driver' OR r.state<>'draft' OR r.email IS NULL THEN
  RAISE EXCEPTION 'Fiche chauffeur avec email nécessaire' USING ERRCODE='22023';
 END IF;
 -- Une adresse déjà connue n'a pas besoin d'une nouvelle invitation nominative.
 IF EXISTS(SELECT 1 FROM app.profiles p WHERE lower(p.email)=r.email)
  OR EXISTS(SELECT 1 FROM app.driver_invite_claims c WHERE c.email=r.email) THEN
  RAISE EXCEPTION 'Compte ou invitation déjà utilisé' USING ERRCODE='22023';
 END IF;
 SELECT * INTO i FROM app.driver_invites WHERE network_contact_id=p_id AND revoked_at IS NULL FOR UPDATE;
 IF FOUND AND i.expires_at>now() AND i.target_email=r.email THEN RETURN i.token; END IF;
 PERFORM app.revoke_unused_network_invites(p_id);
 INSERT INTO app.driver_invites(label,max_uses,expires_at,created_by,network_contact_id,target_email)
 VALUES(left('Nominative : '||r.name,60),1,now()+interval '14 days',app.current_user_id(),r.id,r.email) RETURNING * INTO i;
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id) VALUES(app.current_user_id(),'driver_invite.created','driver_invites',i.id);
 RETURN i.token;
END $$;

-- La vérification de l'adresse cible précède toute reprise. Authentification de l'e-mail obligatoire ensuite.
CREATE OR REPLACE FUNCTION app.claim_driver_invite(p_token text,p_email text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE i app.driver_invites; mail text:=lower(btrim(p_email)); existing uuid;
BEGIN
 IF mail IS NULL THEN RETURN false; END IF;
 SELECT * INTO i FROM app.driver_invites WHERE token=p_token FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 IF i.target_email IS NOT NULL AND mail<>i.target_email THEN RETURN false; END IF;
 SELECT c.invite_id INTO existing FROM app.driver_invite_claims c WHERE c.email=mail;
 IF FOUND THEN RETURN i.target_email IS NULL OR existing=i.id; END IF;
 IF i.revoked_at IS NOT NULL OR i.expires_at<=now() OR
  (SELECT count(*) FROM app.driver_invite_claims c WHERE c.invite_id=i.id)>=i.max_uses THEN RETURN false; END IF;
 INSERT INTO app.driver_invite_claims(email,invite_id) VALUES(mail,i.id) ON CONFLICT(email) DO NOTHING;
 IF i.target_email IS NULL THEN RETURN true; END IF;
 RETURN EXISTS(SELECT 1 FROM app.driver_invite_claims c WHERE c.email=mail AND c.invite_id=i.id);
END $$;
REVOKE ALL ON FUNCTION app.revoke_unused_network_invites(uuid),app.admin_edit_network_contact(uuid,uuid,text,text,text,text,text,text),
 app.admin_prepare_network_driver_invite(uuid),app.claim_driver_invite(text,text) FROM PUBLIC,app_user;
GRANT EXECUTE ON FUNCTION app.admin_edit_network_contact(uuid,uuid,text,text,text,text,text,text),app.admin_prepare_network_driver_invite(uuid) TO app_user;
COMMIT;
