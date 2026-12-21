-- Présentation d’un devis dans le portail uniquement, sans envoi ni engagement.
BEGIN;
ALTER TABLE app.business_quote_drafts ADD COLUMN published_at timestamptz;
CREATE FUNCTION app.business_quote_keep_published()
RETURNS trigger LANGUAGE plpgsql SET search_path = app, pg_temp AS $$
BEGIN
  IF OLD.published_at IS NOT NULL AND NEW IS DISTINCT FROM OLD THEN
    RAISE EXCEPTION 'Devis présenté : modification interdite' USING ERRCODE='55000';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER business_quote_keep_published BEFORE UPDATE ON app.business_quote_drafts
  FOR EACH ROW EXECUTE FUNCTION app.business_quote_keep_published();

CREATE FUNCTION app.admin_publish_business_quote(p_org uuid, p_id uuid, p_version uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE ride app.business_ride_drafts%ROWTYPE; quote app.business_quote_drafts%ROWTYPE;
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE='42501'; END IF;
  SELECT d.* INTO ride FROM app.business_ride_drafts d
    WHERE d.org_id=p_org AND d.id=p_id AND d.ops_sent_at IS NOT NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Demande non transmise' USING ERRCODE='P0002'; END IF;
  SELECT q.* INTO quote FROM app.business_quote_drafts q WHERE q.org_id=p_org AND q.ride_id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Aucun devis' USING ERRCODE='P0002'; END IF;
  IF quote.version IS DISTINCT FROM p_version THEN
    RAISE EXCEPTION 'Le brouillon a changé' USING ERRCODE='40001';
  END IF;
  IF quote.published_at IS NOT NULL THEN RETURN; END IF;
  IF quote.expires_at_paris <= (clock_timestamp() AT TIME ZONE 'Europe/Paris')
     OR ride.pickup_at_paris <= (clock_timestamp() AT TIME ZONE 'Europe/Paris') THEN
    RAISE EXCEPTION 'Le devis a expiré' USING ERRCODE='22023';
  END IF;
  PERFORM 1 FROM app.business_cost_centers WHERE org_id=p_org AND id=ride.center_id AND archived_at IS NULL FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Centre actif requis' USING ERRCODE='22023'; END IF;
  UPDATE app.business_quote_drafts SET published_at=clock_timestamp() WHERE org_id=p_org AND ride_id=p_id;
  INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
    VALUES(app.current_user_id(),'business.quote_published','business_ride_drafts',p_id,
      jsonb_build_object('org_id',p_org));
END $$;

CREATE FUNCTION app.business_visible_quote(p_org uuid,p_id uuid)
RETURNS TABLE(amount_cents integer, expires text, expired boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT q.amount_cents,to_char(q.expires_at_paris,'YYYY-MM-DD"T"HH24:MI'),
    q.expires_at_paris <= (now() AT TIME ZONE 'Europe/Paris')
  FROM app.business_quote_drafts q
  WHERE q.org_id=p_org AND q.ride_id=p_id AND q.published_at IS NOT NULL
    AND EXISTS (SELECT 1 FROM app.business_members m
      WHERE m.org_id=q.org_id AND m.user_id=app.current_user_id() AND m.role='manager')
$$;
REVOKE ALL ON FUNCTION app.admin_publish_business_quote(uuid,uuid,uuid), app.business_visible_quote(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_publish_business_quote(uuid,uuid,uuid), app.business_visible_quote(uuid,uuid) TO app_user;

CREATE OR REPLACE FUNCTION app.admin_business_ops_queue()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE='42501'; END IF;
  RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id',d.id,'org',d.org_id,'company',o.name,'center',c.code,'pickup',d.pickup,'dropoff',d.dropoff,
    'date',to_char(d.pickup_at_paris,'YYYY-MM-DD"T"HH24:MI'),'passengers',d.passengers,
    'past',d.pickup_at_paris <= (now() AT TIME ZONE 'Europe/Paris'),'seen',d.ops_seen_at IS NOT NULL,
    'quote',CASE WHEN q.version IS NOT NULL THEN jsonb_build_object('amount',q.amount_cents,
      'expires',to_char(q.expires_at_paris,'YYYY-MM-DD"T"HH24:MI'),'version',q.version,'published',q.published_at IS NOT NULL) END
  ) ORDER BY d.ops_seen_at IS NOT NULL, d.pickup_at_paris <= (now() AT TIME ZONE 'Europe/Paris'), d.pickup_at_paris,d.ops_sent_at,d.id),'[]'::jsonb)
  FROM (
    SELECT id,org_id,center_id,pickup,dropoff,pickup_at_paris,passengers,ops_seen_at,ops_sent_at FROM app.business_ride_drafts
    WHERE ops_sent_at IS NOT NULL
    ORDER BY ops_seen_at IS NOT NULL, pickup_at_paris <= (now() AT TIME ZONE 'Europe/Paris'), pickup_at_paris,ops_sent_at,id LIMIT 51
  ) d JOIN app.business_orgs o ON o.id=d.org_id
    JOIN app.business_cost_centers c ON c.org_id=d.org_id AND c.id=d.center_id
    LEFT JOIN app.business_quote_drafts q ON q.org_id=d.org_id AND q.ride_id=d.id);
END $$;

COMMIT;
