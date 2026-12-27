-- Relais VTC — migration 0015 : suivi de la course par le client (lien privé) et annulation en ligne.
-- Le jeton est gardé en clair : le chauffeur renvoie le même lien ; il ne donne accès qu'à cette course,
-- sans téléphone ni e-mail du client, sans commission.

BEGIN;

ALTER TABLE app.bookings
  ADD COLUMN tracking_token text NOT NULL UNIQUE
  DEFAULT translate(encode(public.gen_random_bytes(18), 'base64'), '+/', '-_')
  CHECK (tracking_token ~ '^[A-Za-z0-9_-]{24}$');

-- « suivi » devient un lien réservé (page /suivi/<jeton>).
ALTER TABLE app.drivers DROP CONSTRAINT drivers_slug_not_reserved;
ALTER TABLE app.drivers ADD CONSTRAINT drivers_slug_not_reserved CHECK (slug NOT IN (
  'espace', 'admin', 'devis', 'api', 'connexion', 'inscription', 'bienvenue', 'simulateur', 'auth', 'compte', 'aide', 'contact',
  'mentions-legales', 'confidentialite', 'cgu', 'cgv', 'chauffeurs', 'chauffeur', 'reserver', 'reservation', 'partenaires', 'entreprises',
  'plateformes', 'assistance', 'tarifs', 'blog', 'robots.txt', 'sitemap.xml', 'favicon.ico', 'manifest.webmanifest', 'suivi'));

-- Ce que voit le client (serveur seulement).
CREATE OR REPLACE FUNCTION app.public_tracking(p_token text)
RETURNS TABLE (reference text, status app.booking_status, pickup_at timestamptz, pickup_address text, dropoff_address text,
               total_cents bigint, owner_company text, driver_company text, driver_phone text, vehicle_label text, plate text,
               can_cancel boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT b.reference, b.status, b.pickup_at, b.pickup_address, b.dropoff_address, pv.total_cents,
         o.company_name, dd.company_name, dp.phone,
         v.make || ' ' || v.model,
         CASE WHEN b.status IN ('accepted', 'en_route', 'arrived', 'on_board') THEN v.plate END,
         b.status IN ('draft', 'quoted', 'confirmed', 'accepted') AND b.pickup_at > now() + interval '2 hours'
  FROM app.bookings b
  JOIN app.drivers o ON o.id = b.owner_driver_id
  JOIN app.drivers dd ON dd.id = COALESCE(b.assigned_driver_id, b.owner_driver_id)
  JOIN app.profiles dp ON dp.id = dd.id
  LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
  LEFT JOIN LATERAL (SELECT make, model, plate FROM app.vehicles WHERE driver_id = dd.id AND is_active ORDER BY created_at LIMIT 1) v ON true
  WHERE b.tracking_token = p_token
$$;

-- Annulation par le client, jusqu'à 2 h avant (serveur seulement). L'offre de partage ouverte est retirée.
CREATE OR REPLACE FUNCTION app.public_cancel_by_client(p_token text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  b app.bookings;
  client text;
BEGIN
  SELECT * INTO b FROM app.bookings WHERE tracking_token = p_token FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = 'P0002'; END IF;
  IF b.status NOT IN ('draft', 'quoted', 'confirmed', 'accepted') OR b.pickup_at <= now() + interval '2 hours' THEN
    RAISE EXCEPTION 'Annulation en ligne impossible' USING ERRCODE = 'P0001';
  END IF;
  PERFORM set_config('app.cancelled_by', 'client', true);
  UPDATE app.shares SET status = 'cancelled' WHERE booking_id = b.id AND status = 'offered';
  UPDATE app.bookings SET status = 'cancelled' WHERE id = b.id;
  SELECT full_name INTO client FROM app.clients WHERE id = b.client_id;
  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  VALUES (b.owner_driver_id, 'ride_status', 'Course annulée par le client',
          COALESCE(client, 'Le client') || ' · ' || app.fmt_paris(b.pickup_at), '/espace/courses/' || b.id);
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id) VALUES (NULL, 'booking.cancelled_by_client', 'bookings', b.id);
  PERFORM set_config('app.cancelled_by', '', true);
  RETURN b.reference;
END $$;

-- Le collègue qui devait rouler lit qui a annulé.
CREATE OR REPLACE FUNCTION app.on_ride_status() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  shared boolean := NEW.assigned_driver_id IS NOT NULL AND NEW.assigned_driver_id <> NEW.owner_driver_id;
  who text;
  title text;
BEGIN
  IF shared AND NEW.status IN ('en_route', 'arrived', 'on_board', 'completed', 'no_show') THEN
    SELECT company_name INTO who FROM app.drivers WHERE id = NEW.assigned_driver_id;
    title := CASE NEW.status
      WHEN 'en_route'  THEN 'Ton collègue est en route'
      WHEN 'arrived'   THEN 'Ton collègue est sur place'
      WHEN 'on_board'  THEN 'Client à bord'
      WHEN 'completed' THEN 'Course terminée'
      ELSE 'Client absent' END;
    INSERT INTO app.notifications (recipient_id, kind, title, body, link)
    VALUES (NEW.owner_driver_id, 'ride_status', title,
            who || ' · course du ' || app.fmt_paris(NEW.pickup_at), '/espace/courses/' || NEW.id);
  ELSIF shared AND NEW.status = 'cancelled' THEN
    IF current_setting('app.cancelled_by', true) = 'client' THEN
      who := 'Le client';
    ELSE
      SELECT company_name INTO who FROM app.drivers WHERE id = NEW.owner_driver_id;
    END IF;
    INSERT INTO app.notifications (recipient_id, kind, title, body, link)
    VALUES (NEW.assigned_driver_id, 'ride_status', 'Course annulée',
            who || ' a annulé la course du ' || app.fmt_paris(NEW.pickup_at), '/espace/courses/' || NEW.id);
  END IF;
  IF NEW.status = 'completed' THEN
    PERFORM app.close_ride(NEW.id);
  END IF;
  RETURN NULL;
END $$;

REVOKE ALL ON FUNCTION app.public_tracking(text), app.public_cancel_by_client(text) FROM PUBLIC;

COMMIT;
