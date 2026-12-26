-- Préparation interne d'un créneau de véhicule, sans réservation ni droit d'usage.
BEGIN;
CREATE TABLE app.fleet_vehicle_use_proposals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 fleet_id uuid NOT NULL REFERENCES app.fleets(id) ON DELETE RESTRICT,
 share_id uuid NOT NULL REFERENCES app.fleet_vehicle_shares(id) ON DELETE RESTRICT,
 vehicle_key uuid NOT NULL,
 owner_id uuid NOT NULL REFERENCES app.drivers(id) ON DELETE RESTRICT,
 recipient_id uuid NOT NULL REFERENCES app.drivers(id) ON DELETE RESTRICT,
 recipient_member_id uuid REFERENCES app.fleet_members(id) ON DELETE RESTRICT,
 request_id uuid NOT NULL,
 starts_at timestamptz NOT NULL,
 ends_at timestamptz NOT NULL,
 proposed_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL,
 accepted_at timestamptz,
 ended_at timestamptz,
 ended_reason text CHECK(ended_reason IN ('owner','recipient','scope')),
 UNIQUE(owner_id,request_id),
 CHECK(owner_id<>recipient_id),
 CHECK(ends_at>starts_at AND ends_at-starts_at<=interval '24 hours'),
 CHECK(expires_at<=starts_at),
 CHECK((ended_at IS NULL)=(ended_reason IS NULL))
);
CREATE INDEX ON app.fleet_vehicle_use_proposals(vehicle_key,starts_at,ends_at) WHERE ended_at IS NULL;
CREATE INDEX ON app.fleet_vehicle_use_proposals(recipient_id,starts_at,ends_at) WHERE ended_at IS NULL;
CREATE INDEX ON app.fleet_vehicle_use_proposals(share_id) WHERE ended_at IS NULL;
CREATE INDEX ON app.fleet_vehicle_use_proposals(recipient_member_id) WHERE ended_at IS NULL;
ALTER TABLE app.fleet_vehicle_use_proposals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.fleet_vehicle_use_proposals FROM PUBLIC,app_user;

CREATE FUNCTION app.fleet_use_scope(p app.fleet_vehicle_use_proposals) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM app.fleet_vehicle_shares s JOIN app.fleets f ON f.id=s.fleet_id JOIN app.vehicles v ON v.id=s.vehicle_id AND v.driver_id=s.driver_id
 WHERE s.id=p.share_id AND s.fleet_id=p.fleet_id AND s.vehicle_id=p.vehicle_key AND s.driver_id=p.owner_id AND s.revoked_at IS NULL
 AND app.is_verified_driver(f.owner_id) AND app.is_verified_driver(p.owner_id) AND app.is_verified_driver(p.recipient_id)
 AND ((s.member_id IS NULL AND s.driver_id=f.owner_id) OR EXISTS(SELECT 1 FROM app.fleet_members m WHERE m.id=s.member_id AND m.fleet_id=f.id AND m.driver_id=s.driver_id AND m.removed_at IS NULL))
 AND ((p.recipient_member_id IS NULL AND p.recipient_id=f.owner_id) OR EXISTS(SELECT 1 FROM app.fleet_members m WHERE m.id=p.recipient_member_id AND m.fleet_id=f.id AND m.driver_id=p.recipient_id AND m.removed_at IS NULL)))
$$;
-- Le contrôle du planning réel ne révèle qu'un conflit au destinataire qui tente d'accepter.
CREATE FUNCTION app.fleet_use_agenda_conflict(p_driver uuid,p_start timestamptz,p_end timestamptz) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM app.unavailabilities WHERE driver_id=p_driver AND starts_at<p_end AND ends_at>p_start)
 OR EXISTS(SELECT 1 FROM app.bookings b LEFT JOIN app.price_versions pv ON pv.id=b.price_version_id
 WHERE (b.assigned_driver_id=p_driver OR (b.assigned_driver_id IS NULL AND b.owner_driver_id=p_driver)) AND b.status IN ('confirmed','accepted','en_route','arrived','on_board')
 AND b.pickup_at<p_end AND b.pickup_at+(COALESCE(NULLIF(pv.duration_s,0),2700)::bigint+900)*interval '1 second'>p_start)
