-- Consentement individuel pour la visibilité de caractéristiques minimales dans une équipe.
-- Pas de disponibilité, d'affectation, de transfert de propriété ou d'activation.
BEGIN;
CREATE TABLE app.fleet_vehicle_shares (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 revision bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
 fleet_id uuid NOT NULL REFERENCES app.fleets(id) ON DELETE RESTRICT,
 vehicle_id uuid REFERENCES app.vehicles(id) ON DELETE SET NULL,
 driver_id uuid NOT NULL REFERENCES app.drivers(id) ON DELETE RESTRICT,
 member_id uuid REFERENCES app.fleet_members(id) ON DELETE RESTRICT,
 shared_at timestamptz NOT NULL DEFAULT now(),
 revoked_at timestamptz,
 revoked_reason text CHECK(revoked_reason IN ('owner','membership','identity')),
 CHECK((revoked_at IS NULL)=(revoked_reason IS NULL)),
 CHECK(vehicle_id IS NOT NULL OR revoked_at IS NOT NULL)
);
CREATE UNIQUE INDEX fleet_vehicle_share_active ON app.fleet_vehicle_shares(fleet_id,vehicle_id) WHERE revoked_at IS NULL;
CREATE INDEX ON app.fleet_vehicle_shares(member_id) WHERE revoked_at IS NULL;
CREATE INDEX ON app.fleet_vehicle_shares(vehicle_id) WHERE revoked_at IS NULL;
CREATE INDEX ON app.fleet_vehicle_shares(fleet_id,vehicle_id,driver_id,revision DESC);
ALTER TABLE app.fleet_vehicle_shares ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.fleet_vehicle_shares FROM PUBLIC,app_user;

