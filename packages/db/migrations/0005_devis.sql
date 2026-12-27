-- Relais VTC — migration 0005 : devis en ligne, acceptation par le client, numérotation des bons.

-- Hors transaction : une valeur d'énumération ajoutée ne peut servir qu'après validation.
ALTER TYPE app.notification_kind ADD VALUE IF NOT EXISTS 'quote_accepted';

BEGIN;

-- Un devis = un lien envoyé au client. Le jeton n'est jamais stocké en clair (SHA-256 seulement).
CREATE TABLE app.quotes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id  uuid NOT NULL REFERENCES app.bookings(id) ON DELETE CASCADE,
  token_hash  bytea NOT NULL UNIQUE,
  expires_at  timestamptz NOT NULL,
  created_by  uuid NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  accepted_at timestamptz,
  revoked_at  timestamptz
);
CREATE INDEX quotes_booking ON app.quotes (booking_id, created_at DESC);
-- Un seul devis accepté par course.
CREATE UNIQUE INDEX quotes_one_accepted ON app.quotes (booking_id) WHERE accepted_at IS NOT NULL;

ALTER TABLE app.quotes ENABLE ROW LEVEL SECURITY;
CREATE POLICY owner_read ON app.quotes FOR SELECT TO app_user USING (app.owns_booking(booking_id));
GRANT SELECT (id, booking_id, expires_at, created_at, accepted_at, revoked_at) ON app.quotes TO app_user;

-- Numérotation continue, sans trou, par émetteur, type de document et année.
CREATE TABLE app.document_counters (
  issuer_driver_id uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  kind             app.document_kind NOT NULL,
  year             integer NOT NULL,
  last_number      integer NOT NULL,
  PRIMARY KEY (issuer_driver_id, kind, year)
);
ALTER TABLE app.document_counters ENABLE ROW LEVEL SECURITY;  -- aucune politique : aucun accès pour app_user

CREATE OR REPLACE FUNCTION app.next_document_number(p_issuer uuid, p_kind app.document_kind) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  y int := extract(year FROM now() AT TIME ZONE 'Europe/Paris');
  n int;
BEGIN
  INSERT INTO app.document_counters AS c (issuer_driver_id, kind, year, last_number)
  VALUES (p_issuer, p_kind, y, 1)
  ON CONFLICT (issuer_driver_id, kind, year) DO UPDATE SET last_number = c.last_number + 1
  RETURNING last_number INTO n;
  RETURN CASE p_kind WHEN 'bon_commande' THEN 'BC' WHEN 'bon_reservation' THEN 'BR' WHEN 'devis' THEN 'DV' ELSE 'FA' END
         || '-' || y || '-' || lpad(n::text, 5, '0');
END $$;

