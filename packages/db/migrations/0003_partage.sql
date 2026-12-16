-- Relais VTC — migration 0003 : partager une course.
-- * app.find_colleagues : recherche de chauffeurs vérifiés (l'annuaire public n'expose pas les identifiants).
-- * app.my_offers : offres reçues, avec le strict nécessaire (ni client, ni passager).
-- * app.booking_share_state : état du partage d'une course, pour le détenteur et le chauffeur qui roule.
-- * app.accept_share : refuse une course dont une option n'est pas proposée par le chauffeur.

BEGIN;

CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE OR REPLACE FUNCTION app.find_colleagues(q text)
RETURNS TABLE (id uuid, display_name text, company_name text, city text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, public, pg_temp AS $$
  SELECT d.id, p.display_name, d.company_name, d.city
  FROM app.drivers d JOIN app.profiles p ON p.id = d.id
  WHERE app.is_verified_driver(app.current_user_id())
    AND d.status = 'verified'
    AND d.id <> app.current_user_id()
    AND length(trim(q)) >= 2
    AND strpos(public.unaccent(lower(p.display_name || ' ' || d.company_name || ' ' || coalesce(d.city, ''))),
               public.unaccent(lower(trim(q)))) > 0
  ORDER BY d.company_name
  LIMIT 10
$$;

CREATE OR REPLACE FUNCTION app.my_offers()
RETURNS TABLE (share_id uuid, booking_id uuid, pickup_at timestamptz, pickup_address text, dropoff_address text,
               passengers smallint, luggage smallint, vehicle_category app.vehicle_cat, options jsonb, total_cents bigint,
               commission_bp integer, expires_at timestamptz, from_company text, targeted boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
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
    AND NOT EXISTS (
      SELECT 1 FROM app.booking_options o
      WHERE o.booking_id = b.id
        AND NOT EXISTS (SELECT 1 FROM app.driver_options mo
                        WHERE mo.driver_id = app.current_user_id() AND mo.kind = o.kind AND mo.available))
  ORDER BY b.pickup_at
$$;

CREATE OR REPLACE FUNCTION app.booking_share_state(p_booking_id uuid)
RETURNS TABLE (share_id uuid, status app.share_status, to_company text, accepted_by_company text, from_company text,
               commission_bp integer, expires_at timestamptz, total_cents bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT s.id, s.status, dt.company_name, da.company_name, df.company_name, s.commission_bp, s.expires_at, pv.total_cents
  FROM app.shares s
  JOIN app.bookings b ON b.id = s.booking_id
  JOIN app.price_versions pv ON pv.id = b.price_version_id
  JOIN app.drivers df ON df.id = s.from_driver_id
  LEFT JOIN app.drivers dt ON dt.id = s.to_driver_id
  LEFT JOIN app.drivers da ON da.id = s.accepted_by
  WHERE s.booking_id = p_booking_id AND s.status IN ('offered', 'accepted')
    AND (b.owner_driver_id = app.current_user_id() OR s.accepted_by = app.current_user_id())
$$;

CREATE OR REPLACE FUNCTION app.accept_share(p_share_id uuid) RETURNS app.shares
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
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

  UPDATE app.shares SET status = 'accepted', responded_at = now(), accepted_by = me
  WHERE id = s.id RETURNING * INTO s;
  UPDATE app.bookings SET assigned_driver_id = me, status = 'accepted' WHERE id = s.booking_id;

  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (me, 'share.accepted', 'shares', s.id, jsonb_build_object('booking_id', s.booking_id, 'commission_bp', s.commission_bp));
  RETURN s;
END $$;

GRANT EXECUTE ON FUNCTION app.find_colleagues(text), app.my_offers(), app.booking_share_state(uuid), app.accept_share(uuid) TO app_user;

COMMIT;
