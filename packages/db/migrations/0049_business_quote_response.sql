-- Réponse non contraignante, sans création d’une course ou d’un paiement.
BEGIN;
CREATE TABLE app.business_quote_responses (
  org_id uuid NOT NULL,
  ride_id uuid NOT NULL,
  response text NOT NULL CHECK (response IN ('proceed','decline')),
  PRIMARY KEY(org_id,ride_id),
  FOREIGN KEY(org_id,ride_id) REFERENCES app.business_quote_drafts(org_id,ride_id) ON DELETE CASCADE
);
ALTER TABLE app.business_quote_responses ENABLE ROW LEVEL SECURITY;
CREATE POLICY quote_response_managers ON app.business_quote_responses FOR SELECT TO app_user
  USING (EXISTS (SELECT 1 FROM app.business_members m WHERE m.org_id=business_quote_responses.org_id
    AND m.user_id=app.current_user_id() AND m.role='manager'));
GRANT SELECT ON app.business_quote_responses TO app_user;

CREATE FUNCTION app.business_respond_quote(p_org uuid,p_id uuid,p_response text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE who uuid := app.current_user_id(); ride app.business_ride_drafts%ROWTYPE;
  previous text; expiry timestamp;
BEGIN
  IF p_response IS NULL OR p_response NOT IN ('proceed','decline') THEN
    RAISE EXCEPTION 'Réponse non valide' USING ERRCODE='22023';
  END IF;
  PERFORM 1 FROM app.business_orgs o WHERE o.id=p_org AND EXISTS (
    SELECT 1 FROM app.business_members m WHERE m.org_id=o.id AND m.user_id=who AND m.role='manager'
  ) FOR KEY SHARE OF o;
  IF NOT FOUND THEN RAISE EXCEPTION 'Réservé aux référents' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM app.business_members WHERE org_id=p_org AND user_id=who AND role='manager' FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Réservé aux référents' USING ERRCODE='42501'; END IF;
  SELECT d.* INTO ride FROM app.business_ride_drafts d
    WHERE d.org_id=p_org AND d.id=p_id AND d.ops_sent_at IS NOT NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Demande non transmise' USING ERRCODE='P0002'; END IF;
  SELECT response INTO previous FROM app.business_quote_responses WHERE org_id=p_org AND ride_id=p_id;
  IF FOUND THEN
    IF previous=p_response THEN RETURN; END IF;
    RAISE EXCEPTION 'Réponse déjà enregistrée' USING ERRCODE='40001';
  END IF;
  SELECT expires_at_paris INTO expiry FROM app.business_quote_drafts
    WHERE org_id=p_org AND ride_id=p_id AND published_at IS NOT NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Aucun devis présenté' USING ERRCODE='P0002'; END IF;
  PERFORM 1 FROM app.business_cost_centers WHERE org_id=p_org AND id=ride.center_id AND archived_at IS NULL FOR SHARE;
  IF NOT FOUND OR LEAST(expiry,ride.pickup_at_paris) <= (clock_timestamp() AT TIME ZONE 'Europe/Paris') THEN
    RAISE EXCEPTION 'Devis expiré ou centre de coûts archivé' USING ERRCODE='22023';
  END IF;
  INSERT INTO app.business_quote_responses(org_id,ride_id,response) VALUES(p_org,p_id,p_response);
  INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
    VALUES(who,'business.quote_responded','business_ride_drafts',p_id,jsonb_build_object('org_id',p_org,'response',p_response));
END $$;
REVOKE ALL ON FUNCTION app.business_respond_quote(uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.business_respond_quote(uuid,uuid,text) TO app_user;

CREATE OR REPLACE FUNCTION app.admin_business_ops_queue()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE='42501'; END IF;
  RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id',d.id,'org',d.org_id,'company',o.name,'center',c.code,'pickup',d.pickup,'dropoff',d.dropoff,
    'date',to_char(d.pickup_at_paris,'YYYY-MM-DD"T"HH24:MI'),'passengers',d.passengers,
    'past',d.pickup_at_paris <= (now() AT TIME ZONE 'Europe/Paris'),'seen',d.ops_seen_at IS NOT NULL,
    'quote',CASE WHEN q.version IS NOT NULL THEN jsonb_build_object('amount',q.amount_cents,
      'expires',to_char(q.expires_at_paris,'YYYY-MM-DD"T"HH24:MI'),'version',q.version,'published',q.published_at IS NOT NULL,'response',r.response) END
  ) ORDER BY d.ops_seen_at IS NOT NULL, d.pickup_at_paris <= (now() AT TIME ZONE 'Europe/Paris'), d.pickup_at_paris,d.ops_sent_at,d.id),'[]'::jsonb)
  FROM (
    SELECT id,org_id,center_id,pickup,dropoff,pickup_at_paris,passengers,ops_seen_at,ops_sent_at FROM app.business_ride_drafts
    WHERE ops_sent_at IS NOT NULL
    ORDER BY ops_seen_at IS NOT NULL, pickup_at_paris <= (now() AT TIME ZONE 'Europe/Paris'), pickup_at_paris,ops_sent_at,id LIMIT 51
  ) d JOIN app.business_orgs o ON o.id=d.org_id
    JOIN app.business_cost_centers c ON c.org_id=d.org_id AND c.id=d.center_id
    LEFT JOIN app.business_quote_drafts q ON q.org_id=d.org_id AND q.ride_id=d.id
    LEFT JOIN app.business_quote_responses r ON r.org_id=d.org_id AND r.ride_id=d.id);
END $$;

COMMIT;