$$;
CREATE FUNCTION app.propose_fleet_vehicle_use(p_fleet uuid,p_share uuid,p_target uuid,p_request uuid,p_start timestamptz,p_end timestamptz) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id(); f app.fleets; s app.fleet_vehicle_shares; target uuid; mid uuid; old app.fleet_vehicle_use_proposals;
BEGIN
 IF NOT COALESCE(app.is_verified_driver(me),false) THEN RETURN 'unavailable'; END IF;
 IF p_request IS NULL OR p_target IS NULL OR p_start IS NULL OR p_end IS NULL OR p_start<=now() OR p_end<=p_start OR p_end-p_start>interval '24 hours' OR p_end>now()+interval '31 days' THEN RETURN 'invalid'; END IF;
 -- Un verrou de ce module sérialise les conflits même entre deux équipes distinctes.
 PERFORM pg_advisory_xact_lock(hashtextextended('relais.fleet.vehicle.use',0));
 SELECT * INTO f FROM app.fleets WHERE id=p_fleet AND app.is_verified_driver(owner_id) FOR UPDATE;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT * INTO s FROM app.fleet_vehicle_shares WHERE id=p_share AND fleet_id=f.id AND driver_id=me AND revoked_at IS NULL FOR UPDATE;
 IF NOT FOUND OR s.vehicle_id IS NULL OR NOT EXISTS(SELECT 1 FROM app.vehicles WHERE id=s.vehicle_id AND driver_id=me)
 OR NOT ((s.member_id IS NULL AND me=f.owner_id) OR EXISTS(SELECT 1 FROM app.fleet_members WHERE id=s.member_id AND fleet_id=f.id AND driver_id=me AND removed_at IS NULL)) THEN RETURN 'unavailable'; END IF;
 IF p_target=f.id THEN target:=f.owner_id; ELSE SELECT driver_id,id INTO target,mid FROM app.fleet_members WHERE fleet_id=f.id AND id=p_target AND removed_at IS NULL; END IF;
 IF target IS NULL OR target=me OR NOT COALESCE(app.is_verified_driver(target),false) THEN RETURN 'unavailable'; END IF;
 SELECT * INTO old FROM app.fleet_vehicle_use_proposals WHERE owner_id=me AND request_id=p_request;
 IF FOUND THEN
  IF old.fleet_id=p_fleet AND old.share_id=p_share AND old.recipient_id=target AND old.recipient_member_id IS NOT DISTINCT FROM mid AND old.starts_at=p_start AND old.ends_at=p_end AND old.ended_at IS NULL AND (old.accepted_at IS NOT NULL OR old.expires_at>now()) THEN RETURN 'existing'; END IF;
  RETURN 'stale';
 END IF;
 IF EXISTS(SELECT 1 FROM app.fleet_vehicle_use_proposals p WHERE p.vehicle_key=s.vehicle_id AND p.ended_at IS NULL AND (p.accepted_at IS NOT NULL OR p.expires_at>now()) AND p.starts_at<p_end AND p.ends_at>p_start) THEN RETURN 'conflict'; END IF;
 IF (SELECT count(*) FROM app.fleet_vehicle_use_proposals p WHERE p.fleet_id=p_fleet AND p.ended_at IS NULL AND p.ends_at>now() AND (p.accepted_at IS NOT NULL OR p.expires_at>now()))>=100 THEN RETURN 'limit'; END IF;
 INSERT INTO app.fleet_vehicle_use_proposals(fleet_id,share_id,vehicle_key,owner_id,recipient_id,recipient_member_id,request_id,starts_at,ends_at,expires_at)
 VALUES(p_fleet,p_share,s.vehicle_id,me,target,mid,p_request,p_start,p_end,LEAST(p_start,now()+interval '24 hours'));
 RETURN 'proposed';
