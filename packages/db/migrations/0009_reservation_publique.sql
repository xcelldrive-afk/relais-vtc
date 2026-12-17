-- Relais VTC — migration 0009 : page de réservation publique du chauffeur.

-- Hors transaction : une valeur d'énumération ajoutée ne peut servir qu'après validation.
ALTER TYPE app.notification_kind ADD VALUE IF NOT EXISTS 'booking_request';

BEGIN;

-- Message laissé par le client (distinct des notes privées du chauffeur).
ALTER TABLE app.bookings ADD COLUMN client_message text CHECK (client_message IS NULL OR length(client_message) <= 500);

-- Les liens publics des chauffeurs ne doivent jamais masquer une page du site.
ALTER TABLE app.drivers ADD CONSTRAINT drivers_slug_not_reserved CHECK (slug NOT IN (
  'espace', 'admin', 'devis', 'api', 'connexion', 'inscription', 'bienvenue', 'simulateur', 'auth', 'compte', 'aide', 'contact',
  'mentions-legales', 'confidentialite', 'cgu', 'cgv', 'chauffeurs', 'chauffeur', 'reserver', 'reservation', 'partenaires', 'entreprises',
  'plateformes', 'assistance', 'tarifs', 'blog', 'robots.txt', 'sitemap.xml', 'favicon.ico', 'manifest.webmanifest'));

-- Profil public d'un chauffeur vérifié qui a une grille de prix (serveur seulement).
CREATE OR REPLACE FUNCTION app.public_driver(p_slug text)
RETURNS TABLE (id uuid, slug text, company_name text, city text, vehicle_label text, vehicle_category app.vehicle_cat, seats smallint,
               tariff jsonb, options jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT d.id, d.slug, d.company_name, d.city,
         v.make || ' ' || v.model, v.category, v.seats,
         jsonb_build_object('baseCents', t.base_cents, 'perKmCents', t.per_km_cents, 'perMinCents', t.per_min_cents, 'minimumCents', t.minimum_cents),
         COALESCE((SELECT jsonb_object_agg(o.kind, o.price_cents) FROM app.driver_options o WHERE o.driver_id = d.id AND o.available), '{}'::jsonb)
  FROM app.drivers d
  JOIN app.driver_tariffs t ON t.driver_id = d.id
  LEFT JOIN LATERAL (SELECT make, model, category, seats FROM app.vehicles WHERE driver_id = d.id AND is_active ORDER BY created_at LIMIT 1) v ON true
  WHERE d.slug = lower(p_slug) AND d.status = 'verified'
$$;

-- Demande de réservation d'un client (serveur seulement ; prix recalculé par le serveur et figé ici).
CREATE OR REPLACE FUNCTION app.public_booking_request(p jsonb)
RETURNS TABLE (booking_id uuid, reference text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  d app.drivers;
  pickup timestamptz := (p->>'pickupAt')::timestamptz;
  v_phone text := p->>'phone';
  cid uuid;
  bid uuid := gen_random_uuid();
  pvid uuid := gen_random_uuid();
  k text;
  n int;
  ref text;
BEGIN
  SELECT * INTO d FROM app.drivers WHERE slug = lower(p->>'slug') AND status = 'verified';
  IF NOT FOUND THEN RAISE EXCEPTION 'Chauffeur introuvable' USING ERRCODE = 'P0002'; END IF;
  IF pickup < now() + interval '1 hour' THEN RAISE EXCEPTION 'Délai trop court' USING ERRCODE = 'P0001'; END IF;
  IF v_phone IS NULL OR v_phone !~ '^\+[0-9]{8,15}$' THEN RAISE EXCEPTION 'Téléphone invalide' USING ERRCODE = 'P0001'; END IF;
  FOR k IN SELECT jsonb_object_keys(COALESCE(p->'options', '{}'::jsonb)) LOOP
    IF NOT EXISTS (SELECT 1 FROM app.driver_options WHERE driver_id = d.id AND kind::text = k AND available) THEN
      RAISE EXCEPTION 'Option non proposée' USING ERRCODE = 'P0001';
    END IF;
  END LOOP;
  -- Anti-abus : 5 demandes au plus par téléphone et par chauffeur sur 24 h.
  SELECT count(*) INTO n FROM app.audit_logs a
   JOIN app.bookings b ON b.id = a.entity_id
   JOIN app.clients c ON c.id = b.client_id
   WHERE a.action = 'booking.requested' AND a.at > now() - interval '24 hours'
     AND b.owner_driver_id = d.id AND c.phone = v_phone;
  IF n >= 5 THEN RAISE EXCEPTION 'Trop de demandes' USING ERRCODE = 'P0001'; END IF;

  SELECT c.id INTO cid FROM app.clients c WHERE c.owner_driver_id = d.id AND c.phone = v_phone ORDER BY c.created_at LIMIT 1;
  IF cid IS NULL THEN
    INSERT INTO app.clients (owner_driver_id, full_name, phone, email)
    VALUES (d.id, p->>'clientName', v_phone, NULLIF(p->>'email', '')) RETURNING id INTO cid;
  END IF;

  INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, pickup_point, dropoff_address, dropoff_point,
                            pickup_at, passengers, luggage, vehicle_category, client_message)
  VALUES (bid, d.id, cid, 'own', 'draft',
          p->>'pickupLabel', public.ST_SetSRID(public.ST_MakePoint((p->>'pickupLon')::float8, (p->>'pickupLat')::float8), 4326)::public.geography,
          p->>'dropoffLabel', public.ST_SetSRID(public.ST_MakePoint((p->>'dropoffLon')::float8, (p->>'dropoffLat')::float8), 4326)::public.geography,
          pickup, (p->>'passengers')::smallint, (p->>'luggage')::smallint, COALESCE((p->>'vehicleCategory')::app.vehicle_cat, 'berline'),
          NULLIF(p->>'message', ''));
  INSERT INTO app.booking_passengers (booking_id, full_name, phone) VALUES (bid, p->>'clientName', v_phone);
  INSERT INTO app.booking_options (booking_id, kind, quantity)
  SELECT bid, key::app.option_kind, value::int FROM jsonb_each_text(COALESCE(p->'options', '{}'::jsonb));
  -- Prix calculé par le serveur avec la grille du chauffeur : il en est l'auteur.
  INSERT INTO app.price_versions (id, booking_id, total_cents, distance_m, duration_s, breakdown, created_by)
  VALUES (pvid, bid, (p->>'totalCents')::bigint, (p->>'distanceM')::int, (p->>'durationS')::int, COALESCE(p->'breakdown', '{}'::jsonb), d.id);
  UPDATE app.bookings SET price_version_id = pvid WHERE id = bid RETURNING bookings.reference INTO ref;

  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  VALUES (d.id, 'booking_request', 'Nouvelle demande de réservation',
          (p->>'clientName') || ' · ' || app.fmt_paris(pickup) || ' · ' || app.fmt_euros((p->>'totalCents')::bigint),
          '/espace/courses/' || bid);
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (NULL, 'booking.requested', 'bookings', bid, jsonb_build_object('slug', d.slug));

  booking_id := bid;
  reference := ref;
  RETURN NEXT;
END $$;

REVOKE ALL ON FUNCTION app.public_driver(text), app.public_booking_request(jsonb) FROM PUBLIC;

COMMIT;
