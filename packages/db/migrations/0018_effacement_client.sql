-- Relais VTC — migration 0018 : droit à l'effacement d'un client (RGPD, article 17).
-- Le chauffeur efface les données personnelles d'un de ses clients : nom, téléphone, e-mail, société, notes,
-- passager des courses, messages et notes des courses, nom dans ses notifications.
-- Gardés pour l'obligation comptable (10 ans) : les factures émises et le détail des courses (dates, adresses, prix).
-- Refusé tant que le client a une course en cours ou à venir.

BEGIN;

CREATE OR REPLACE FUNCTION app.client_erase(p_client uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  uid uuid := app.current_user_id();
  c app.clients;
  erased constant text := 'Client effacé';
BEGIN
  SELECT * INTO c FROM app.clients WHERE id = p_client AND owner_driver_id = uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Client introuvable' USING ERRCODE = 'P0002'; END IF;
  IF EXISTS (SELECT 1 FROM app.bookings b WHERE b.client_id = c.id
             AND b.status IN ('draft', 'quoted', 'confirmed', 'accepted', 'en_route', 'arrived', 'on_board')) THEN
    RAISE EXCEPTION 'Courses en cours ou à venir' USING ERRCODE = 'P0001';
  END IF;
  UPDATE app.booking_passengers SET full_name = erased, phone = NULL
   WHERE booking_id IN (SELECT id FROM app.bookings WHERE client_id = c.id);
  UPDATE app.bookings SET client_message = NULL, driver_notes = NULL WHERE client_id = c.id;
  IF length(c.full_name) >= 3 THEN
    UPDATE app.notifications SET body = replace(body, c.full_name, erased)
     WHERE recipient_id = uid AND strpos(body, c.full_name) > 0;
  END IF;
  UPDATE app.clients SET full_name = erased, phone = NULL, email = NULL, company = NULL, notes = NULL WHERE id = c.id;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id) VALUES (uid, 'client.erased', 'clients', c.id);
END $$;

REVOKE ALL ON FUNCTION app.client_erase(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.client_erase(uuid) TO app_user;

COMMIT;
