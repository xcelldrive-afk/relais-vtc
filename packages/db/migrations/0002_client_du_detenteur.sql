-- Relais VTC — migration 0002 : une course ne peut pointer que vers un client du chauffeur qui la détient.
-- Les contrôles de clé étrangère ignorent la RLS : sans cette règle, un chauffeur pourrait rattacher
-- une course au client d'un collègue en connaissant son identifiant.

BEGIN;

CREATE OR REPLACE FUNCTION app.bookings_client_owner() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NEW.client_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM app.clients c WHERE c.id = NEW.client_id AND c.owner_driver_id = NEW.owner_driver_id
  ) THEN
    RAISE EXCEPTION 'Client d''un autre chauffeur' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS bookings_client_owner ON app.bookings;
CREATE TRIGGER bookings_client_owner BEFORE INSERT OR UPDATE OF client_id ON app.bookings
  FOR EACH ROW EXECUTE FUNCTION app.bookings_client_owner();

COMMIT;
