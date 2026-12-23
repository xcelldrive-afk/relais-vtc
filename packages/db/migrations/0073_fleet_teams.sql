-- Équipes privées. Aucune délégation des droits CRM, financiers, documents ou courses.
BEGIN;
CREATE TABLE app.fleet_references (
 driver_id uuid PRIMARY KEY REFERENCES app.drivers(id) ON DELETE CASCADE,
 reference uuid NOT NULL UNIQUE DEFAULT gen_random_uuid()
);
CREATE TABLE app.fleets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL UNIQUE REFERENCES app.drivers(id) ON DELETE RESTRICT,
 name text NOT NULL CHECK(length(btrim(name)) BETWEEN 1 AND 80),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE app.fleet_members (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 fleet_id uuid NOT NULL REFERENCES app.fleets(id) ON DELETE RESTRICT,
 driver_id uuid NOT NULL REFERENCES app.drivers(id) ON DELETE RESTRICT,
 joined_at timestamptz NOT NULL DEFAULT now(),
 removed_at timestamptz,
 removed_by uuid REFERENCES app.drivers(id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX fleet_active_member ON app.fleet_members(fleet_id,driver_id) WHERE removed_at IS NULL;
CREATE TABLE app.fleet_invites (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 fleet_id uuid NOT NULL REFERENCES app.fleets(id) ON DELETE RESTRICT,
 driver_id uuid NOT NULL REFERENCES app.drivers(id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT now()+interval '24 hours',
 accepted_at timestamptz,
 revoked_at timestamptz,
 CHECK(accepted_at IS NULL OR revoked_at IS NULL)
);
CREATE INDEX ON app.fleet_invites(fleet_id,driver_id);
CREATE INDEX ON app.fleet_invites(driver_id,expires_at);
ALTER TABLE app.fleet_references ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.fleets ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.fleet_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.fleet_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.fleet_references,app.fleets,app.fleet_members,app.fleet_invites FROM PUBLIC,app_user;

CREATE FUNCTION app.fleet_reference() RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id(); r uuid;
BEGIN
 IF NOT COALESCE(app.is_verified_driver(me),false) THEN RETURN NULL; END IF;
 INSERT INTO app.fleet_references(driver_id) VALUES(me) ON CONFLICT(driver_id) DO NOTHING;
 SELECT reference INTO r FROM app.fleet_references WHERE driver_id=me; RETURN r;
END $$;
CREATE FUNCTION app.create_fleet(p_name text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id(); existing_name text;
BEGIN
 IF NOT COALESCE(app.is_verified_driver(me),false) THEN RETURN 'unavailable'; END IF;
 p_name:=btrim(p_name); IF p_name IS NULL OR length(p_name) NOT BETWEEN 1 AND 80 THEN RETURN 'invalid'; END IF;
 PERFORM 1 FROM app.drivers WHERE id=me AND status='verified' FOR UPDATE;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT name INTO existing_name FROM app.fleets WHERE owner_id=me;
 IF FOUND THEN RETURN CASE WHEN existing_name=p_name THEN 'existing' ELSE 'conflict' END; END IF;
 INSERT INTO app.fleets(owner_id,name) VALUES(me,p_name); RETURN 'created';
END $$;
CREATE FUNCTION app.invite_fleet_member(p_fleet uuid,p_reference uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id(); target uuid;
BEGIN
 PERFORM 1 FROM app.fleets WHERE id=p_fleet AND owner_id=me AND app.is_verified_driver(me) FOR UPDATE;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT driver_id INTO target FROM app.fleet_references WHERE reference=p_reference;
 IF target IS NULL OR target=me OR NOT COALESCE(app.is_verified_driver(target),false) THEN RETURN 'unavailable'; END IF;
 IF EXISTS(SELECT 1 FROM app.fleet_members WHERE fleet_id=p_fleet AND driver_id=target AND removed_at IS NULL) THEN RETURN 'existing'; END IF;
 IF EXISTS(SELECT 1 FROM app.fleet_invites WHERE fleet_id=p_fleet AND driver_id=target AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at>now()) THEN RETURN 'existing'; END IF;
 IF (SELECT count(*) FROM app.fleet_members WHERE fleet_id=p_fleet AND removed_at IS NULL)+(SELECT count(*) FROM app.fleet_invites WHERE fleet_id=p_fleet AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at>now())>=100 THEN RETURN 'limit'; END IF;
 INSERT INTO app.fleet_invites(fleet_id,driver_id) VALUES(p_fleet,target);RETURN 'invited';
END $$;
CREATE FUNCTION app.accept_fleet_invite(p_invite uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id(); f app.fleets; fid uuid;
BEGIN
 IF NOT COALESCE(app.is_verified_driver(me),false) THEN RETURN 'unavailable'; END IF;
 SELECT fleet_id INTO fid FROM app.fleet_invites WHERE id=p_invite AND driver_id=me;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT * INTO f FROM app.fleets WHERE id=fid FOR UPDATE;
 IF NOT FOUND OR NOT COALESCE(app.is_verified_driver(f.owner_id),false) THEN RETURN 'unavailable'; END IF;
 UPDATE app.fleet_invites SET accepted_at=now() WHERE id=p_invite AND driver_id=me AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at>now();
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 INSERT INTO app.fleet_members(fleet_id,driver_id) VALUES(fid,me) ON CONFLICT(fleet_id,driver_id) WHERE removed_at IS NULL DO NOTHING;
 RETURN 'accepted';
END $$;
CREATE FUNCTION app.revoke_fleet_invite(p_invite uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id(); fid uuid;
BEGIN
 SELECT i.fleet_id INTO fid FROM app.fleet_invites i JOIN app.fleets f ON f.id=i.fleet_id WHERE i.id=p_invite AND (f.owner_id=me OR i.driver_id=me);
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 PERFORM 1 FROM app.fleets WHERE id=fid FOR UPDATE;
 UPDATE app.fleet_invites SET revoked_at=now() WHERE id=p_invite AND accepted_at IS NULL AND revoked_at IS NULL;
 IF FOUND THEN RETURN 'revoked'; END IF; RETURN 'unavailable';
END $$;
CREATE FUNCTION app.remove_fleet_member(p_fleet uuid,p_driver uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id(); owner uuid;
BEGIN
 SELECT owner_id INTO owner FROM app.fleets WHERE id=p_fleet FOR UPDATE;
 IF NOT FOUND OR p_driver=owner OR (me IS DISTINCT FROM owner AND me IS DISTINCT FROM p_driver) OR me IS NULL THEN RETURN 'unavailable'; END IF;
 UPDATE app.fleet_members SET removed_at=now(),removed_by=me WHERE fleet_id=p_fleet AND driver_id=p_driver AND removed_at IS NULL;
 IF FOUND THEN RETURN 'removed'; END IF; RETURN 'unavailable';
END $$;
CREATE FUNCTION app.my_fleets() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id();
BEGIN
 IF me IS NULL OR NOT EXISTS(SELECT 1 FROM app.drivers WHERE id=me) THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('verified',COALESCE(app.is_verified_driver(me),false),'reference',(SELECT reference FROM app.fleet_references WHERE driver_id=me),
 'teams',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',f.id,'name',f.name,'role',CASE WHEN f.owner_id=me THEN 'owner' ELSE 'member' END,
 'members', (SELECT jsonb_agg(jsonb_build_object('id',CASE WHEN f.owner_id=me OR m.driver_id=me THEN m.driver_id ELSE NULL END,'name',d.company_name,'role',m.role,'me',m.driver_id=me) ORDER BY m.role DESC,d.company_name,m.driver_id) FROM
 (SELECT f.owner_id AS driver_id,'owner' AS role UNION ALL SELECT driver_id,'member' FROM app.fleet_members WHERE fleet_id=f.id AND removed_at IS NULL) m JOIN app.drivers d ON d.id=m.driver_id),
 'invites',CASE WHEN f.owner_id=me THEN COALESCE((SELECT jsonb_agg(jsonb_build_object('id',i.id,'name',d.company_name,'expires',i.expires_at) ORDER BY i.created_at) FROM app.fleet_invites i JOIN app.drivers d ON d.id=i.driver_id WHERE i.fleet_id=f.id AND i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at>now()),'[]'::jsonb) ELSE '[]'::jsonb END) ORDER BY f.created_at,f.id) FROM app.fleets f
 WHERE f.owner_id=me OR EXISTS(SELECT 1 FROM app.fleet_members m WHERE m.fleet_id=f.id AND m.driver_id=me AND m.removed_at IS NULL)),'[]'::jsonb),
 'invitations',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',i.id,'name',f.name,'owner',d.company_name,'expires',i.expires_at) ORDER BY i.created_at) FROM app.fleet_invites i JOIN app.fleets f ON f.id=i.fleet_id JOIN app.drivers d ON d.id=f.owner_id WHERE i.driver_id=me AND i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at>now() AND d.status='verified'),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION app.fleet_reference(),app.create_fleet(text),app.invite_fleet_member(uuid,uuid),app.accept_fleet_invite(uuid),app.revoke_fleet_invite(uuid),app.remove_fleet_member(uuid,uuid),app.my_fleets() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.fleet_reference(),app.create_fleet(text),app.invite_fleet_member(uuid,uuid),app.accept_fleet_invite(uuid),app.revoke_fleet_invite(uuid),app.remove_fleet_member(uuid,uuid),app.my_fleets() TO app_user;
COMMIT;
