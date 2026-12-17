-- Relais VTC — migration 0019 : changer l'heure d'une course (vol retardé, client en avance…).
-- Permis au détenteur tant que la course n'a pas démarré (brouillon, devis, confirmée, acceptée), vers une heure future,
-- et pas pendant une proposition ouverte aux collègues (ils l'ont évaluée à l'ancienne heure).
-- Le prix ne change pas (il ne dépend pas de l'heure). Le collègue qui roule est prévenu ; chaque changement est journalisé.

BEGIN;

CREATE OR REPLACE FUNCTION app.bookings_reschedule() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE who text;
BEGIN
  IF NEW.pickup_at IS NOT DISTINCT FROM OLD.pickup_at THEN RETURN NEW; END IF;
  IF OLD.status NOT IN ('draft', 'quoted', 'confirmed', 'accepted') THEN
    RAISE EXCEPTION 'Course démarrée ou close : l''heure ne change plus' USING ERRCODE = 'P0001';
  END IF;
  IF NEW.pickup_at <= now() THEN
    RAISE EXCEPTION 'Nouvelle heure dans le passé' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM app.shares s WHERE s.booking_id = OLD.id AND s.status = 'offered' AND s.expires_at > now()) THEN
    RAISE EXCEPTION 'Proposition en cours : retire-la avant de changer l''heure' USING ERRCODE = 'P0001';
  END IF;
  IF NEW.assigned_driver_id IS NOT NULL AND NEW.assigned_driver_id <> NEW.owner_driver_id THEN
    SELECT company_name INTO who FROM app.drivers WHERE id = NEW.owner_driver_id;
    INSERT INTO app.notifications (recipient_id, kind, title, body, link)
    VALUES (NEW.assigned_driver_id, 'ride_status', 'Heure modifiée',
            who || ' · course du ' || app.fmt_paris(OLD.pickup_at) || ' déplacée au ' || app.fmt_paris(NEW.pickup_at),
            '/espace/courses/' || NEW.id);
  END IF;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id)
  VALUES (app.current_user_id(), 'booking.rescheduled', 'bookings', NEW.id);
  RETURN NEW;
END $$;

CREATE TRIGGER bookings_reschedule BEFORE UPDATE OF pickup_at ON app.bookings
  FOR EACH ROW EXECUTE FUNCTION app.bookings_reschedule();

COMMIT;
