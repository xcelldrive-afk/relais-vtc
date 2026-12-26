-- Devis interne seulement : aucune transmission, confirmation ou réservation.
BEGIN;
CREATE TABLE app.business_quote_drafts (
  org_id uuid NOT NULL,
  ride_id uuid NOT NULL,
  amount_cents integer NOT NULL CHECK (amount_cents BETWEEN 1 AND 10000000),
  expires_at_paris timestamp NOT NULL CHECK (isfinite(expires_at_paris)),
  version uuid NOT NULL DEFAULT gen_random_uuid(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(org_id,ride_id),
  FOREIGN KEY(org_id,ride_id) REFERENCES app.business_ride_drafts(org_id,id) ON DELETE CASCADE
);
ALTER TABLE app.business_quote_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.business_quote_drafts FROM PUBLIC, app_user;

CREATE FUNCTION app.admin_save_business_quote(p_org uuid, p_id uuid, p_version uuid,
  p_amount integer, p_expires timestamp)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE ride app.business_ride_drafts%ROWTYPE; old_version uuid; local_now timestamp;
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE='42501'; END IF;
  SELECT d.* INTO ride FROM app.business_ride_drafts d
    WHERE d.org_id=p_org AND d.id=p_id AND d.ops_sent_at IS NOT NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Demande non transmise' USING ERRCODE='P0002'; END IF;
  SELECT version INTO old_version FROM app.business_quote_drafts WHERE org_id=p_org AND ride_id=p_id;
  IF old_version IS DISTINCT FROM p_version THEN
    RAISE EXCEPTION 'Le brouillon a changé' USING ERRCODE='40001';
  END IF;
  local_now := clock_timestamp() AT TIME ZONE 'Europe/Paris';
  IF p_amount IS NULL OR p_amount NOT BETWEEN 1 AND 10000000
    OR p_expires IS NULL OR NOT isfinite(p_expires) OR p_expires <= local_now
    OR p_expires >= ride.pickup_at_paris
    OR (p_expires AT TIME ZONE 'Europe/Paris' AT TIME ZONE 'Europe/Paris') <> p_expires THEN
    RAISE EXCEPTION 'Montant ou échéance invalide' USING ERRCODE='22023';
  END IF;
  INSERT INTO app.business_quote_drafts(org_id,ride_id,amount_cents,expires_at_paris)
    VALUES(p_org,p_id,p_amount,p_expires)
    ON CONFLICT(org_id,ride_id) DO UPDATE SET amount_cents=excluded.amount_cents,
      expires_at_paris=excluded.expires_at_paris,version=excluded.version,updated_at=now();
  INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
    VALUES(app.current_user_id(),'business.quote_draft_saved','business_ride_drafts',p_id,
      jsonb_build_object('org_id',p_org));
END $$;
REVOKE ALL ON FUNCTION app.admin_save_business_quote(uuid,uuid,uuid,integer,timestamp) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_save_business_quote(uuid,uuid,uuid,integer,timestamp) TO app_user;

CREATE OR REPLACE FUNCTION app.admin_business_ops_queue()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE='42501'; END IF;
  RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id',d.id,'org',d.org_id,'company',o.name,'center',c.code,'pickup',d.pickup,'dropoff',d.dropoff,
    'date',to_char(d.pickup_at_paris,'YYYY-MM-DD"T"HH24:MI'),'passengers',d.passengers,
    'past',d.pickup_at_paris <= (now() AT TIME ZONE 'Europe/Paris'),'seen',d.ops_seen_at IS NOT NULL,
    'quote',CASE WHEN q.version IS NOT NULL THEN jsonb_build_object('amount',q.amount_cents,
      'expires',to_char(q.expires_at_paris,'YYYY-MM-DD"T"HH24:MI'),'version',q.version) END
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
