-- Fiche publique : langues, services, moyens de paiement et confort, déclarés par le chauffeur parmi une liste fermée.
-- Aucun texte libre ici, donc ni coordonnées ni promesse à relire. Liste des libellés : apps/web/src/lib/drivers/showcase-kinds.ts.
BEGIN;

CREATE TABLE app.driver_showcases (
  driver_id  uuid PRIMARY KEY REFERENCES app.drivers(id) ON DELETE CASCADE,
  facts      text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (cardinality(facts) <= 30 AND array_position(facts, NULL) IS NULL AND facts <@ ARRAY[
    'lang-fr', 'lang-en', 'lang-es', 'lang-de', 'lang-it', 'lang-pt', 'lang-nl', 'lang-ar', 'lang-zh', 'lang-ru', 'lang-lsf',
    'service-gare-aeroport', 'service-longue-distance', 'service-mise-a-disposition', 'service-professionnel', 'service-mariage', 'service-soiree', 'service-tourisme',
    'pay-carte', 'pay-especes', 'pay-virement', 'pay-cheque',
    'confort-climatisation', 'confort-chargeur', 'confort-wifi', 'confort-eau', 'confort-fauteuil-pliant'])
);
ALTER TABLE app.driver_showcases ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON app.driver_showcases TO app_user USING (driver_id = app.current_user_id()) WITH CHECK (driver_id = app.current_user_id());
REVOKE ALL ON app.driver_showcases FROM PUBLIC, app_user;
GRANT SELECT, INSERT, UPDATE ON app.driver_showcases TO app_user;

-- Chauffeurs vérifiés seulement ; un seul, ou tous ceux de l'annuaire. Serveur seulement.
CREATE FUNCTION app.public_showcases(p_slug text DEFAULT NULL) RETURNS TABLE (slug text, facts text[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT d.slug, s.facts FROM app.driver_showcases s JOIN app.drivers d ON d.id = s.driver_id
  WHERE d.status = 'verified' AND cardinality(s.facts) > 0 AND CASE WHEN p_slug IS NULL THEN d.listed ELSE d.slug = lower(p_slug) END
  LIMIT 5000
$$;
REVOKE ALL ON FUNCTION app.public_showcases(text) FROM PUBLIC;

COMMIT;