END $$;
CREATE FUNCTION app.accept_fleet_vehicle_use(p_fleet uuid,p_proposal uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id();p app.fleet_vehicle_use_proposals;
BEGIN
 IF NOT COALESCE(app.is_verified_driver(me),false) THEN RETURN 'unavailable'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('relais.fleet.vehicle.use',0));
 SELECT * INTO p FROM app.fleet_vehicle_use_proposals WHERE id=p_proposal AND fleet_id=p_fleet AND recipient_id=me;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 PERFORM 1 FROM app.fleets WHERE id=p_fleet FOR UPDATE;
 PERFORM 1 FROM app.fleet_vehicle_shares WHERE id=p.share_id FOR UPDATE;
 SELECT * INTO p FROM app.fleet_vehicle_use_proposals WHERE id=p_proposal AND fleet_id=p_fleet AND recipient_id=me FOR UPDATE;
 IF NOT FOUND OR p.ended_at IS NOT NULL OR NOT app.fleet_use_scope(p) THEN RETURN 'unavailable'; END IF;
 IF p.accepted_at IS NOT NULL THEN RETURN 'existing'; END IF;
 IF p.expires_at<=now() OR p.starts_at<=now() THEN RETURN 'unavailable'; END IF;
 IF EXISTS(SELECT 1 FROM app.fleet_vehicle_use_proposals other WHERE other.id<>p.id AND other.ended_at IS NULL AND other.starts_at<p.ends_at AND other.ends_at>p.starts_at
 AND ((other.vehicle_key=p.vehicle_key AND (other.accepted_at IS NOT NULL OR other.expires_at>now())) OR (other.recipient_id=me AND other.accepted_at IS NOT NULL))) THEN RETURN 'conflict'; END IF;
 IF app.fleet_use_agenda_conflict(me,p.starts_at,p.ends_at) THEN RETURN 'agenda'; END IF;
 UPDATE app.fleet_vehicle_use_proposals SET accepted_at=now() WHERE id=p.id;RETURN 'accepted';
