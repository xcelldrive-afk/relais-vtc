-- Comptes entreprises : XCELL est prévenue quand une société transmet une demande, répond à un devis ou indique le voyageur attendu.
BEGIN;

CREATE FUNCTION app.notify_admins_business(p_org uuid, p_id uuid, p_title text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$
  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  SELECT a.id, 'account_update', p_title, o.name || ' · départ le ' || app.fmt_paris(d.pickup_at_paris AT TIME ZONE 'Europe/Paris'), '/admin/demandes-entreprises'
  FROM app.business_ride_drafts d JOIN app.business_orgs o ON o.id = d.org_id CROSS JOIN app.profiles a
  WHERE d.org_id = p_org AND d.id = p_id AND a.role = 'admin'
$$;

CREATE FUNCTION app.business_draft_alerts() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF OLD.ops_sent_at IS NULL AND NEW.ops_sent_at IS NOT NULL THEN
    PERFORM app.notify_admins_business(NEW.org_id, NEW.id, 'Entreprise : nouvelle demande');
  ELSIF OLD.traveller_name IS NULL AND NEW.traveller_name IS NOT NULL
    AND EXISTS (SELECT 1 FROM app.business_quote_responses r WHERE r.org_id = NEW.org_id AND r.ride_id = NEW.id AND r.response = 'proceed') THEN
    -- Le devis est accepté et seul le nom manquait : la course peut être créée.
    PERFORM app.notify_admins_business(NEW.org_id, NEW.id, 'Entreprise : voyageur indiqué');
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER business_draft_alerts AFTER UPDATE OF ops_sent_at, traveller_name ON app.business_ride_drafts FOR EACH ROW EXECUTE FUNCTION app.business_draft_alerts();

CREATE FUNCTION app.business_response_alerts() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  PERFORM app.notify_admins_business(NEW.org_id, NEW.ride_id, CASE WHEN NEW.response = 'proceed' THEN 'Entreprise : devis accepté' ELSE 'Entreprise : devis décliné' END);
  RETURN NULL;
END $$;
CREATE TRIGGER business_response_alerts AFTER INSERT ON app.business_quote_responses FOR EACH ROW EXECUTE FUNCTION app.business_response_alerts();

-- Ce qui attend XCELL : demandes à chiffrer et devis acceptés sans course, départ à venir.
CREATE FUNCTION app.admin_business_pending() RETURNS integer
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  RETURN (SELECT count(*) FROM app.business_ride_drafts d
    LEFT JOIN app.business_quote_drafts q ON q.org_id = d.org_id AND q.ride_id = d.id
    LEFT JOIN app.business_quote_responses r ON r.org_id = d.org_id AND r.ride_id = d.id
    WHERE d.ops_sent_at IS NOT NULL AND d.pickup_at_paris > (now() AT TIME ZONE 'Europe/Paris')
      AND (q.published_at IS NULL OR r.response = 'proceed')
      AND NOT EXISTS (SELECT 1 FROM app.business_bookings l WHERE l.org_id = d.org_id AND l.ride_id = d.id));
END $$;

-- Ces alertes sonnent aussi sur le téléphone, comme le changement de voyageur pour le chauffeur.
CREATE OR REPLACE FUNCTION app.claim_push_batch(p_limit int DEFAULT 200)
RETURNS TABLE (kind app.notification_kind, title text, body text, link text, share_id uuid, endpoint text, p256dh text, auth text)
LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$
  WITH picked AS (
    SELECT n.id FROM app.notifications n
    WHERE n.pushed_at IS NULL AND n.read_at IS NULL
      AND (n.kind IN ('new_offer', 'offer_accepted', 'booking_request', 'quote_accepted')
           OR (n.kind = 'ride_status' AND n.title IN ('Course annulée', 'Course annulée par le client', 'Client en retard', 'Heure modifiée', 'Course à terminer', 'Voyageur modifié'))
           OR (n.kind = 'account_update' AND (n.title LIKE 'Demande passager : %' OR n.title LIKE 'Entreprise : %')))
      AND n.created_at > now() - interval '10 minutes'
      AND EXISTS (SELECT 1 FROM app.push_subscriptions s WHERE s.driver_id = n.recipient_id)
    ORDER BY n.id LIMIT least(greatest(p_limit, 1), 500) FOR UPDATE SKIP LOCKED
  ), claimed AS (
    UPDATE app.notifications n SET pushed_at = now() FROM picked WHERE n.id = picked.id RETURNING n.*
  )
  SELECT c.kind, c.title, c.body, c.link, c.share_id, s.endpoint, s.p256dh, s.auth
  FROM claimed c JOIN app.push_subscriptions s ON s.driver_id = c.recipient_id
$$;

REVOKE ALL ON FUNCTION app.notify_admins_business(uuid, uuid, text), app.business_draft_alerts(), app.business_response_alerts() FROM PUBLIC, app_user;
REVOKE ALL ON FUNCTION app.admin_business_pending() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_business_pending() TO app_user;

COMMIT;
