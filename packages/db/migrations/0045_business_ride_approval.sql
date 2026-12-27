-- Validation interne seulement : ne crée ni course, ni notification, ni paiement.
BEGIN;
ALTER TABLE app.business_ride_drafts
  ADD COLUMN approval_state text NOT NULL DEFAULT 'draft'
    CHECK (approval_state IN ('draft','submitted','needs_changes','approved')),
  ADD COLUMN review_version uuid NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN review_note text CHECK (review_note IS NULL OR char_length(btrim(review_note)) BETWEEN 3 AND 240);
ALTER TABLE app.business_ride_drafts ADD CONSTRAINT business_review_note_state
  CHECK ((approval_state='needs_changes') = (review_note IS NOT NULL));

CREATE FUNCTION app.business_guard_ride_draft_edit()
RETURNS trigger LANGUAGE plpgsql SET search_path = app, pg_temp AS $$
BEGIN
  IF OLD.approval_state NOT IN ('draft','needs_changes') THEN
    RAISE EXCEPTION 'Brouillon verrouillé' USING ERRCODE='23514';
  END IF;
  NEW.review_version := gen_random_uuid();
  RETURN NEW;
END $$;
CREATE TRIGGER business_guard_ride_draft_edit
BEFORE UPDATE OF center_id,pickup_at_paris,pickup,dropoff,passengers ON app.business_ride_drafts
FOR EACH ROW EXECUTE FUNCTION app.business_guard_ride_draft_edit();

CREATE FUNCTION app.business_transition_ride_draft(p_org uuid, p_id uuid, p_version uuid, p_action text, p_note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE who uuid := app.current_user_id(); my_role text; item app.business_ride_drafts%ROWTYPE;
  next_state text; note text := NULL;
BEGIN
  IF p_action IS NULL OR p_action NOT IN ('submit','return','approve') THEN
    RAISE EXCEPTION 'Action inconnue' USING ERRCODE='22023';
  END IF;
  PERFORM 1 FROM app.business_orgs o WHERE o.id=p_org AND EXISTS (
    SELECT 1 FROM app.business_members m WHERE m.org_id=o.id AND m.user_id=who
  ) FOR KEY SHARE OF o;
  IF NOT FOUND THEN RAISE EXCEPTION 'Accès entreprise requis' USING ERRCODE='42501'; END IF;
  SELECT role INTO my_role FROM app.business_members WHERE org_id=p_org AND user_id=who FOR SHARE;
  IF NOT FOUND OR (p_action<>'submit' AND my_role<>'manager') THEN
    RAISE EXCEPTION 'Accès insuffisant' USING ERRCODE='42501';
  END IF;
  SELECT d.* INTO item FROM app.business_ride_drafts d WHERE d.org_id=p_org AND d.id=p_id
    AND (my_role='manager' OR d.created_by=who) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Brouillon introuvable' USING ERRCODE='P0002'; END IF;
  IF item.review_version IS DISTINCT FROM p_version THEN
    RAISE EXCEPTION 'La demande a changé' USING ERRCODE='40001';
  END IF;
  IF (p_action='submit' AND item.approval_state NOT IN ('draft','needs_changes'))
    OR (p_action<>'submit' AND item.approval_state<>'submitted') THEN
    RAISE EXCEPTION 'Action impossible dans cet état' USING ERRCODE='23514';
  END IF;
  IF p_action='return' THEN
    note := btrim(p_note);
    IF note IS NULL OR char_length(note) NOT BETWEEN 3 AND 240 THEN
      RAISE EXCEPTION 'Précise les corrections attendues' USING ERRCODE='22023';
    END IF;
    next_state := 'needs_changes';
  ELSE
    IF item.pickup_at_paris <= (now() AT TIME ZONE 'Europe/Paris') THEN
      RAISE EXCEPTION 'Le départ doit être futur' USING ERRCODE='22023', DETAIL='pickup';
    END IF;
    PERFORM 1 FROM app.business_cost_centers WHERE org_id=p_org AND id=item.center_id AND archived_at IS NULL FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Centre actif requis' USING ERRCODE='22023', DETAIL='cost_center'; END IF;
    next_state := CASE WHEN p_action='submit' THEN 'submitted' ELSE 'approved' END;
  END IF;
  UPDATE app.business_ride_drafts SET approval_state=next_state, review_note=note,
    review_version=gen_random_uuid(), updated_at=now() WHERE org_id=p_org AND id=p_id;
  INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
    VALUES(who,'business.ride_review_' || next_state,'business_ride_drafts',p_id,jsonb_build_object('org_id',p_org));
END $$;
REVOKE ALL ON FUNCTION app.business_guard_ride_draft_edit(), app.business_transition_ride_draft(uuid,uuid,uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.business_transition_ride_draft(uuid,uuid,uuid,text,text) TO app_user;
COMMIT;