-- Le détenteur crée le lien du devis (48 h, jamais après la prise en charge). L'ancien lien est révoqué.
CREATE OR REPLACE FUNCTION app.create_quote(p_booking_id uuid, p_valid_hours int DEFAULT 48)
RETURNS TABLE (token text, expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  me uuid := app.current_user_id();
  b  app.bookings;
  tok text;
  exp timestamptz;
BEGIN
  SELECT * INTO b FROM app.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND OR me IS DISTINCT FROM b.owner_driver_id THEN
    RAISE EXCEPTION 'Seul le détenteur de la course envoie un devis' USING ERRCODE = '42501';
  END IF;
  IF b.status NOT IN ('draft', 'quoted') OR b.price_version_id IS NULL OR b.client_id IS NULL THEN
    RAISE EXCEPTION 'Devis impossible pour cette course' USING ERRCODE = 'P0001';
  END IF;
  IF b.pickup_at <= now() THEN
    RAISE EXCEPTION 'Course déjà passée' USING ERRCODE = 'P0001';
  END IF;
  IF p_valid_hours NOT BETWEEN 1 AND 168 THEN
    RAISE EXCEPTION 'Validité hors plage' USING ERRCODE = 'P0001';
  END IF;
  UPDATE app.quotes q SET revoked_at = now() WHERE q.booking_id = b.id AND q.accepted_at IS NULL AND q.revoked_at IS NULL;
  tok := translate(encode(public.gen_random_bytes(24), 'base64'), '+/', '-_');
  exp := least(now() + make_interval(hours => p_valid_hours), b.pickup_at);
  INSERT INTO app.quotes (booking_id, token_hash, expires_at, created_by)
  VALUES (b.id, public.digest(tok, 'sha256'), exp, me);
  IF b.status = 'draft' THEN
    UPDATE app.bookings SET status = 'quoted' WHERE id = b.id;
  END IF;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (me, 'quote.created', 'bookings', b.id, jsonb_build_object('expires_at', exp));
  token := tok;
  expires_at := exp;
  RETURN NEXT;
END $$;

-- Ce que voit le client (serveur seulement, rôle propriétaire). Pas de notes du chauffeur, pas de détail du calcul.
CREATE OR REPLACE FUNCTION app.quote_public(p_token text)
RETURNS TABLE (state text, booking_id uuid, company_name text, driver_phone text, client_name text,
               pickup_address text, dropoff_address text, pickup_at timestamptz, passengers smallint, luggage smallint,
               vehicle_category app.vehicle_cat, options jsonb, total_cents bigint, expires_at timestamptz,
               accepted_at timestamptz, reservation_number text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT CASE
           WHEN q.accepted_at IS NOT NULL THEN 'accepted'
           WHEN q.revoked_at IS NOT NULL OR b.status <> 'quoted' THEN 'revoked'
           WHEN q.expires_at <= now() THEN 'expired'
           ELSE 'open'
         END,
         b.id, d.company_name, p.phone, c.full_name, b.pickup_address, b.dropoff_address, b.pickup_at,
         b.passengers, b.luggage, b.vehicle_category,
         COALESCE((SELECT jsonb_object_agg(o.kind, o.quantity) FROM app.booking_options o WHERE o.booking_id = b.id), '{}'::jsonb),
         pv.total_cents, q.expires_at, q.accepted_at,
         (SELECT doc.number FROM app.documents doc WHERE doc.booking_id = b.id AND doc.kind = 'bon_reservation'
          ORDER BY doc.issued_at DESC LIMIT 1)
  FROM app.quotes q
  JOIN app.bookings b ON b.id = q.booking_id
  JOIN app.drivers d ON d.id = b.owner_driver_id
  JOIN app.profiles p ON p.id = d.id
  LEFT JOIN app.clients c ON c.id = b.client_id
  JOIN app.price_versions pv ON pv.id = b.price_version_id
  WHERE q.token_hash = public.digest(p_token, 'sha256')
$$;

-- Le client accepte (serveur seulement). Accepter deux fois renvoie le même résultat.
CREATE OR REPLACE FUNCTION app.accept_quote(p_token text)
RETURNS TABLE (booking_id uuid, order_number text, reservation_number text, accepted_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  q app.quotes;
  b app.bookings;
  client text;
  total bigint;
  bc text;
  br text;
BEGIN
  SELECT * INTO q FROM app.quotes WHERE token_hash = public.digest(p_token, 'sha256') FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Devis introuvable' USING ERRCODE = 'P0002';
  END IF;
  SELECT * INTO b FROM app.bookings WHERE id = q.booking_id FOR UPDATE;
  IF q.accepted_at IS NOT NULL THEN
    booking_id := b.id;
    SELECT number INTO order_number FROM app.documents WHERE documents.booking_id = b.id AND kind = 'bon_commande' ORDER BY issued_at DESC LIMIT 1;
    SELECT number INTO reservation_number FROM app.documents WHERE documents.booking_id = b.id AND kind = 'bon_reservation' ORDER BY issued_at DESC LIMIT 1;
    accepted_at := q.accepted_at;
    RETURN NEXT;
    RETURN;
  END IF;
  IF q.revoked_at IS NOT NULL OR b.status <> 'quoted' OR q.expires_at <= now() THEN
    RAISE EXCEPTION 'Devis plus valable' USING ERRCODE = 'P0001';
  END IF;

  UPDATE app.quotes SET accepted_at = now() WHERE id = q.id;
  UPDATE app.bookings SET status = 'confirmed' WHERE id = b.id;
  SELECT full_name INTO client FROM app.clients WHERE id = b.client_id;
  SELECT total_cents INTO total FROM app.price_versions WHERE id = b.price_version_id;
  bc := app.next_document_number(b.owner_driver_id, 'bon_commande');
  br := app.next_document_number(b.owner_driver_id, 'bon_reservation');
  INSERT INTO app.documents (booking_id, kind, issuer_driver_id, recipient_label, number)
  VALUES (b.id, 'bon_commande', b.owner_driver_id, client, bc), (b.id, 'bon_reservation', b.owner_driver_id, client, br);
  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  VALUES (b.owner_driver_id, 'quote_accepted', 'Devis accepté',
          client || ' a accepté le devis du ' || app.fmt_paris(b.pickup_at) || ' · ' || app.fmt_euros(total),
          '/espace/courses/' || b.id);
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (NULL, 'quote.accepted', 'bookings', b.id, jsonb_build_object('quote_id', q.id, 'order', bc, 'reservation', br));

  booking_id := b.id;
  order_number := bc;
  reservation_number := br;
  accepted_at := now();
  RETURN NEXT;
END $$;

-- Les fonctions sont exécutables par PUBLIC par défaut : on ferme celles du client et de la numérotation.
REVOKE ALL ON FUNCTION app.next_document_number(uuid, app.document_kind), app.quote_public(text), app.accept_quote(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.create_quote(uuid, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.create_quote(uuid, int) TO app_user;

COMMIT;
