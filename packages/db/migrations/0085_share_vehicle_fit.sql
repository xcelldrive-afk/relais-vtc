-- Partage : une course n'est proposée, annoncée et acceptée que par un chauffeur dont un véhicule actif a assez de places.
-- Même principe que les options (0003). Aucune donnée modifiée ; les courses déjà acceptées ne changent pas.
BEGIN;

-- Sans véhicule actif déclaré, rien ne permet de refuser : l'appli demande alors au chauffeur de vérifier.
CREATE FUNCTION app.driver_has_seats(p_driver uuid, p_passengers smallint) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT coalesce(bool_or(v.seats >= p_passengers), true) FROM app.vehicles v WHERE v.driver_id = p_driver AND v.is_active
$$;
-- Appelée seulement par les fonctions ci-dessous.
REVOKE ALL ON FUNCTION app.driver_has_seats(uuid, smallint) FROM PUBLIC, app_user;

CREATE OR REPLACE FUNCTION app.my_offers()
RETURNS TABLE(share_id uuid, booking_id uuid, pickup_at timestamp with time zone, pickup_address text, dropoff_address text, passengers smallint, luggage smallint, vehicle_category app.vehicle_cat, options jsonb, total_cents bigint, commission_bp integer, expires_at timestamp with time zone, from_company text, targeted boolean)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'app', 'pg_temp'
AS $$
  SELECT s.id, b.id, b.pickup_at, b.pickup_address, b.dropoff_address, b.passengers, b.luggage, b.vehicle_category,
         coalesce((SELECT jsonb_object_agg(o.kind, o.quantity) FROM app.booking_options o WHERE o.booking_id = b.id), '{}'::jsonb),
         pv.total_cents, s.commission_bp, s.expires_at, d.company_name, s.to_driver_id IS NOT NULL
  FROM app.shares s
  JOIN app.bookings b ON b.id = s.booking_id
  JOIN app.price_versions pv ON pv.id = b.price_version_id
  JOIN app.drivers d ON d.id = s.from_driver_id
  WHERE s.status = 'offered' AND s.expires_at > now()
    AND s.from_driver_id <> app.current_user_id()
    AND app.is_verified_driver(app.current_user_id())
    AND (s.to_driver_id = app.current_user_id() OR s.to_driver_id IS NULL)
    AND app.driver_has_seats(app.current_user_id(), b.passengers)
    AND NOT EXISTS (
      SELECT 1 FROM app.booking_options o
      WHERE o.booking_id = b.id
        AND NOT EXISTS (SELECT 1 FROM app.driver_options mo
                        WHERE mo.driver_id = app.current_user_id() AND mo.kind = o.kind AND mo.available))
  ORDER BY b.pickup_at
$$;

CREATE OR REPLACE FUNCTION app.notify_share()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'app', 'pg_temp'
AS $$
DECLARE
  b app.bookings;
  total bigint;
  net bigint;
  taker text;
BEGIN
  SELECT * INTO b FROM app.bookings WHERE id = NEW.booking_id;
  IF TG_OP = 'INSERT' AND NEW.status = 'offered' THEN
    SELECT pv.total_cents INTO total FROM app.price_versions pv WHERE pv.id = b.price_version_id;
    SELECT driver_cents INTO net FROM app.compute_split(total, 500, NEW.commission_bp);
    INSERT INTO app.notifications (recipient_id, kind, title, body, link, share_id)
    SELECT d.id, 'new_offer', 'Nouvelle course disponible',
           app.fmt_paris(b.pickup_at) || ' · ' || b.pickup_address || ' → ' || b.dropoff_address || ' · pour toi ' || app.fmt_euros(net),
           '/espace/propositions', NEW.id
    FROM app.drivers d
    WHERE d.status = 'verified'
      AND d.id <> NEW.from_driver_id
      AND (NEW.to_driver_id IS NULL OR d.id = NEW.to_driver_id)
      AND app.driver_has_seats(d.id, b.passengers)
      AND NOT EXISTS (
        SELECT 1 FROM app.booking_options o
        WHERE o.booking_id = b.id
          AND NOT EXISTS (SELECT 1 FROM app.driver_options mo WHERE mo.driver_id = d.id AND mo.kind = o.kind AND mo.available));
  ELSIF TG_OP = 'UPDATE' AND OLD.status = 'offered' AND NEW.status = 'accepted' THEN
    SELECT company_name INTO taker FROM app.drivers WHERE id = NEW.accepted_by;
    INSERT INTO app.notifications (recipient_id, kind, title, body, link, share_id)
    VALUES (NEW.from_driver_id, 'offer_accepted', 'Ta course a été prise',
            taker || ' fera la course du ' || app.fmt_paris(b.pickup_at) || '.', '/espace/courses/' || b.id, NEW.id);
    UPDATE app.notifications SET read_at = now() WHERE share_id = NEW.id AND kind = 'new_offer' AND read_at IS NULL;
  ELSIF TG_OP = 'UPDATE' AND OLD.status = 'offered' AND NEW.status IN ('cancelled', 'expired', 'declined') THEN
    UPDATE app.notifications SET read_at = now() WHERE share_id = NEW.id AND kind = 'new_offer' AND read_at IS NULL;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION app.accept_share(p_share_id uuid)
