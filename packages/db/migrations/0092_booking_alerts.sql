-- Alertes de réservation : le téléphone du chauffeur sonne pour une demande directe, et des e-mails partent au chauffeur et au client.
-- La file ne contient aucun texte ni adresse : tout est relu au moment de l'envoi. Rien ne part sans clé Brevo côté serveur.
BEGIN;

-- 1. Notifications du téléphone : aussi pour une demande directe, un devis accepté, une annulation, un retard ou un nouvel horaire.
CREATE OR REPLACE FUNCTION app.claim_push_batch(p_limit int DEFAULT 200)
RETURNS TABLE (kind app.notification_kind, title text, body text, link text, share_id uuid, endpoint text, p256dh text, auth text)
LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$
  WITH picked AS (
    SELECT n.id FROM app.notifications n
    WHERE n.pushed_at IS NULL AND n.read_at IS NULL
      AND (n.kind IN ('new_offer', 'offer_accepted', 'booking_request', 'quote_accepted')
           OR (n.kind = 'ride_status' AND n.title IN ('Course annulée', 'Course annulée par le client', 'Client en retard', 'Heure modifiée'))
           OR (n.kind = 'account_update' AND n.title LIKE 'Demande passager : %'))
      AND n.created_at > now() - interval '10 minutes'
      AND EXISTS (SELECT 1 FROM app.push_subscriptions s WHERE s.driver_id = n.recipient_id)
    ORDER BY n.id LIMIT least(greatest(p_limit, 1), 500) FOR UPDATE SKIP LOCKED
  ), claimed AS (
    UPDATE app.notifications n SET pushed_at = now() FROM picked WHERE n.id = picked.id RETURNING n.*
  )
  SELECT c.kind, c.title, c.body, c.link, c.share_id, s.endpoint, s.p256dh, s.auth
  FROM claimed c JOIN app.push_subscriptions s ON s.driver_id = c.recipient_id
$$;

-- 2. E-mails. Le chauffeur peut les couper dans ses notifications.
ALTER TABLE app.drivers ADD COLUMN email_alerts boolean NOT NULL DEFAULT true;
GRANT UPDATE (email_alerts) ON app.drivers TO app_user;

