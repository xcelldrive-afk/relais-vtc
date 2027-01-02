-- La file administrative ne crée aucune réservation, affectation ou notification.
BEGIN;
ALTER TABLE app.business_ride_drafts ADD COLUMN ops_sent_at timestamptz, ADD COLUMN ops_seen_at timestamptz;
ALTER TABLE app.business_ride_drafts ADD CONSTRAINT business_ops_sent_approved
  CHECK (ops_sent_at IS NULL OR approval_state='approved'),
  ADD CONSTRAINT business_ops_seen_after_sent
  CHECK (ops_seen_at IS NULL OR (ops_sent_at IS NOT NULL AND ops_seen_at>=ops_sent_at));
CREATE INDEX business_ops_sent_idx ON app.business_ride_drafts(ops_seen_at,pickup_at_paris,ops_sent_at) WHERE ops_sent_at IS NOT NULL;

CREATE FUNCTION app.business_send_to_ops(p_org uuid, p_id uuid, p_version uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE who uuid := app.current_user_id(); item app.business_ride_drafts%ROWTYPE;
BEGIN
  PERFORM 1 FROM app.business_orgs o WHERE o.id=p_org AND EXISTS (
    SELECT 1 FROM app.business_members m WHERE m.org_id=o.id AND m.user_id=who AND m.role='manager'
  ) FOR KEY SHARE OF o;
  IF NOT FOUND THEN RAISE EXCEPTION 'Accès insuffisant' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM app.business_members WHERE org_id=p_org AND user_id=who AND role='manager' FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Accès insuffisant' USING ERRCODE='42501'; END IF;
  SELECT d.* INTO item FROM app.business_ride_drafts d WHERE d.org_id=p_org AND d.id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Demande introuvable' USING ERRCODE='P0002'; END IF;
  IF item.review_version IS DISTINCT FROM p_version THEN RAISE EXCEPTION 'La demande a changé' USING ERRCODE='40001'; END IF;
  IF item.approval_state<>'approved' THEN RAISE EXCEPTION 'Validation interne requise' USING ERRCODE='23514'; END IF;
  IF item.ops_sent_at IS NOT NULL THEN RETURN; END IF;
  IF item.pickup_at_paris <= (now() AT TIME ZONE 'Europe/Paris') THEN
    RAISE EXCEPTION 'Le départ doit être futur' USING ERRCODE='22023', DETAIL='pickup';
  END IF;
  PERFORM 1 FROM app.business_cost_centers WHERE org_id=p_org AND id=item.center_id AND archived_at IS NULL FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Centre actif requis' USING ERRCODE='22023', DETAIL='cost_center'; END IF;
  UPDATE app.business_ride_drafts SET ops_sent_at=now(),updated_at=now() WHERE org_id=p_org AND id=p_id;
  INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
    VALUES(who,'business.ride_sent_to_ops','business_ride_drafts',p_id,jsonb_build_object('org_id',p_org));
END $$;

CREATE FUNCTION app.admin_business_ops_queue()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE='42501'; END IF;
  RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id',d.id,'org',d.org_id,'company',o.name,'center',c.code,'pickup',d.pickup,'dropoff',d.dropoff,
    'date',to_char(d.pickup_at_paris,'YYYY-MM-DD"T"HH24:MI'),'passengers',d.passengers,
    'past',d.pickup_at_paris <= (now() AT TIME ZONE 'Europe/Paris'),'seen',d.ops_seen_at IS NOT NULL
  ) ORDER BY d.ops_seen_at IS NOT NULL, d.pickup_at_paris <= (now() AT TIME ZONE 'Europe/Paris'), d.pickup_at_paris,d.ops_sent_at,d.id),'[]'::jsonb)
  FROM (
    SELECT id,org_id,center_id,pickup,dropoff,pickup_at_paris,passengers,ops_seen_at,ops_sent_at FROM app.business_ride_drafts
    WHERE ops_sent_at IS NOT NULL
    ORDER BY ops_seen_at IS NOT NULL, pickup_at_paris <= (now() AT TIME ZONE 'Europe/Paris'), pickup_at_paris,ops_sent_at,id LIMIT 51
  ) d JOIN app.business_orgs o ON o.id=d.org_id
    JOIN app.business_cost_centers c ON c.org_id=d.org_id AND c.id=d.center_id);
END $$;

CREATE FUNCTION app.admin_see_business_ops_request(p_org uuid, p_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE='42501'; END IF;
  UPDATE app.business_ride_drafts SET ops_seen_at=greatest(now(),ops_sent_at)
    WHERE org_id=p_org AND id=p_id AND ops_sent_at IS NOT NULL AND ops_seen_at IS NULL;
  IF NOT FOUND THEN
    IF EXISTS (SELECT 1 FROM app.business_ride_drafts WHERE org_id=p_org AND id=p_id AND ops_seen_at IS NOT NULL) THEN RETURN; END IF;
    RAISE EXCEPTION 'Demande non transmise' USING ERRCODE='P0002';
  END IF;
  INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
    VALUES(app.current_user_id(),'business.ride_seen_by_ops','business_ride_drafts',p_id,jsonb_build_object('org_id',p_org));
END $$;
REVOKE ALL ON FUNCTION app.business_send_to_ops(uuid,uuid,uuid), app.admin_business_ops_queue(), app.admin_see_business_ops_request(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.business_send_to_ops(uuid,uuid,uuid), app.admin_business_ops_queue(), app.admin_see_business_ops_request(uuid,uuid) TO app_user;
COMMIT;
