-- Comptes entreprises : périmètre propre à chaque membre, distinct des profils chauffeur.
BEGIN;
CREATE TABLE IF NOT EXISTS app.business_accounts (
  user_id uuid PRIMARY KEY,
  join_ref uuid NOT NULL UNIQUE DEFAULT gen_random_uuid()
);
CREATE TABLE IF NOT EXISTS app.business_orgs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 100),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS business_org_name_idx ON app.business_orgs(lower(btrim(name)));
CREATE TABLE IF NOT EXISTS app.business_members (
  org_id uuid NOT NULL REFERENCES app.business_orgs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES app.business_accounts(user_id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('manager','booker')),
  PRIMARY KEY(org_id,user_id)
);
CREATE INDEX IF NOT EXISTS business_members_user_idx ON app.business_members(user_id,org_id);
ALTER TABLE app.business_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.business_orgs ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.business_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_account ON app.business_accounts FOR SELECT TO app_user USING (user_id = app.current_user_id());
CREATE POLICY own_membership ON app.business_members FOR SELECT TO app_user USING (user_id = app.current_user_id());
CREATE POLICY member_org ON app.business_orgs FOR SELECT TO app_user USING (
  EXISTS (SELECT 1 FROM app.business_members m WHERE m.org_id = id AND m.user_id = app.current_user_id())
);
GRANT SELECT ON app.business_accounts, app.business_orgs, app.business_members TO app_user;

CREATE OR REPLACE FUNCTION app.business_register_account()
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE who uuid := app.current_user_id();
BEGIN
  IF who IS NULL THEN RAISE EXCEPTION 'Connexion requise' USING ERRCODE = '42501'; END IF;
  INSERT INTO app.business_accounts (user_id) VALUES (who) ON CONFLICT (user_id) DO NOTHING;
  RETURN (SELECT join_ref FROM app.business_accounts WHERE user_id = who);
END $$;

CREATE OR REPLACE FUNCTION app.admin_create_business_org(p_name text, p_reference uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE member uuid; new_org uuid;
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  IF p_name IS NULL OR char_length(btrim(p_name)) NOT BETWEEN 2 AND 100 THEN RAISE EXCEPTION 'Nom invalide' USING ERRCODE = '22023'; END IF;
  SELECT user_id INTO member FROM app.business_accounts WHERE join_ref = p_reference;
  IF NOT FOUND THEN RAISE EXCEPTION 'Référence introuvable' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO app.business_orgs(name) VALUES(btrim(p_name)) RETURNING id INTO new_org;
  INSERT INTO app.business_members(org_id,user_id,role) VALUES(new_org,member,'manager');
  INSERT INTO app.audit_logs(actor_id,action,entity,entity_id) VALUES(app.current_user_id(),'business.org_created','business_orgs',new_org);
  RETURN new_org;
END $$;

CREATE OR REPLACE FUNCTION app.admin_set_business_member(p_org uuid, p_reference uuid, p_role text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE member uuid; old_role text;
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  IF p_role IS NULL OR p_role NOT IN ('manager','booker','revoke') THEN RAISE EXCEPTION 'Rôle invalide' USING ERRCODE = '22023'; END IF;
  PERFORM 1 FROM app.business_orgs WHERE id = p_org FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Entreprise introuvable' USING ERRCODE = 'P0002'; END IF;
  SELECT user_id INTO member FROM app.business_accounts WHERE join_ref = p_reference;
  IF NOT FOUND THEN RAISE EXCEPTION 'Référence introuvable' USING ERRCODE = 'P0002'; END IF;
  SELECT role INTO old_role FROM app.business_members WHERE org_id = p_org AND user_id = member;
  IF old_role = 'manager' AND p_role <> 'manager' AND NOT EXISTS (
    SELECT 1 FROM app.business_members WHERE org_id = p_org AND role = 'manager' AND user_id <> member
  ) THEN RAISE EXCEPTION 'Dernier référent' USING ERRCODE = '23514'; END IF;
  IF p_role = 'revoke' THEN
    DELETE FROM app.business_members WHERE org_id = p_org AND user_id = member;
    IF NOT FOUND THEN RETURN; END IF;
  ELSE
    INSERT INTO app.business_members(org_id,user_id,role) VALUES(p_org,member,p_role)
      ON CONFLICT (org_id,user_id) DO UPDATE SET role = EXCLUDED.role WHERE business_members.role <> EXCLUDED.role;
    IF NOT FOUND THEN RETURN; END IF;
  END IF;
  INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
    VALUES(app.current_user_id(),'business.member_changed','business_orgs',p_org,jsonb_build_object('user_id',member,'role',p_role));
END $$;

CREATE OR REPLACE FUNCTION app.admin_business_orgs()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  RETURN (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',o.id,'name',o.name,'members',(SELECT count(*) FROM app.business_members m WHERE m.org_id = o.id)) ORDER BY o.name,o.id),'[]'::jsonb)
    FROM (SELECT id,name FROM app.business_orgs ORDER BY name,id LIMIT 100) o);
END $$;

REVOKE ALL ON FUNCTION app.business_register_account(), app.admin_create_business_org(text,uuid), app.admin_set_business_member(uuid,uuid,text), app.admin_business_orgs() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.business_register_account(), app.admin_create_business_org(text,uuid), app.admin_set_business_member(uuid,uuid,text), app.admin_business_orgs() TO app_user;
COMMIT;
