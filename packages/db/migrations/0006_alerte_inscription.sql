-- Relais VTC — migration 0006 : un nouveau chauffeur prévient les administrateurs XCELL.

-- Hors transaction : une valeur d'énumération ajoutée ne peut servir qu'après validation.
ALTER TYPE app.notification_kind ADD VALUE IF NOT EXISTS 'driver_signup';

BEGIN;

-- Chauffeur concerné par une alerte d'administration (pour la marquer lue quand il est traité).
ALTER TABLE app.notifications ADD COLUMN about_driver_id uuid REFERENCES app.drivers(id) ON DELETE CASCADE;

CREATE OR REPLACE FUNCTION app.notify_driver_signup() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  INSERT INTO app.notifications (recipient_id, kind, title, body, link, about_driver_id)
  SELECT p.id, 'driver_signup', 'Nouveau chauffeur à vérifier',
         NEW.company_name || COALESCE(' · ' || NULLIF(NEW.city, ''), ''),
         '/admin/chauffeurs?statut=pending', NEW.id
  FROM app.profiles p
  WHERE p.role = 'admin' AND p.id <> NEW.id;
  RETURN NEW;
END $$;

CREATE TRIGGER drivers_notify_signup AFTER INSERT ON app.drivers
FOR EACH ROW WHEN (NEW.status = 'pending') EXECUTE FUNCTION app.notify_driver_signup();

-- Même fonction qu'en 0004, plus : l'alerte d'inscription passe en lue dès que le chauffeur est traité.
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
  IF p_status <> 'pending' THEN
    UPDATE app.notifications SET read_at = now()
    WHERE kind = 'driver_signup' AND about_driver_id = p_driver_id AND read_at IS NULL;
  END IF;
  RETURN p_status;
END $$;

-- Chauffeurs déjà inscrits et encore à vérifier : les administrateurs sont prévenus une fois.
INSERT INTO app.notifications (recipient_id, kind, title, body, link, about_driver_id)
SELECT a.id, 'driver_signup', 'Nouveau chauffeur à vérifier',
       d.company_name || COALESCE(' · ' || NULLIF(d.city, ''), ''), '/admin/chauffeurs?statut=pending', d.id
FROM app.drivers d
JOIN app.profiles a ON a.role = 'admin' AND a.id <> d.id
WHERE d.status = 'pending'
  AND NOT EXISTS (SELECT 1 FROM app.notifications n WHERE n.kind = 'driver_signup' AND n.about_driver_id = d.id AND n.recipient_id = a.id);

COMMIT;
