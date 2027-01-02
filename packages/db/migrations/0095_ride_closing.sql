-- Fin de course : rappel au chauffeur qui a oublié de terminer, et facture remise au client sur sa page de suivi.
BEGIN;

-- 1. Course oubliée : client à bord depuis plus longtemps que le trajet prévu (1 h si inconnu), plus une heure de marge.
CREATE FUNCTION app.ride_left_open_since(b app.bookings, p_now timestamptz DEFAULT now()) RETURNS timestamptz
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT x.boarded FROM (
    SELECT max(e.at) AS boarded FROM app.booking_status_events e WHERE e.booking_id = b.id AND e.to_status = 'on_board'
  ) x LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
  WHERE b.status = 'on_board' AND x.boarded + COALESCE(pv.duration_s, 3600) * interval '1 second' + interval '1 hour' <= p_now
$$;

-- Pour l'accueil du chauffeur qui roule.
CREATE FUNCTION app.my_rides_left_open() RETURNS TABLE (id uuid, reference text, boarded_at timestamptz, pickup_address text, dropoff_address text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT b.id, b.reference, x.since, b.pickup_address, b.dropoff_address
  FROM app.bookings b CROSS JOIN LATERAL (SELECT app.ride_left_open_since(b) AS since) x
  WHERE b.assigned_driver_id = app.current_user_id() AND b.status = 'on_board' AND x.since IS NOT NULL
  ORDER BY x.since LIMIT 5
$$;

-- Un seul rappel par course.
CREATE TABLE app.ride_reminders (booking_id uuid PRIMARY KEY REFERENCES app.bookings(id) ON DELETE CASCADE, at timestamptz NOT NULL DEFAULT now());
ALTER TABLE app.ride_reminders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.ride_reminders FROM PUBLIC, app_user;

CREATE FUNCTION app.remind_open_rides(p_now timestamptz DEFAULT now()) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  b app.bookings;
  n int := 0;
BEGIN
  FOR b IN SELECT * FROM app.bookings x WHERE x.status = 'on_board' AND x.assigned_driver_id IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM app.ride_reminders r WHERE r.booking_id = x.id) ORDER BY x.pickup_at LIMIT 200 FOR UPDATE SKIP LOCKED LOOP
    CONTINUE WHEN app.ride_left_open_since(b, p_now) IS NULL;
    INSERT INTO app.ride_reminders (booking_id, at) VALUES (b.id, p_now) ON CONFLICT DO NOTHING;
    IF FOUND THEN
      INSERT INTO app.notifications (recipient_id, kind, title, body, link)
      VALUES (b.assigned_driver_id, 'ride_status', 'Course à terminer', 'Course du ' || app.fmt_paris(b.pickup_at) || ' · termine-la pour créer la facture', '/espace/courses/' || b.id);
      n := n + 1;
    END IF;
  END LOOP;
  RETURN n;
END $$;

