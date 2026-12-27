-- Relais VTC — migration 0016 : espace partenaire par lien secret (/partenaire/<jeton>).
-- Le chauffeur ouvre, renouvelle ou ferme l'accès ; le partenaire voit son lien de réservation et ses courses
-- du mois (date, référence, état, montant, commission), jamais le nom ni le téléphone des clients.

BEGIN;

ALTER TABLE app.partners
  ADD COLUMN portal_token text UNIQUE CHECK (portal_token IS NULL OR portal_token ~ '^[A-Za-z0-9_-]{24}$');
-- app_user ne peut pas écrire portal_token (droits par colonne de 0011) : seule la fonction ci-dessous le change.

-- Ouvre (nouveau jeton, l'ancien lien cesse de marcher) ou ferme l'espace d'un partenaire du chauffeur connecté.
CREATE OR REPLACE FUNCTION app.partner_portal_set(p_partner uuid, p_open boolean) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  uid uuid := app.current_user_id();
  t text;
BEGIN
  UPDATE app.partners
     SET portal_token = CASE WHEN p_open THEN translate(encode(public.gen_random_bytes(18), 'base64'), '+/', '-_') END
   WHERE id = p_partner AND owner_driver_id = uid
  RETURNING portal_token INTO t;
  IF NOT FOUND THEN RAISE EXCEPTION 'Partenaire introuvable' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id)
  VALUES (uid, CASE WHEN p_open THEN 'partner.portal_opened' ELSE 'partner.portal_closed' END, 'partners', p_partner);
  RETURN t;
END $$;

-- En-tête de l'espace : partenaire actif seulement.
CREATE OR REPLACE FUNCTION app.public_partner_portal(p_token text)
RETURNS TABLE (partner_name text, partner_code text, commission_bp integer, driver_company text, driver_slug text,
               driver_verified boolean, billing_address text, siret text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT p.name, p.code, p.commission_bp, d.company_name, d.slug, d.status = 'verified', d.billing_address, d.siret
  FROM app.partners p JOIN app.drivers d ON d.id = p.owner_driver_id
  WHERE p.portal_token = p_token AND p.active
$$;

-- Courses apportées sur un mois (heure de Paris), annulées exclues. Aucune donnée de client.
CREATE OR REPLACE FUNCTION app.public_partner_portal_rides(p_token text, p_month date)
RETURNS TABLE (pickup_at timestamptz, reference text, status app.booking_status, total_cents bigint, commission_bp integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT b.pickup_at, b.reference, b.status, pv.total_cents, b.partner_commission_bp
  FROM app.partners p
  JOIN app.bookings b ON b.partner_id = p.id AND b.owner_driver_id = p.owner_driver_id
  LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
  WHERE p.portal_token = p_token AND p.active AND b.status <> 'cancelled'
    AND b.pickup_at >= (date_trunc('month', p_month)::timestamp AT TIME ZONE 'Europe/Paris')
    AND b.pickup_at <  ((date_trunc('month', p_month) + interval '1 month')::timestamp AT TIME ZONE 'Europe/Paris')
  ORDER BY b.pickup_at
$$;

REVOKE ALL ON FUNCTION app.partner_portal_set(uuid, boolean), app.public_partner_portal(text),
  app.public_partner_portal_rides(text, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.partner_portal_set(uuid, boolean) TO app_user;

-- « partenaire » devient une page du site : plus un lien de chauffeur possible.
ALTER TABLE app.drivers DROP CONSTRAINT drivers_slug_not_reserved;
ALTER TABLE app.drivers ADD CONSTRAINT drivers_slug_not_reserved CHECK (slug NOT IN (
  'espace', 'admin', 'devis', 'api', 'connexion', 'inscription', 'bienvenue', 'simulateur', 'auth', 'compte', 'aide', 'contact',
  'mentions-legales', 'confidentialite', 'cgu', 'cgv', 'chauffeurs', 'chauffeur', 'reserver', 'reservation', 'partenaires', 'entreprises',
  'plateformes', 'assistance', 'tarifs', 'blog', 'robots.txt', 'sitemap.xml', 'favicon.ico', 'manifest.webmanifest', 'suivi', 'partenaire'));

COMMIT;
