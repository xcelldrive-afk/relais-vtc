-- Brouillons internes : aucune course, affectation, notification ou opération de paiement.
BEGIN;
CREATE TABLE app.business_ride_drafts (
  org_id uuid NOT NULL REFERENCES app.business_orgs(id) ON DELETE CASCADE,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  center_id uuid NOT NULL,
  created_by uuid NOT NULL,
  pickup_at_paris timestamp NOT NULL,
  pickup text NOT NULL CHECK (char_length(btrim(pickup)) BETWEEN 3 AND 200),
  dropoff text NOT NULL CHECK (char_length(btrim(dropoff)) BETWEEN 3 AND 200),
  passengers integer NOT NULL CHECK (passengers BETWEEN 1 AND 8),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(org_id,id),
  FOREIGN KEY(org_id,center_id) REFERENCES app.business_cost_centers(org_id,id)
);
CREATE INDEX business_drafts_recent_idx ON app.business_ride_drafts(org_id,updated_at DESC,id);
ALTER TABLE app.business_ride_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY draft_members ON app.business_ride_drafts FOR SELECT TO app_user USING (
  EXISTS (SELECT 1 FROM app.business_members m WHERE m.org_id=business_ride_drafts.org_id
    AND m.user_id=app.current_user_id()
    AND (m.role='manager' OR business_ride_drafts.created_by=m.user_id))
);
GRANT SELECT ON app.business_ride_drafts TO app_user;

CREATE FUNCTION app.business_save_ride_draft(p_org uuid, p_id uuid, p_center uuid,
  p_pickup_at timestamp, p_pickup text, p_dropoff text, p_passengers integer)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE who uuid := app.current_user_id(); my_role text; saved_id uuid;
BEGIN
  -- Même ordre de verrouillage que les changements de rattachement et de centre.
  PERFORM 1 FROM app.business_orgs o WHERE o.id=p_org AND EXISTS (
    SELECT 1 FROM app.business_members m WHERE m.org_id=o.id AND m.user_id=who
  ) FOR KEY SHARE OF o;
  IF NOT FOUND THEN RAISE EXCEPTION 'Accès entreprise requis' USING ERRCODE='42501'; END IF;
  SELECT role INTO my_role FROM app.business_members WHERE org_id=p_org AND user_id=who FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Accès entreprise requis' USING ERRCODE='42501'; END IF;
  IF p_id IS NOT NULL THEN
    PERFORM 1 FROM app.business_ride_drafts d WHERE d.org_id=p_org AND d.id=p_id
      AND (my_role='manager' OR d.created_by=who) FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Brouillon introuvable' USING ERRCODE='P0002'; END IF;
  END IF;
  IF p_pickup_at IS NULL OR NOT isfinite(p_pickup_at) OR p_pickup_at <= (now() AT TIME ZONE 'Europe/Paris')
    OR p_pickup_at > (now() AT TIME ZONE 'Europe/Paris') + interval '1 year'
    OR (p_pickup_at AT TIME ZONE 'Europe/Paris' AT TIME ZONE 'Europe/Paris') <> p_pickup_at
    OR p_pickup IS NULL OR char_length(btrim(p_pickup)) NOT BETWEEN 3 AND 200
    OR p_dropoff IS NULL OR char_length(btrim(p_dropoff)) NOT BETWEEN 3 AND 200
    OR p_passengers IS NULL OR p_passengers NOT BETWEEN 1 AND 8 THEN
    RAISE EXCEPTION 'Vérifie le départ, les adresses et le nombre de passagers' USING ERRCODE='22023';
  END IF;
  PERFORM 1 FROM app.business_cost_centers WHERE org_id=p_org AND id=p_center AND archived_at IS NULL FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Centre actif requis' USING ERRCODE='22023', DETAIL='cost_center'; END IF;
  IF p_id IS NULL THEN
    INSERT INTO app.business_ride_drafts(org_id,center_id,created_by,pickup_at_paris,pickup,dropoff,passengers)
      VALUES(p_org,p_center,who,p_pickup_at,btrim(p_pickup),btrim(p_dropoff),p_passengers)
      RETURNING id INTO saved_id;
  ELSE
    UPDATE app.business_ride_drafts SET center_id=p_center,pickup_at_paris=p_pickup_at,
      pickup=btrim(p_pickup),dropoff=btrim(p_dropoff),passengers=p_passengers,updated_at=now()
      WHERE org_id=p_org AND id=p_id RETURNING id INTO saved_id;
  END IF;
  INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
    VALUES(who,CASE WHEN p_id IS NULL THEN 'business.ride_draft_created' ELSE 'business.ride_draft_updated' END,
      'business_ride_drafts',saved_id,jsonb_build_object('org_id',p_org));
  RETURN saved_id;
END $$;
REVOKE ALL ON FUNCTION app.business_save_ride_draft(uuid,uuid,uuid,timestamp,text,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.business_save_ride_draft(uuid,uuid,uuid,timestamp,text,text,integer) TO app_user;
COMMIT;
