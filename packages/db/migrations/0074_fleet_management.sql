-- Délégation volontaire et limitée aux invitations de l'équipe. Aucun droit sur les données métier.
BEGIN;
CREATE TABLE app.fleet_manager_grants (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 member_id uuid NOT NULL REFERENCES app.fleet_members(id) ON DELETE RESTRICT,
 proposed_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT now()+interval '24 hours',
 accepted_at timestamptz,
 ended_at timestamptz,
 ended_by uuid REFERENCES app.drivers(id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX fleet_one_open_grant ON app.fleet_manager_grants(member_id) WHERE ended_at IS NULL;
ALTER TABLE app.fleet_manager_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.fleet_manager_grants FROM PUBLIC,app_user;
ALTER TABLE app.fleet_invites ADD COLUMN manager_grant_id uuid REFERENCES app.fleet_manager_grants(id) ON DELETE RESTRICT;
CREATE INDEX ON app.fleet_invites(manager_grant_id) WHERE manager_grant_id IS NOT NULL;

CREATE FUNCTION app.fleet_grant_active(p_grant uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM app.fleet_manager_grants g JOIN app.fleet_members m ON m.id=g.member_id JOIN app.fleets f ON f.id=m.fleet_id
 WHERE g.id=p_grant AND g.accepted_at IS NOT NULL AND g.ended_at IS NULL AND m.removed_at IS NULL AND app.is_verified_driver(m.driver_id) AND app.is_verified_driver(f.owner_id))
$$;
CREATE FUNCTION app.fleet_active_manager(p_fleet uuid,p_driver uuid) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT g.id FROM app.fleet_manager_grants g JOIN app.fleet_members m ON m.id=g.member_id WHERE m.fleet_id=p_fleet AND m.driver_id=p_driver AND app.fleet_grant_active(g.id)
$$;
CREATE FUNCTION app.propose_fleet_management(p_fleet uuid,p_driver uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id(); mid uuid;
BEGIN
 PERFORM 1 FROM app.fleets WHERE id=p_fleet AND owner_id=me AND app.is_verified_driver(me) FOR UPDATE;
 IF NOT FOUND OR NOT COALESCE(app.is_verified_driver(p_driver),false) THEN RETURN 'unavailable'; END IF;
 SELECT id INTO mid FROM app.fleet_members WHERE fleet_id=p_fleet AND driver_id=p_driver AND removed_at IS NULL;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 UPDATE app.fleet_manager_grants SET ended_at=now(),ended_by=me WHERE member_id=mid AND accepted_at IS NULL AND ended_at IS NULL AND expires_at<=now();
 IF EXISTS(SELECT 1 FROM app.fleet_manager_grants WHERE member_id=mid AND ended_at IS NULL) THEN RETURN 'existing'; END IF;
 INSERT INTO app.fleet_manager_grants(member_id) VALUES(mid);RETURN 'proposed';
END $$;
CREATE FUNCTION app.accept_fleet_management(p_grant uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id(); fid uuid;
BEGIN
 IF NOT COALESCE(app.is_verified_driver(me),false) THEN RETURN 'unavailable'; END IF;
 SELECT m.fleet_id INTO fid FROM app.fleet_manager_grants g JOIN app.fleet_members m ON m.id=g.member_id WHERE g.id=p_grant AND m.driver_id=me AND m.removed_at IS NULL;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 PERFORM 1 FROM app.fleets WHERE id=fid AND app.is_verified_driver(owner_id) FOR UPDATE;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 IF app.fleet_grant_active(p_grant) THEN RETURN 'existing'; END IF;
 UPDATE app.fleet_manager_grants g SET accepted_at=now() FROM app.fleet_members m
 WHERE g.id=p_grant AND m.id=g.member_id AND m.driver_id=me AND m.removed_at IS NULL AND g.accepted_at IS NULL AND g.ended_at IS NULL AND g.expires_at>now() AND app.is_verified_driver(me);
 IF FOUND THEN RETURN 'delegated'; END IF; RETURN 'unavailable';
END $$;
CREATE FUNCTION app.end_fleet_management(p_grant uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id();fid uuid;
BEGIN
 SELECT m.fleet_id INTO fid FROM app.fleet_manager_grants g JOIN app.fleet_members m ON m.id=g.member_id JOIN app.fleets f ON f.id=m.fleet_id WHERE g.id=p_grant AND (m.driver_id=me OR f.owner_id=me);
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 PERFORM 1 FROM app.fleets WHERE id=fid FOR UPDATE;
 UPDATE app.fleet_manager_grants SET ended_at=now(),ended_by=me WHERE id=p_grant AND ended_at IS NULL;
 IF FOUND THEN RETURN 'ended'; END IF; RETURN 'unavailable';
END $$;

-- Toute fin de délégation retire ses invitations non acceptées ; aucune course ni adhésion acquise n'est modifiée.
CREATE FUNCTION app.end_manager_invites() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
 IF OLD.ended_at IS NULL AND NEW.ended_at IS NOT NULL THEN
  UPDATE app.fleet_invites SET revoked_at=now() WHERE manager_grant_id=NEW.id AND accepted_at IS NULL AND revoked_at IS NULL;
 END IF; RETURN NEW;
END $$;
CREATE TRIGGER fleet_end_manager_invites AFTER UPDATE OF ended_at ON app.fleet_manager_grants FOR EACH ROW EXECUTE FUNCTION app.end_manager_invites();
CREATE FUNCTION app.end_removed_member_grants() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
 IF OLD.removed_at IS NULL AND NEW.removed_at IS NOT NULL THEN
  UPDATE app.fleet_manager_grants SET ended_at=now(),ended_by=NEW.removed_by WHERE member_id=NEW.id AND ended_at IS NULL;
 END IF; RETURN NEW;
END $$;
CREATE TRIGGER fleet_end_removed_member_grants AFTER UPDATE OF removed_at ON app.fleet_members FOR EACH ROW EXECUTE FUNCTION app.end_removed_member_grants();

CREATE OR REPLACE FUNCTION app.invite_fleet_member(p_fleet uuid,p_reference uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id(); target uuid; own uuid; grant_id uuid;
BEGIN
 IF NOT COALESCE(app.is_verified_driver(me),false) THEN RETURN 'unavailable'; END IF;
 SELECT owner_id INTO own FROM app.fleets WHERE id=p_fleet AND app.is_verified_driver(owner_id) AND (owner_id=me OR app.fleet_active_manager(id,me) IS NOT NULL) FOR UPDATE;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 IF own<>me THEN grant_id:=app.fleet_active_manager(p_fleet,me); IF grant_id IS NULL THEN RETURN 'unavailable'; END IF; END IF;
 SELECT driver_id INTO target FROM app.fleet_references WHERE reference=p_reference;
 IF target IS NULL OR target=me OR target=own OR NOT COALESCE(app.is_verified_driver(target),false) THEN RETURN 'unavailable'; END IF;
 IF EXISTS(SELECT 1 FROM app.fleet_members WHERE fleet_id=p_fleet AND driver_id=target AND removed_at IS NULL) THEN RETURN 'existing'; END IF;
 IF EXISTS(SELECT 1 FROM app.fleet_invites WHERE fleet_id=p_fleet AND driver_id=target AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at>now() ) THEN RETURN 'existing'; END IF;
 IF (SELECT count(*) FROM app.fleet_members WHERE fleet_id=p_fleet AND removed_at IS NULL)+(SELECT count(*) FROM app.fleet_invites WHERE fleet_id=p_fleet AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at>now() )>=100 THEN RETURN 'limit'; END IF;
 INSERT INTO app.fleet_invites(fleet_id,driver_id,manager_grant_id) VALUES(p_fleet,target,grant_id);RETURN 'invited';
END $$;
CREATE OR REPLACE FUNCTION app.accept_fleet_invite(p_invite uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id();f app.fleets;fid uuid;
BEGIN
 IF NOT COALESCE(app.is_verified_driver(me),false) THEN RETURN 'unavailable'; END IF;
 SELECT fleet_id INTO fid FROM app.fleet_invites WHERE id=p_invite AND driver_id=me;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT * INTO f FROM app.fleets WHERE id=fid FOR UPDATE;
 IF NOT FOUND OR NOT COALESCE(app.is_verified_driver(f.owner_id),false) THEN RETURN 'unavailable'; END IF;
 UPDATE app.fleet_invites SET accepted_at=now() WHERE id=p_invite AND driver_id=me AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at>now() AND (manager_grant_id IS NULL OR app.fleet_grant_active(manager_grant_id));
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 INSERT INTO app.fleet_members(fleet_id,driver_id) VALUES(fid,me) ON CONFLICT(fleet_id,driver_id) WHERE removed_at IS NULL DO NOTHING;
 RETURN 'accepted';
END $$;
CREATE OR REPLACE FUNCTION app.revoke_fleet_invite(p_invite uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id();fid uuid;own uuid;
BEGIN
 SELECT i.fleet_id INTO fid FROM app.fleet_invites i JOIN app.fleets f ON f.id=i.fleet_id WHERE i.id=p_invite AND (f.owner_id=me OR i.driver_id=me OR i.manager_grant_id=app.fleet_active_manager(i.fleet_id,me));
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT owner_id INTO own FROM app.fleets WHERE id=fid FOR UPDATE;
 UPDATE app.fleet_invites SET revoked_at=now() WHERE id=p_invite AND accepted_at IS NULL AND revoked_at IS NULL AND (own=me OR driver_id=me OR manager_grant_id=app.fleet_active_manager(fid,me));
 IF FOUND THEN RETURN 'revoked'; END IF; RETURN 'unavailable';
END $$;

CREATE OR REPLACE FUNCTION app.my_fleets() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id();
BEGIN
 IF me IS NULL OR NOT EXISTS(SELECT 1 FROM app.drivers WHERE id=me) THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('verified',COALESCE(app.is_verified_driver(me),false),'reference',(SELECT reference FROM app.fleet_references WHERE driver_id=me),
 'teams',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',f.id,'name',f.name,'role',CASE WHEN f.owner_id=me THEN 'owner' WHEN app.fleet_active_manager(f.id,me) IS NOT NULL THEN 'manager' ELSE 'member' END,
 'members',(SELECT jsonb_agg(jsonb_build_object('id',CASE WHEN f.owner_id=me OR m.driver_id=me THEN m.driver_id ELSE NULL END,'name',d.company_name,'role',m.role,'me',m.driver_id=me) ORDER BY m.role DESC,d.company_name,m.driver_id) FROM
 (SELECT f.owner_id AS driver_id,'owner' AS role UNION ALL SELECT driver_id,CASE WHEN app.fleet_active_manager(f.id,driver_id) IS NOT NULL THEN 'manager' ELSE 'member' END FROM app.fleet_members WHERE fleet_id=f.id AND removed_at IS NULL) m JOIN app.drivers d ON d.id=m.driver_id),
 'invites',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',i.id,'name',d.company_name,'expires',i.expires_at,'suspended',i.manager_grant_id IS NOT NULL AND NOT app.fleet_grant_active(i.manager_grant_id)) ORDER BY i.created_at) FROM app.fleet_invites i JOIN app.drivers d ON d.id=i.driver_id WHERE i.fleet_id=f.id AND i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at>now() AND (f.owner_id=me OR i.manager_grant_id=app.fleet_active_manager(f.id,me))),'[]'::jsonb),
 'management',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',g.id,'member',m.driver_id,'name',d.company_name,'me',m.driver_id=me,'status',CASE WHEN g.accepted_at IS NULL THEN 'pending' WHEN app.fleet_grant_active(g.id) THEN 'active' ELSE 'suspended' END,'expires',g.expires_at) ORDER BY g.proposed_at) FROM app.fleet_manager_grants g JOIN app.fleet_members m ON m.id=g.member_id JOIN app.drivers d ON d.id=m.driver_id WHERE m.fleet_id=f.id AND m.removed_at IS NULL AND g.ended_at IS NULL AND (g.accepted_at IS NOT NULL OR g.expires_at>now()) AND (f.owner_id=me OR m.driver_id=me)),'[]'::jsonb)) ORDER BY f.created_at,f.id) FROM app.fleets f
 WHERE f.owner_id=me OR EXISTS(SELECT 1 FROM app.fleet_members m WHERE m.fleet_id=f.id AND m.driver_id=me AND m.removed_at IS NULL)),'[]'::jsonb),
 'invitations',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',i.id,'name',f.name,'owner',d.company_name,'expires',i.expires_at) ORDER BY i.created_at) FROM app.fleet_invites i JOIN app.fleets f ON f.id=i.fleet_id JOIN app.drivers d ON d.id=f.owner_id WHERE i.driver_id=me AND i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at>now() AND d.status='verified' AND (i.manager_grant_id IS NULL OR app.fleet_grant_active(i.manager_grant_id))),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION app.fleet_grant_active(uuid),app.fleet_active_manager(uuid,uuid),app.propose_fleet_management(uuid,uuid),app.accept_fleet_management(uuid),app.end_fleet_management(uuid),app.end_manager_invites(),app.end_removed_member_grants() FROM PUBLIC,app_user;
GRANT EXECUTE ON FUNCTION app.propose_fleet_management(uuid,uuid),app.accept_fleet_management(uuid),app.end_fleet_management(uuid) TO app_user;
COMMIT;