RETURNS app.shares
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'app', 'pg_temp'
AS $$
DECLARE
  me uuid := app.current_user_id();
  s  app.shares;
BEGIN
  IF me IS NULL OR NOT app.is_verified_driver(me) THEN
    RAISE EXCEPTION 'Réservé aux chauffeurs vérifiés' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO s FROM app.shares WHERE id = p_share_id FOR UPDATE;
  IF NOT FOUND OR s.status <> 'offered' THEN
    RAISE EXCEPTION 'Offre indisponible' USING ERRCODE = 'P0001';
  END IF;
  IF s.expires_at < now() THEN
    RAISE EXCEPTION 'Offre expirée' USING ERRCODE = 'P0001';
  END IF;
  IF s.from_driver_id = me OR (s.to_driver_id IS NOT NULL AND s.to_driver_id <> me) THEN
    RAISE EXCEPTION 'Cette offre ne vous est pas destinée' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (
    SELECT 1 FROM app.booking_options o
    WHERE o.booking_id = s.booking_id
      AND NOT EXISTS (SELECT 1 FROM app.driver_options mo WHERE mo.driver_id = me AND mo.kind = o.kind AND mo.available)
  ) THEN
    RAISE EXCEPTION 'Option non proposée' USING ERRCODE = 'P0001';
  END IF;
  IF NOT app.driver_has_seats(me, (SELECT passengers FROM app.bookings WHERE id = s.booking_id)) THEN
    RAISE EXCEPTION 'Pas assez de places' USING ERRCODE = 'P0001';
  END IF;

  UPDATE app.shares SET status = 'accepted', responded_at = now(), accepted_by = me
  WHERE id = s.id RETURNING * INTO s;
  UPDATE app.bookings SET assigned_driver_id = me, status = 'accepted' WHERE id = s.booking_id;

  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (me, 'share.accepted', 'shares', s.id, jsonb_build_object('booking_id', s.booking_id, 'commission_bp', s.commission_bp));
  RETURN s;
END $$;

CREATE OR REPLACE FUNCTION app.shares_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'app', 'pg_temp'
AS $$
DECLARE b app.bookings;
BEGIN
  SELECT * INTO b FROM app.bookings WHERE id = NEW.booking_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = 'P0002'; END IF;
  IF b.source = 'share' THEN
    RAISE EXCEPTION 'Une course déjà partagée ne peut pas être repartagée' USING ERRCODE = 'P0001';
  END IF;
  IF NEW.from_driver_id <> b.owner_driver_id THEN
    RAISE EXCEPTION 'Seul le détenteur de la course peut la partager' USING ERRCODE = 'P0001';
  END IF;
  IF b.status <> 'confirmed' OR b.assigned_driver_id IS NOT NULL AND b.assigned_driver_id <> b.owner_driver_id THEN
    RAISE EXCEPTION 'Seule une course confirmée et non attribuée à un collègue se partage' USING ERRCODE = 'P0001';
  END IF;
  -- Collègue choisi : refus tout de suite, au lieu d'une offre qu'il ne verrait jamais.
  IF NEW.to_driver_id IS NOT NULL THEN
    IF NOT app.driver_has_seats(NEW.to_driver_id, b.passengers) THEN
      RAISE EXCEPTION 'Collègue sans assez de places' USING ERRCODE = 'P0001';
    END IF;
    IF EXISTS (
      SELECT 1 FROM app.booking_options o
      WHERE o.booking_id = b.id
        AND NOT EXISTS (SELECT 1 FROM app.driver_options mo WHERE mo.driver_id = NEW.to_driver_id AND mo.kind = o.kind AND mo.available)
    ) THEN
      RAISE EXCEPTION 'Collègue sans l''option demandée' USING ERRCODE = 'P0001';
    END IF;
  END IF;
  RETURN NEW;
END $$;

COMMIT;
