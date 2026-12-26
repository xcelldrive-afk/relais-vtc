-- Un choix privé du chauffeur. Ce consentement seul ne constitue jamais une connexion Meta.
BEGIN;
CREATE TABLE app.driver_whatsapp_preferences (
  driver_id uuid PRIMARY KEY REFERENCES app.drivers(id) ON DELETE CASCADE,
  opted_in boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE app.driver_whatsapp_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON app.driver_whatsapp_preferences TO app_user USING (driver_id = app.current_user_id()) WITH CHECK (driver_id = app.current_user_id());
REVOKE ALL ON app.driver_whatsapp_preferences FROM PUBLIC, app_user;
GRANT SELECT, INSERT, UPDATE ON app.driver_whatsapp_preferences TO app_user;
COMMIT;
