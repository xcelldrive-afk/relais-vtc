-- Relais VTC — migration 0012 : vue d'ensemble pour XCELL ; changement du lien public d'un chauffeur avec redirection de l'ancien.

-- Hors transaction : une valeur d'énumération ajoutée ne peut servir qu'après validation.
ALTER TYPE app.notification_kind ADD VALUE IF NOT EXISTS 'account_update';

BEGIN;

-- Anciens liens publics : ils redirigent vers le lien actuel et restent réservés à leur chauffeur.
CREATE TABLE app.driver_slug_history (
  old_slug   text PRIMARY KEY CHECK (old_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  driver_id  uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  changed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE app.driver_slug_history ENABLE ROW LEVEL SECURITY;

-- La liste des chauffeurs donne aussi le lien public (le type de retour change : on la recrée).
DROP FUNCTION app.admin_list_drivers(app.driver_status);
CREATE FUNCTION app.admin_list_drivers(p_status app.driver_status DEFAULT NULL)
RETURNS TABLE (id uuid, display_name text, email text, phone text, company_name text, siret text, city text,
               status app.driver_status, created_at timestamptz, slug text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN
    RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT d.id, p.display_name, p.email, p.phone, d.company_name, d.siret, d.city, d.status, d.created_at, d.slug
    FROM app.drivers d JOIN app.profiles p ON p.id = d.id
    WHERE p_status IS NULL OR d.status = p_status
    ORDER BY (d.status = 'pending') DESC, d.created_at DESC
    LIMIT 500;
END $$;

-- Nouveau lien public d'un chauffeur (XCELL seulement). L'ancien redirige vers le nouveau.
CREATE OR REPLACE FUNCTION app.admin_set_driver_slug(p_driver_id uuid, p_slug text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  s text := lower(btrim(p_slug));
  old text;
BEGIN
  IF NOT app.is_admin() THEN
    RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501';
  END IF;
  IF s !~ '^[a-z0-9]+(-[a-z0-9]+)*$' OR length(s) < 3 OR length(s) > 60 THEN
    RAISE EXCEPTION 'Lien invalide' USING ERRCODE = '22023';
  END IF;
  SELECT slug INTO old FROM app.drivers WHERE id = p_driver_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Chauffeur introuvable' USING ERRCODE = 'P0002';
  END IF;
  IF old = s THEN RETURN s; END IF;
  IF EXISTS (SELECT 1 FROM app.driver_slug_history h WHERE h.old_slug = s AND h.driver_id <> p_driver_id) THEN
    RAISE EXCEPTION 'Lien déjà pris' USING ERRCODE = '23505';
  END IF;
  UPDATE app.drivers SET slug = s WHERE id = p_driver_id;   -- liens réservés : check_violation ; pris : unique_violation
  DELETE FROM app.driver_slug_history WHERE old_slug = s;   -- le chauffeur reprend un de ses anciens liens
  INSERT INTO app.driver_slug_history (old_slug, driver_id) VALUES (old, p_driver_id)
  ON CONFLICT (old_slug) DO UPDATE SET driver_id = EXCLUDED.driver_id, changed_at = now();
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (app.current_user_id(), 'driver.slug', 'drivers', p_driver_id, jsonb_build_object('from', old, 'to', s));
  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  VALUES (p_driver_id, 'account_update', 'Ton lien de réservation a changé',
          'Ta page est maintenant /' || s || '. L''ancien lien /' || old || ' y renvoie toujours.', '/espace/profil');
  RETURN s;
END $$;

-- Ancien lien d'un chauffeur vérifié → lien actuel (serveur seulement).
CREATE OR REPLACE FUNCTION app.public_slug_redirect(p_slug text) RETURNS TABLE (slug text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT d.slug FROM app.driver_slug_history h JOIN app.drivers d ON d.id = h.driver_id
  WHERE h.old_slug = lower(p_slug) AND d.status = 'verified'
$$;

-- Vue d'ensemble d'un mois (fuseau de Paris), XCELL seulement.
CREATE OR REPLACE FUNCTION app.admin_overview(p_month date)
RETURNS TABLE (drivers_pending int, drivers_verified int, drivers_suspended int, new_drivers int,
               rides int, rides_completed int, revenue_cents bigint, shared_completed int, platform_cents bigint,
               public_requests int, open_offers int, partners_active int, partner_rides int)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  m0 timestamptz := (date_trunc('month', p_month)::timestamp AT TIME ZONE 'Europe/Paris');
  m1 timestamptz := ((date_trunc('month', p_month) + interval '1 month')::timestamp AT TIME ZONE 'Europe/Paris');
BEGIN
  IF NOT app.is_admin() THEN
    RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT
    (SELECT count(*)::int FROM app.drivers WHERE status = 'pending'),
    (SELECT count(*)::int FROM app.drivers WHERE status = 'verified'),
    (SELECT count(*)::int FROM app.drivers WHERE status = 'suspended'),
    (SELECT count(*)::int FROM app.drivers WHERE created_at >= m0 AND created_at < m1),
    (SELECT count(*)::int FROM app.bookings WHERE status <> 'cancelled' AND pickup_at >= m0 AND pickup_at < m1),
    (SELECT count(*)::int FROM app.bookings WHERE status = 'completed' AND pickup_at >= m0 AND pickup_at < m1),
    (SELECT COALESCE(sum(pv.total_cents), 0)::bigint FROM app.bookings b JOIN app.price_versions pv ON pv.id = b.price_version_id
      WHERE b.status = 'completed' AND b.pickup_at >= m0 AND b.pickup_at < m1),
    (SELECT count(*)::int FROM app.bookings b JOIN app.shares s ON s.booking_id = b.id AND s.status = 'accepted'
      WHERE b.status = 'completed' AND b.pickup_at >= m0 AND b.pickup_at < m1),
    (SELECT COALESCE(sum((app.compute_split(pv.total_cents, 500, s.commission_bp)).platform_cents), 0)::bigint
      FROM app.bookings b JOIN app.shares s ON s.booking_id = b.id AND s.status = 'accepted'
      JOIN app.price_versions pv ON pv.id = b.price_version_id
      WHERE b.status = 'completed' AND b.pickup_at >= m0 AND b.pickup_at < m1),
    (SELECT count(*)::int FROM app.audit_logs WHERE action = 'booking.requested' AND at >= m0 AND at < m1),
    (SELECT count(*)::int FROM app.shares WHERE status = 'offered' AND expires_at > now()),
    (SELECT count(*)::int FROM app.partners WHERE active),
    (SELECT count(*)::int FROM app.bookings WHERE partner_id IS NOT NULL AND status = 'completed' AND pickup_at >= m0 AND pickup_at < m1);
END $$;

REVOKE ALL ON FUNCTION app.admin_list_drivers(app.driver_status), app.admin_set_driver_slug(uuid, text), app.admin_overview(date),
  app.public_slug_redirect(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_list_drivers(app.driver_status), app.admin_set_driver_slug(uuid, text), app.admin_overview(date) TO app_user;

COMMIT;