-- 2. Facture du client. Remise seulement si la société du chauffeur est complète : jamais une facture avec des trous.
CREATE FUNCTION app.seller_ready(p_driver uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT COALESCE(s->>'address' IS NOT NULL AND s->>'siret' IS NOT NULL AND s->>'vatRegime' IS NOT NULL AND (s->>'vatRegime' = 'franchise' OR s->>'vatNumber' IS NOT NULL)
    AND s->>'legalForm' IS NOT NULL AND CASE WHEN s->>'legalForm' = 'EI' THEN s->>'ownerName' IS NOT NULL ELSE s->>'capital' IS NOT NULL END, false)
  FROM (SELECT app.seller_card(p_driver) AS s) x
$$;

-- La facture émise par celui qui détient le client, jamais la sous-traitance entre chauffeurs. Plateformes et assistance ont leur propre circuit.
CREATE FUNCTION app.client_invoice_id(b app.bookings) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT d.id FROM app.documents d
  WHERE d.booking_id = b.id AND d.kind = 'facture' AND d.issuer_driver_id = b.owner_driver_id
    AND b.status IN ('completed', 'no_show') AND b.source IN ('own', 'public') AND d.vat_bp IS NOT NULL AND app.seller_ready(b.owner_driver_id)
  ORDER BY d.issued_at LIMIT 1
$$;

-- Serveur seulement : le jeton de suivi, connu du client, donne accès à sa facture et à elle seule.
CREATE FUNCTION app.public_ride_invoice(p_token text) RETURNS TABLE (
  kind app.document_kind, title text, number text, issued_at timestamptz, amount_cents bigint, vat_bp integer, test_mode boolean, recipient text,
  seller jsonb, logo text, logo_type text, booking_reference text, booked_at timestamptz, pickup_address text, dropoff_address text, pickup_at timestamptz, passengers smallint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT d.kind, d.title, d.number, d.issued_at, d.amount_cents, d.vat_bp, d.test_mode, d.recipient_label,
         app.seller_card(b.owner_driver_id), encode(l.logo, 'base64'), l.logo_type, b.reference, b.created_at, b.pickup_address, b.dropoff_address, b.pickup_at, b.passengers
  FROM app.bookings b JOIN app.documents d ON d.id = app.client_invoice_id(b) LEFT JOIN app.driver_letterheads l ON l.driver_id = b.owner_driver_id
  WHERE b.tracking_token = p_token
$$;

-- Parmi ces courses, celles dont la facture est prête.
CREATE FUNCTION app.public_invoices_ready(p_tokens text[]) RETURNS SETOF text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT b.tracking_token FROM app.bookings b WHERE b.tracking_token = ANY (p_tokens[1:50]) AND app.client_invoice_id(b) IS NOT NULL
$$;

-- Côté chauffeur : sa facture est-elle visible par le client ? NULL si la question ne se pose pas.
CREATE FUNCTION app.my_client_invoice_visible(p_booking_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT app.client_invoice_id(b) IS NOT NULL FROM app.bookings b
  WHERE b.id = p_booking_id AND b.owner_driver_id = app.current_user_id() AND b.source IN ('own', 'public')
    AND EXISTS (SELECT 1 FROM app.documents d WHERE d.booking_id = b.id AND d.kind = 'facture' AND d.issuer_driver_id = b.owner_driver_id)
$$;

-- 3. E-mail « facture disponible », pour une réservation faite en ligne.
ALTER TABLE app.email_queue DROP CONSTRAINT email_queue_kind_check;
ALTER TABLE app.email_queue ADD CONSTRAINT email_queue_kind_check
  CHECK (kind IN ('driver_request', 'driver_cancelled', 'client_received', 'client_confirmed', 'client_cancelled', 'client_rescheduled', 'client_alternatives', 'client_invoice'));

CREATE OR REPLACE FUNCTION app.queue_booking_emails() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  kinds text[] := '{}';
  who text := COALESCE(current_setting('app.cancelled_by', true), '');
BEGIN
  IF NEW.channel IS NULL OR NEW.source NOT IN ('own', 'public') THEN RETURN NULL; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'draft' THEN kinds := ARRAY['driver_request', 'client_received']; END IF;
  ELSE
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF NEW.status = 'confirmed' AND OLD.status IN ('draft', 'quoted') THEN kinds := kinds || 'client_confirmed'::text;
      ELSIF NEW.status = 'cancelled' AND who <> 'replaced' THEN
        kinds := kinds || CASE WHEN who = 'client' THEN 'driver_cancelled' ELSE 'client_cancelled' END;
      ELSIF NEW.status IN ('completed', 'no_show') THEN kinds := kinds || 'client_invoice'::text;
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

CREATE OR REPLACE FUNCTION app.claim_email_batch(p_limit int DEFAULT 50)
RETURNS TABLE (id bigint, kind text, to_email text, to_name text, company text, reference text, booking_id uuid, tracking_token text,
               pickup_at timestamptz, pickup_address text, dropoff_address text, total_cents bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
#variable_conflict use_column
BEGIN
  DELETE FROM app.email_queue q WHERE q.created_at < now() - interval '30 days';
  DELETE FROM app.email_queue q USING app.bookings b
  WHERE b.id = q.booking_id AND q.sent_at IS NULL AND (
    (q.kind <> 'client_invoice' AND b.pickup_at < now()) OR (q.kind = 'client_invoice' AND app.client_invoice_id(b) IS NULL) OR q.created_at < now() - interval '24 hours'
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
         CASE WHEN q.kind LIKE 'client%' THEN b.pickup_address END, CASE WHEN q.kind LIKE 'client%' THEN b.dropoff_address END,
         CASE WHEN q.kind = 'client_invoice' THEN app.booking_due_cents(b.id) ELSE pv.total_cents END
  FROM claimed q JOIN app.bookings b ON b.id = q.booking_id JOIN app.drivers d ON d.id = b.owner_driver_id JOIN app.profiles p ON p.id = d.id
  LEFT JOIN app.clients c ON c.id = b.client_id LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
  ORDER BY q.id;
END $$;

-- 4. Le rappel sonne aussi sur le téléphone.
CREATE OR REPLACE FUNCTION app.claim_push_batch(p_limit int DEFAULT 200)
RETURNS TABLE (kind app.notification_kind, title text, body text, link text, share_id uuid, endpoint text, p256dh text, auth text)
LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$
  WITH picked AS (
    SELECT n.id FROM app.notifications n
    WHERE n.pushed_at IS NULL AND n.read_at IS NULL
      AND (n.kind IN ('new_offer', 'offer_accepted', 'booking_request', 'quote_accepted')
           OR (n.kind = 'ride_status' AND n.title IN ('Course annulée', 'Course annulée par le client', 'Client en retard', 'Heure modifiée', 'Course à terminer'))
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

REVOKE ALL ON FUNCTION app.ride_left_open_since(app.bookings, timestamptz), app.remind_open_rides(timestamptz), app.seller_ready(uuid), app.client_invoice_id(app.bookings),
  app.public_ride_invoice(text), app.public_invoices_ready(text[]) FROM PUBLIC, app_user;
REVOKE ALL ON FUNCTION app.my_rides_left_open(), app.my_client_invoice_visible(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.my_rides_left_open(), app.my_client_invoice_visible(uuid) TO app_user;

COMMIT;
