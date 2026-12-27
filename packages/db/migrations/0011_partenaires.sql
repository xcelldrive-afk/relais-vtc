-- Relais VTC — migration 0011 : partenaires apporteurs (hôtels, restaurants, agences…).
-- Le chauffeur enregistre ses partenaires ; une course apportée porte le partenaire et sa commission, figée à la réservation.
-- Aucun versement dans l'appli pour l'instant (statut d'apporteur à valider par un juriste).

BEGIN;

CREATE TYPE app.partner_kind AS ENUM (
  'hotel', 'restaurant', 'agence', 'tour_operateur', 'guide', 'secretariat_medical', 'ehpad', 'camping', 'concession', 'autre');

CREATE TABLE app.partners (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_driver_id uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  name            text NOT NULL CHECK (length(name) BETWEEN 2 AND 120),
  kind            app.partner_kind NOT NULL DEFAULT 'autre',
  contact_name    text CHECK (contact_name IS NULL OR length(contact_name) <= 120),
  phone           text CHECK (phone IS NULL OR phone ~ '^\+[0-9]{8,15}$'),
  email           text CHECK (email IS NULL OR length(email) <= 200),
  commission_bp   integer NOT NULL DEFAULT 1000 CHECK (commission_bp BETWEEN 500 AND 1500),
  -- Code du lien public (?p=…) : pas un secret, il ne sert qu'à rattacher une demande au partenaire.
  code            text NOT NULL UNIQUE DEFAULT substr(encode(public.gen_random_bytes(8), 'hex'), 1, 8) CHECK (code ~ '^[a-z0-9]{8}$'),
  active          boolean NOT NULL DEFAULT true,
  notes           text CHECK (notes IS NULL OR length(notes) <= 1000),
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON app.partners (owner_driver_id);

ALTER TABLE app.partners ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON app.partners FOR ALL TO app_user
  USING (owner_driver_id = app.current_user_id()) WITH CHECK (owner_driver_id = app.current_user_id());
-- Pas de suppression (l'historique des courses reste) ; le code ne se modifie pas.
GRANT SELECT, INSERT ON app.partners TO app_user;
GRANT UPDATE (name, kind, contact_name, phone, email, commission_bp, active, notes) ON app.partners TO app_user;

ALTER TABLE app.bookings
  ADD COLUMN partner_id            uuid REFERENCES app.partners(id),
  ADD COLUMN partner_commission_bp integer CHECK (partner_commission_bp IS NULL OR partner_commission_bp BETWEEN 500 AND 1500);
CREATE INDEX ON app.bookings (partner_id) WHERE partner_id IS NOT NULL;
GRANT UPDATE (partner_id) ON app.bookings TO app_user;

-- Partenaire d'une course : celui du détenteur, actif, sur une course non close ; commission figée à ce moment-là.
CREATE OR REPLACE FUNCTION app.bookings_partner() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE bp integer;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.partner_id IS NOT DISTINCT FROM OLD.partner_id THEN
    NEW.partner_commission_bp := OLD.partner_commission_bp;
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status IN ('completed', 'no_show', 'cancelled') THEN
    RAISE EXCEPTION 'Course close : le partenaire ne change plus' USING ERRCODE = 'P0001';
  END IF;
  IF NEW.partner_id IS NULL THEN
    NEW.partner_commission_bp := NULL;
    RETURN NEW;
  END IF;
  SELECT p.commission_bp INTO bp FROM app.partners p
   WHERE p.id = NEW.partner_id AND p.owner_driver_id = NEW.owner_driver_id AND p.active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Partenaire d''un autre chauffeur ou désactivé' USING ERRCODE = '42501';
  END IF;
  NEW.partner_commission_bp := bp;
  RETURN NEW;
END $$;

CREATE TRIGGER bookings_partner BEFORE INSERT OR UPDATE OF partner_id, partner_commission_bp ON app.bookings
  FOR EACH ROW EXECUTE FUNCTION app.bookings_partner();

-- Nom du partenaire pour « Recommandé par » sur la page publique (serveur seulement).
CREATE OR REPLACE FUNCTION app.public_partner(p_slug text, p_code text) RETURNS TABLE (name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT p.name FROM app.partners p JOIN app.drivers d ON d.id = p.owner_driver_id
  WHERE d.slug = lower(p_slug) AND d.status = 'verified' AND p.code = lower(p_code) AND p.active
$$;

-- Demande publique : comme en 0009, plus le partenaire si le code est celui d'un partenaire actif du chauffeur.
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
  pid uuid;
  pname text;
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

  -- Partenaire : seulement un partenaire actif de ce chauffeur ; sinon la demande part sans partenaire.
  IF p->>'partnerCode' IS NOT NULL THEN
    SELECT pa.id, pa.name INTO pid, pname FROM app.partners pa
     WHERE pa.code = lower(p->>'partnerCode') AND pa.owner_driver_id = d.id AND pa.active;
  END IF;

  SELECT c.id INTO cid FROM app.clients c WHERE c.owner_driver_id = d.id AND c.phone = v_phone ORDER BY c.created_at LIMIT 1;
  IF cid IS NULL THEN
    INSERT INTO app.clients (owner_driver_id, full_name, phone, email)
    VALUES (d.id, p->>'clientName', v_phone, NULLIF(p->>'email', '')) RETURNING id INTO cid;
  END IF;

  INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, pickup_point, dropoff_address, dropoff_point,
                            pickup_at, passengers, luggage, vehicle_category, client_message, partner_id)
  VALUES (bid, d.id, cid, 'own', 'draft',
          p->>'pickupLabel', public.ST_SetSRID(public.ST_MakePoint((p->>'pickupLon')::float8, (p->>'pickupLat')::float8), 4326)::public.geography,
          p->>'dropoffLabel', public.ST_SetSRID(public.ST_MakePoint((p->>'dropoffLon')::float8, (p->>'dropoffLat')::float8), 4326)::public.geography,
          pickup, (p->>'passengers')::smallint, (p->>'luggage')::smallint, COALESCE((p->>'vehicleCategory')::app.vehicle_cat, 'berline'),
          NULLIF(p->>'message', ''), pid);
  INSERT INTO app.booking_passengers (booking_id, full_name, phone) VALUES (bid, p->>'clientName', v_phone);
  INSERT INTO app.booking_options (booking_id, kind, quantity)
  SELECT bid, key::app.option_kind, value::int FROM jsonb_each_text(COALESCE(p->'options', '{}'::jsonb));
  -- Prix calculé par le serveur avec la grille du chauffeur : il en est l'auteur.
  INSERT INTO app.price_versions (id, booking_id, total_cents, distance_m, duration_s, breakdown, created_by)
  VALUES (pvid, bid, (p->>'totalCents')::bigint, (p->>'distanceM')::int, (p->>'durationS')::int, COALESCE(p->'breakdown', '{}'::jsonb), d.id);
  UPDATE app.bookings SET price_version_id = pvid WHERE id = bid RETURNING bookings.reference INTO ref;

  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  VALUES (d.id, 'booking_request', 'Nouvelle demande de réservation',
          (p->>'clientName') || ' · ' || app.fmt_paris(pickup) || ' · ' || app.fmt_euros((p->>'totalCents')::bigint)
            || COALESCE(' · via ' || pname, ''),
          '/espace/courses/' || bid);
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (NULL, 'booking.requested', 'bookings', bid, jsonb_build_object('slug', d.slug, 'partner_id', pid));

  booking_id := bid;
  reference := ref;
  RETURN NEXT;
END $$;

REVOKE ALL ON FUNCTION app.public_partner(text, text), app.public_booking_request(jsonb) FROM PUBLIC;

COMMIT;