CREATE FUNCTION app.share_fleet_vehicle(p_fleet uuid,p_vehicle uuid,p_context uuid,p_version uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id(); own uuid; mid uuid; last_version uuid;
BEGIN
 IF NOT COALESCE(app.is_verified_driver(me),false) THEN RETURN 'unavailable'; END IF;
 SELECT owner_id INTO own FROM app.fleets f WHERE id=p_fleet AND app.is_verified_driver(owner_id)
 AND (owner_id=me OR EXISTS(SELECT 1 FROM app.fleet_members m WHERE m.fleet_id=f.id AND m.driver_id=me AND m.removed_at IS NULL)) FOR UPDATE;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 IF own<>me THEN SELECT id INTO mid FROM app.fleet_members WHERE fleet_id=p_fleet AND driver_id=me AND removed_at IS NULL; IF NOT FOUND THEN RETURN 'unavailable'; END IF; END IF;
 PERFORM 1 FROM app.vehicles WHERE id=p_vehicle AND driver_id=me FOR UPDATE;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 IF p_context IS DISTINCT FROM COALESCE(mid,p_fleet) THEN RETURN 'stale'; END IF;
 IF EXISTS(SELECT 1 FROM app.fleet_vehicle_shares WHERE fleet_id=p_fleet AND vehicle_id=p_vehicle AND driver_id=me AND member_id IS NOT DISTINCT FROM mid AND revoked_at IS NULL) THEN RETURN 'existing'; END IF;
 SELECT id INTO last_version FROM app.fleet_vehicle_shares WHERE fleet_id=p_fleet AND vehicle_id=p_vehicle AND driver_id=me ORDER BY revision DESC LIMIT 1;
 IF last_version IS DISTINCT FROM p_version THEN RETURN 'stale'; END IF;
 IF (SELECT count(*) FROM app.fleet_vehicle_shares WHERE fleet_id=p_fleet AND revoked_at IS NULL)>=100 THEN RETURN 'limit'; END IF;
 INSERT INTO app.fleet_vehicle_shares(fleet_id,vehicle_id,driver_id,member_id) VALUES(p_fleet,p_vehicle,me,mid);
 RETURN 'shared';
END $$;
CREATE FUNCTION app.revoke_fleet_vehicle(p_fleet uuid,p_share uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id();
BEGIN
 IF NOT EXISTS(SELECT 1 FROM app.fleet_vehicle_shares WHERE id=p_share AND fleet_id=p_fleet AND driver_id=me) THEN RETURN 'unavailable'; END IF;
 PERFORM 1 FROM app.fleets WHERE id=p_fleet FOR UPDATE;
 UPDATE app.fleet_vehicle_shares SET revoked_at=now(),revoked_reason='owner' WHERE id=p_share AND fleet_id=p_fleet AND driver_id=me AND revoked_at IS NULL;
 IF FOUND THEN RETURN 'revoked'; END IF; RETURN 'existing';
END $$;
CREATE FUNCTION app.revoke_removed_member_vehicles() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
 IF OLD.removed_at IS NULL AND NEW.removed_at IS NOT NULL THEN
  UPDATE app.fleet_vehicle_shares SET revoked_at=now(),revoked_reason='membership' WHERE member_id=NEW.id AND revoked_at IS NULL;
 END IF; RETURN NEW;
END $$;
CREATE TRIGGER fleet_revoke_removed_member_vehicles AFTER UPDATE OF removed_at ON app.fleet_members FOR EACH ROW EXECUTE FUNCTION app.revoke_removed_member_vehicles();
CREATE FUNCTION app.revoke_changed_vehicle_shares() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
 IF TG_OP='DELETE' THEN
  UPDATE app.fleet_vehicle_shares SET revoked_at=now(),revoked_reason='identity' WHERE vehicle_id=OLD.id AND revoked_at IS NULL;
  RETURN OLD;
 END IF;
 IF NEW.driver_id IS DISTINCT FROM OLD.driver_id OR NEW.make IS DISTINCT FROM OLD.make OR NEW.model IS DISTINCT FROM OLD.model OR NEW.plate IS DISTINCT FROM OLD.plate THEN
  UPDATE app.fleet_vehicle_shares SET revoked_at=now(),revoked_reason='identity' WHERE vehicle_id=OLD.id AND revoked_at IS NULL;
 END IF;RETURN NEW;
END $$;
CREATE TRIGGER fleet_revoke_changed_vehicle_shares AFTER UPDATE OF driver_id,make,model,plate ON app.vehicles FOR EACH ROW EXECUTE FUNCTION app.revoke_changed_vehicle_shares();
CREATE TRIGGER fleet_revoke_deleted_vehicle_shares BEFORE DELETE ON app.vehicles FOR EACH ROW EXECUTE FUNCTION app.revoke_changed_vehicle_shares();

CREATE FUNCTION app.fleet_vehicle_directory(p_fleet uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id(); f app.fleets; allowed boolean; context_id uuid;
BEGIN
 SELECT * INTO f FROM app.fleets t WHERE t.id=p_fleet AND (t.owner_id=me OR EXISTS(SELECT 1 FROM app.fleet_members m WHERE m.fleet_id=t.id AND m.driver_id=me AND m.removed_at IS NULL));
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF f.owner_id=me THEN context_id:=f.id; ELSE SELECT id INTO context_id FROM app.fleet_members WHERE fleet_id=f.id AND driver_id=me AND removed_at IS NULL; END IF;
 allowed:=COALESCE(app.is_verified_driver(me),false) AND COALESCE(app.is_verified_driver(f.owner_id),false);
 RETURN jsonb_build_object('id',f.id,'name',f.name,'can_share',allowed,'consent_context',context_id,
 'own',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',v.id,'make',v.make,'model',v.model,'category',v.category::text,'seats',v.seats,'luggage',v.luggage_capacity,'plate',v.plate,'share_id',s.id,'share_version',(SELECT h.id FROM app.fleet_vehicle_shares h WHERE h.fleet_id=f.id AND h.vehicle_id=v.id AND h.driver_id=me ORDER BY h.revision DESC LIMIT 1)) ORDER BY v.make,v.model,v.id) FROM app.vehicles v LEFT JOIN app.fleet_vehicle_shares s ON s.vehicle_id=v.id AND s.fleet_id=f.id AND s.driver_id=me AND s.revoked_at IS NULL WHERE v.driver_id=me),'[]'::jsonb),
 'shared',CASE WHEN allowed THEN COALESCE((SELECT jsonb_agg(jsonb_build_object('id',s.id,'owner',d.company_name,'make',v.make,'model',v.model,'category',v.category::text,'seats',v.seats,'luggage',v.luggage_capacity) ORDER BY d.company_name,v.make,v.model,s.id)
 FROM app.fleet_vehicle_shares s JOIN app.vehicles v ON v.id=s.vehicle_id AND v.driver_id=s.driver_id JOIN app.drivers d ON d.id=s.driver_id
 WHERE s.fleet_id=f.id AND s.driver_id<>me AND s.revoked_at IS NULL AND d.status='verified'
 AND ((s.member_id IS NULL AND s.driver_id=f.owner_id) OR EXISTS(SELECT 1 FROM app.fleet_members m WHERE m.id=s.member_id AND m.fleet_id=f.id AND m.driver_id=s.driver_id AND m.removed_at IS NULL)) ),'[]'::jsonb) ELSE '[]'::jsonb END);
END $$;
REVOKE ALL ON FUNCTION app.share_fleet_vehicle(uuid,uuid,uuid,uuid),app.revoke_fleet_vehicle(uuid,uuid),app.revoke_removed_member_vehicles(),app.revoke_changed_vehicle_shares(),app.fleet_vehicle_directory(uuid) FROM PUBLIC,app_user;
GRANT EXECUTE ON FUNCTION app.share_fleet_vehicle(uuid,uuid,uuid,uuid),app.revoke_fleet_vehicle(uuid,uuid),app.fleet_vehicle_directory(uuid) TO app_user;
COMMIT;