CREATE TABLE app.email_queue (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id uuid NOT NULL REFERENCES app.bookings(id) ON DELETE CASCADE,
  kind       text NOT NULL CHECK (kind IN ('driver_request', 'driver_cancelled', 'client_received', 'client_confirmed', 'client_cancelled', 'client_rescheduled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz,
  attempts   smallint NOT NULL DEFAULT 0,
  sent_at    timestamptz
);
CREATE INDEX email_queue_waiting ON app.email_queue (id) WHERE sent_at IS NULL;
CREATE INDEX ON app.email_queue (booking_id);
ALTER TABLE app.email_queue ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.email_queue FROM PUBLIC, app_user;

-- Réservations faites par un client en ligne seulement : une course saisie par le chauffeur n'envoie rien toute seule.
CREATE FUNCTION app.queue_booking_emails() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  kinds text[] := '{}';
BEGIN
  IF NEW.channel IS NULL OR NEW.source NOT IN ('own', 'public') THEN RETURN NULL; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'draft' THEN kinds := ARRAY['driver_request', 'client_received']; END IF;
  ELSE
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF NEW.status = 'confirmed' AND OLD.status IN ('draft', 'quoted') THEN kinds := kinds || 'client_confirmed'::text;
      ELSIF NEW.status = 'cancelled' THEN
        kinds := kinds || CASE WHEN current_setting('app.cancelled_by', true) = 'client' THEN 'driver_cancelled' ELSE 'client_cancelled' END;
      END IF;
    ELSIF NEW.pickup_at IS DISTINCT FROM OLD.pickup_at AND NEW.status IN ('confirmed', 'accepted') THEN
      kinds := kinds || 'client_rescheduled'::text;
    END IF;
  END IF;
  -- Un message pas encore parti est remplacé par le plus récent du même type.
  DELETE FROM app.email_queue WHERE booking_id = NEW.id AND kind = ANY (kinds) AND sent_at IS NULL;
  INSERT INTO app.email_queue (booking_id, kind) SELECT NEW.id, unnest(kinds);
  RETURN NULL;
END $$;
CREATE TRIGGER queue_booking_emails AFTER INSERT OR UPDATE OF status, pickup_at ON app.bookings
  FOR EACH ROW EXECUTE FUNCTION app.queue_booking_emails();

-- Serveur seulement : réserve les messages à envoyer. Un échec est repris après 5 minutes, trois essais, 24 h au plus.
-- Un message dépassé (demande déjà traitée, course annulée ou passée) ou sans destinataire est retiré sans partir.
CREATE FUNCTION app.claim_email_batch(p_limit int DEFAULT 50)
RETURNS TABLE (id bigint, kind text, to_email text, to_name text, company text, reference text, booking_id uuid, tracking_token text,
               pickup_at timestamptz, pickup_address text, dropoff_address text, total_cents bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
#variable_conflict use_column
BEGIN
  DELETE FROM app.email_queue q WHERE q.created_at < now() - interval '30 days';
  DELETE FROM app.email_queue q USING app.bookings b
  WHERE b.id = q.booking_id AND q.sent_at IS NULL AND (
    b.pickup_at < now() OR q.created_at < now() - interval '24 hours'
    OR (q.kind IN ('driver_request', 'client_received') AND b.status NOT IN ('draft', 'quoted'))
    OR (q.kind IN ('client_confirmed', 'client_rescheduled') AND b.status NOT IN ('confirmed', 'accepted'))
    OR (q.kind LIKE 'driver%' AND NOT EXISTS (SELECT 1 FROM app.drivers d JOIN app.profiles p ON p.id = d.id WHERE d.id = b.owner_driver_id AND d.email_alerts AND p.email LIKE '%_@_%'))
    OR (q.kind LIKE 'client%' AND NOT EXISTS (SELECT 1 FROM app.clients c WHERE c.id = b.client_id AND c.email LIKE '%_@_%')));
  RETURN QUERY
  WITH picked AS (
    SELECT q.id FROM app.email_queue q
    WHERE q.sent_at IS NULL AND q.attempts < 3 AND (q.claimed_at IS NULL OR q.claimed_at < now() - interval '5 minutes')
    ORDER BY q.id LIMIT least(greatest(p_limit, 1), 100) FOR UPDATE SKIP LOCKED
  ), claimed AS (
    UPDATE app.email_queue q SET claimed_at = now(), attempts = q.attempts + 1 FROM picked WHERE q.id = picked.id RETURNING q.id, q.kind, q.booking_id
  )
  SELECT q.id, q.kind, CASE WHEN q.kind LIKE 'driver%' THEN p.email ELSE c.email END, CASE WHEN q.kind LIKE 'driver%' THEN p.display_name ELSE c.full_name END,
         d.company_name, b.reference, b.id, b.tracking_token, b.pickup_at,
         -- L'e-mail du chauffeur ne porte jamais les adresses du client.
         CASE WHEN q.kind LIKE 'client%' THEN b.pickup_address END, CASE WHEN q.kind LIKE 'client%' THEN b.dropoff_address END, pv.total_cents
  FROM claimed q JOIN app.bookings b ON b.id = q.booking_id JOIN app.drivers d ON d.id = b.owner_driver_id JOIN app.profiles p ON p.id = d.id
  LEFT JOIN app.clients c ON c.id = b.client_id LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
  ORDER BY q.id;
END $$;

CREATE FUNCTION app.email_sent(p_id bigint) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$
  UPDATE app.email_queue SET sent_at = now() WHERE id = p_id
$$;
REVOKE ALL ON FUNCTION app.claim_email_batch(int), app.email_sent(bigint), app.queue_booking_emails() FROM PUBLIC, app_user;

COMMIT;
