-- Relais VTC — migration 0004 : notifications dans l'appli et validation des chauffeurs par XCELL.

BEGIN;

CREATE TYPE app.notification_kind AS ENUM ('new_offer', 'offer_accepted', 'driver_verified', 'driver_suspended');

CREATE TABLE app.notifications (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  recipient_id uuid NOT NULL REFERENCES app.profiles(id) ON DELETE CASCADE,
  kind         app.notification_kind NOT NULL,
  title        text NOT NULL,
  body         text NOT NULL,
  link         text,
  share_id     uuid REFERENCES app.shares(id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  read_at      timestamptz
);
CREATE INDEX notifications_recipient_created ON app.notifications (recipient_id, created_at DESC);
CREATE INDEX notifications_unread ON app.notifications (recipient_id) WHERE read_at IS NULL;
CREATE INDEX notifications_share ON app.notifications (share_id) WHERE share_id IS NOT NULL;

ALTER TABLE app.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY read_mine ON app.notifications FOR SELECT TO app_user USING (recipient_id = app.current_user_id());
CREATE POLICY mark_read ON app.notifications FOR UPDATE TO app_user
  USING (recipient_id = app.current_user_id()) WITH CHECK (recipient_id = app.current_user_id());
GRANT SELECT ON app.notifications TO app_user;
GRANT UPDATE (read_at) ON app.notifications TO app_user;

CREATE OR REPLACE FUNCTION app.fmt_euros(c bigint) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT replace(to_char(c / 100.0, 'FM999990.00'), '.', ',') || ' €'
$$;

CREATE OR REPLACE FUNCTION app.fmt_paris(t timestamptz) RETURNS text LANGUAGE sql STABLE AS $$
  SELECT to_char(t AT TIME ZONE 'Europe/Paris', 'DD/MM à HH24:MI')
$$;

-- Notifications liées au partage : nouvelle offre, offre prise, offre retirée ou expirée.
CREATE OR REPLACE FUNCTION app.notify_share() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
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

CREATE TRIGGER shares_notify AFTER INSERT OR UPDATE OF status ON app.shares
  FOR EACH ROW EXECUTE FUNCTION app.notify_share();

-- ─────────── Administration XCELL ───────────

CREATE OR REPLACE FUNCTION app.is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM app.profiles WHERE id = app.current_user_id() AND role = 'admin')
$$;

CREATE OR REPLACE FUNCTION app.admin_list_drivers(p_status app.driver_status DEFAULT NULL)
RETURNS TABLE (id uuid, display_name text, email text, phone text, company_name text, siret text, city text,
               status app.driver_status, created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN
    RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT d.id, p.display_name, p.email, p.phone, d.company_name, d.siret, d.city, d.status, d.created_at
    FROM app.drivers d JOIN app.profiles p ON p.id = d.id
    WHERE p_status IS NULL OR d.status = p_status
    ORDER BY (d.status = 'pending') DESC, d.created_at DESC
    LIMIT 500;
END $$;

CREATE OR REPLACE FUNCTION app.admin_set_driver_status(p_driver_id uuid, p_status app.driver_status, p_note text DEFAULT NULL)
RETURNS app.driver_status
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  old app.driver_status;
BEGIN
  IF NOT app.is_admin() THEN
    RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501';
  END IF;
  SELECT status INTO old FROM app.drivers WHERE id = p_driver_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Chauffeur introuvable' USING ERRCODE = 'P0002';
  END IF;
  UPDATE app.drivers SET status = p_status WHERE id = p_driver_id;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (app.current_user_id(), 'driver.status', 'drivers', p_driver_id,
          jsonb_build_object('from', old, 'to', p_status, 'note', p_note));
  IF p_status IS DISTINCT FROM old AND p_status IN ('verified', 'suspended') THEN
    INSERT INTO app.notifications (recipient_id, kind, title, body, link)
    VALUES (p_driver_id,
            CASE WHEN p_status = 'verified' THEN 'driver_verified'::app.notification_kind ELSE 'driver_suspended'::app.notification_kind END,
            CASE WHEN p_status = 'verified' THEN 'Ta fiche est validée' ELSE 'Ton compte est suspendu' END,
            CASE WHEN p_status = 'verified' THEN 'Tu peux maintenant partager des courses et en recevoir de tes collègues.'
                 ELSE 'Contacte XCELL pour en savoir plus.' END,
            '/espace');
  END IF;
  RETURN p_status;
END $$;

GRANT EXECUTE ON FUNCTION app.is_admin(), app.admin_list_drivers(app.driver_status),
  app.admin_set_driver_status(uuid, app.driver_status, text) TO app_user;

COMMIT;