END $$;
CREATE FUNCTION app.end_fleet_vehicle_use(p_fleet uuid,p_proposal uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id();p app.fleet_vehicle_use_proposals;
BEGIN
 SELECT * INTO p FROM app.fleet_vehicle_use_proposals WHERE id=p_proposal AND fleet_id=p_fleet AND (owner_id=me OR recipient_id=me);
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 PERFORM 1 FROM app.fleets WHERE id=p_fleet FOR UPDATE;
 UPDATE app.fleet_vehicle_use_proposals SET ended_at=now(),ended_reason=CASE WHEN owner_id=me THEN 'owner' ELSE 'recipient' END WHERE id=p.id AND ended_at IS NULL AND ends_at>now() AND (accepted_at IS NOT NULL OR expires_at>now());
 IF FOUND THEN RETURN 'ended'; END IF;RETURN 'unavailable';
END $$;
CREATE FUNCTION app.end_revoked_share_use() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
 IF OLD.revoked_at IS NULL AND NEW.revoked_at IS NOT NULL THEN
  UPDATE app.fleet_vehicle_use_proposals SET ended_at=now(),ended_reason='scope' WHERE share_id=NEW.id AND ended_at IS NULL AND ends_at>now() AND (accepted_at IS NOT NULL OR expires_at>now());
 END IF;RETURN NEW;
END $$;
CREATE TRIGGER fleet_end_revoked_share_use AFTER UPDATE OF revoked_at ON app.fleet_vehicle_shares FOR EACH ROW EXECUTE FUNCTION app.end_revoked_share_use();
CREATE FUNCTION app.end_removed_recipient_use() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
 IF OLD.removed_at IS NULL AND NEW.removed_at IS NOT NULL THEN
  UPDATE app.fleet_vehicle_use_proposals SET ended_at=now(),ended_reason='scope' WHERE recipient_member_id=NEW.id AND ended_at IS NULL AND ends_at>now() AND (accepted_at IS NOT NULL OR expires_at>now());
 END IF;RETURN NEW;
END $$;
CREATE TRIGGER fleet_end_removed_recipient_use AFTER UPDATE OF removed_at ON app.fleet_members FOR EACH ROW EXECUTE FUNCTION app.end_removed_recipient_use();

CREATE FUNCTION app.fleet_use_directory(p_fleet uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id(); f app.fleets; allowed boolean;
BEGIN
 SELECT * INTO f FROM app.fleets t WHERE t.id=p_fleet AND (t.owner_id=me OR EXISTS(SELECT 1 FROM app.fleet_members m WHERE m.fleet_id=t.id AND m.driver_id=me AND m.removed_at IS NULL));
 IF NOT FOUND THEN RETURN NULL; END IF;
 allowed:=COALESCE(app.is_verified_driver(me),false) AND COALESCE(app.is_verified_driver(f.owner_id),false);
 RETURN jsonb_build_object('id',f.id,'name',f.name,'can_propose',allowed,
 'own',CASE WHEN allowed THEN COALESCE((SELECT jsonb_agg(jsonb_build_object('id',s.id,'name',v.make||' '||v.model,'plate',v.plate) ORDER BY v.make,v.model,v.id) FROM app.fleet_vehicle_shares s JOIN app.vehicles v ON v.id=s.vehicle_id AND v.driver_id=me WHERE s.fleet_id=f.id AND s.driver_id=me AND s.revoked_at IS NULL),'[]'::jsonb) ELSE '[]'::jsonb END,
 'recipients',CASE WHEN allowed THEN COALESCE((SELECT jsonb_agg(jsonb_build_object('context',m.context_id,'name',d.company_name) ORDER BY d.company_name,m.context_id) FROM (SELECT f.owner_id AS driver_id,f.id AS context_id UNION ALL SELECT driver_id,id FROM app.fleet_members WHERE fleet_id=f.id AND removed_at IS NULL) m JOIN app.drivers d ON d.id=m.driver_id WHERE m.driver_id<>me AND d.status='verified'),'[]'::jsonb) ELSE '[]'::jsonb END,
 'proposals',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',p.id,'direction',CASE WHEN p.owner_id=me THEN 'sent' ELSE 'received' END,'vehicle',CASE WHEN app.fleet_use_scope(p) THEN v.make||' '||v.model ELSE NULL END,'peer',CASE WHEN app.fleet_use_scope(p) THEN d.company_name ELSE NULL END,
 'start',p.starts_at,'end',p.ends_at,'expires',p.expires_at,'status',CASE WHEN p.ended_at IS NOT NULL THEN 'ended' WHEN p.accepted_at IS NOT NULL AND p.ends_at<=now() THEN 'completed' WHEN p.accepted_at IS NULL AND p.expires_at<=now() THEN 'expired' WHEN NOT app.fleet_use_scope(p) THEN 'suspended' WHEN p.accepted_at IS NOT NULL THEN 'accepted' ELSE 'pending' END) ORDER BY (p.ended_at IS NULL AND p.ends_at>now() AND (p.accepted_at IS NOT NULL OR p.expires_at>now())) DESC,p.proposed_at DESC,p.starts_at DESC,p.id)
 FROM (SELECT * FROM app.fleet_vehicle_use_proposals WHERE fleet_id=f.id AND (owner_id=me OR recipient_id=me) ORDER BY (ended_at IS NULL AND ends_at>now() AND (accepted_at IS NOT NULL OR expires_at>now())) DESC,proposed_at DESC,starts_at DESC,id LIMIT 100) p LEFT JOIN app.vehicles v ON v.id=p.vehicle_key LEFT JOIN app.drivers d ON d.id=CASE WHEN p.owner_id=me THEN p.recipient_id ELSE p.owner_id END),'[]'::jsonb),
 'limited',(SELECT count(*)>100 FROM app.fleet_vehicle_use_proposals WHERE fleet_id=f.id AND (owner_id=me OR recipient_id=me)));
END $$;
REVOKE ALL ON FUNCTION app.fleet_use_scope(app.fleet_vehicle_use_proposals),app.fleet_use_agenda_conflict(uuid,timestamptz,timestamptz),app.propose_fleet_vehicle_use(uuid,uuid,uuid,uuid,timestamptz,timestamptz),app.accept_fleet_vehicle_use(uuid,uuid),app.end_fleet_vehicle_use(uuid,uuid),app.end_revoked_share_use(),app.end_removed_recipient_use(),app.fleet_use_directory(uuid) FROM PUBLIC,app_user;
GRANT EXECUTE ON FUNCTION app.propose_fleet_vehicle_use(uuid,uuid,uuid,uuid,timestamptz,timestamptz),app.accept_fleet_vehicle_use(uuid,uuid),app.end_fleet_vehicle_use(uuid,uuid),app.fleet_use_directory(uuid) TO app_user;
COMMIT;
