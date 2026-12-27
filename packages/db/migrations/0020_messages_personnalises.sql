-- Relais VTC — migration 0020 : messages clients personnalisés par le chauffeur (FR et EN).
-- Sans ligne, le texte par défaut de l'appli s'applique. Le contenu est vérifié côté serveur
-- (repères connus seulement, 600 caractères au plus) ; la base garde une limite de longueur.

BEGIN;

CREATE TABLE app.message_templates (
  driver_id  uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  lang       text NOT NULL CHECK (lang IN ('fr', 'en')),
  step       text NOT NULL CHECK (step IN ('confirm', 'en_route', 'arrived', 'late', 'done', 'unavailable')),
  body       text NOT NULL CHECK (length(body) BETWEEN 1 AND 600),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (driver_id, lang, step)
);

ALTER TABLE app.message_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON app.message_templates FOR ALL TO app_user
  USING (driver_id = app.current_user_id()) WITH CHECK (driver_id = app.current_user_id());
GRANT SELECT, INSERT, UPDATE, DELETE ON app.message_templates TO app_user;

COMMIT;
