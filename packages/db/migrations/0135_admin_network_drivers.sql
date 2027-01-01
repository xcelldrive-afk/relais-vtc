-- Rattachement privé à un compte chauffeur existant : aucun droit ni statut n'est changé.
BEGIN;
ALTER TABLE app.admin_network_contacts ADD COLUMN linked_driver_id uuid UNIQUE REFERENCES app.drivers(id) ON DELETE SET NULL,
 ADD CONSTRAINT admin_network_driver_kind CHECK(linked_driver_id IS NULL OR kind='driver');

CREATE FUNCTION app.admin_set_network_driver(p_id uuid,p_revision uuid,p_driver uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE r app.admin_network_contacts; account_email text; i app.driver_invites;
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM app.admin_network_contacts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR r.kind<>'driver' OR r.state<>'draft' THEN RAISE EXCEPTION 'Fiche invalide' USING ERRCODE='22023'; END IF;
 IF r.linked_driver_id IS NOT DISTINCT FROM p_driver THEN RETURN; END IF;
 IF r.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Fiche modifiée' USING ERRCODE='40001'; END IF;
 IF p_driver IS NOT NULL THEN
  IF r.linked_driver_id IS NOT NULL THEN RAISE EXCEPTION 'Dissocier d’abord le compte actuel' USING ERRCODE='22023'; END IF;
  SELECT lower(btrim(p.email)) INTO account_email FROM app.drivers d JOIN app.profiles p ON p.id=d.id
   WHERE d.id=p_driver AND d.status='verified' FOR SHARE OF d,p;
  IF NOT FOUND OR (r.email IS NOT NULL AND r.email IS DISTINCT FROM account_email) THEN
   RAISE EXCEPTION 'Chauffeur non vérifié ou adresse différente' USING ERRCODE='22023'; END IF;
  -- Bloquer la réclamation pendant le rattachement et conserver l'historique déjà utilisé.
  FOR i IN SELECT * FROM app.driver_invites WHERE network_contact_id=p_id FOR UPDATE LOOP
   IF EXISTS(SELECT 1 FROM app.driver_invite_claims c WHERE c.invite_id=i.id AND c.email IS DISTINCT FROM account_email) THEN
    RAISE EXCEPTION 'Lien réclamé par une autre adresse' USING ERRCODE='22023'; END IF;
  END LOOP;
  PERFORM app.revoke_unused_network_invites(p_id);
 END IF;
 UPDATE app.admin_network_contacts SET linked_driver_id=p_driver,revision=gen_random_uuid(),updated_at=now() WHERE id=p_id;
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id) VALUES(app.current_user_id(),CASE WHEN p_driver IS NULL THEN 'network.driver_unlinked' ELSE 'network.driver_linked' END,'admin_network_contacts',p_id);
END $$;

CREATE FUNCTION app.admin_network_driver_summary(p_ids uuid[]) RETURNS TABLE(contact_id uuid,driver_id uuid,company_name text,display_name text,city text,status app.driver_status)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs' USING ERRCODE='42501'; END IF;
 IF p_ids IS NULL OR cardinality(p_ids)>50 THEN RAISE EXCEPTION 'Liste invalide' USING ERRCODE='22023'; END IF;
 RETURN QUERY SELECT n.id,d.id,d.company_name,p.display_name,d.city,d.status
 FROM app.admin_network_contacts n JOIN app.drivers d ON d.id=n.linked_driver_id JOIN app.profiles p ON p.id=d.id WHERE n.id=ANY(p_ids);
END $$;

CREATE OR REPLACE FUNCTION app.admin_prepare_network_driver_invite(p_id uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE r app.admin_network_contacts; i app.driver_invites;
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM app.admin_network_contacts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR r.kind<>'driver' OR r.state<>'draft' OR r.email IS NULL OR r.linked_driver_id IS NOT NULL THEN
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
REVOKE ALL ON FUNCTION app.admin_set_network_driver(uuid,uuid,uuid),app.admin_network_driver_summary(uuid[]) FROM PUBLIC,app_user;
GRANT EXECUTE ON FUNCTION app.admin_set_network_driver(uuid,uuid,uuid),app.admin_network_driver_summary(uuid[]) TO app_user;
COMMIT;
