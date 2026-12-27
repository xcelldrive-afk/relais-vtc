-- Relais VTC — migration 0025 : courses des plateformes (comptes du chauffeur).
-- Le chauffeur enregistre une course reçue de son propre compte Booking.com Taxi, Transferz, Welcome Pickups,
-- Transfeero… avec la référence de la plateforme et le montant que la plateforme lui verse, repris tel quel
-- (jamais recalculé avec sa grille). Pas de client dans son fichier : le passager est celui de la plateforme.
-- Une même référence ne s'enregistre qu'une fois par plateforme et par chauffeur. Plateforme et référence ne
-- changent plus. À la clôture : registre écrit comme d'habitude, mais aucune facture de transport du détenteur
-- (la plateforme facture le passager ; la facture à la plateforme dépend du contrat). Une course de plateforme
-- partagée garde la facture de sous-traitance du collègue au détenteur.

BEGIN;

CREATE TYPE app.ride_platform AS ENUM (
  'booking_taxi', 'transferz', 'welcome_pickups', 'transfeero', 'gettransfer', 'mozio', 'jayride', 'holidaytaxis', 'autre'
);

ALTER TABLE app.bookings
  ADD COLUMN platform     app.ride_platform,
  ADD COLUMN platform_ref text CHECK (platform_ref IS NULL OR char_length(platform_ref) BETWEEN 1 AND 60),
  ADD CONSTRAINT bookings_platform_source CHECK ((source = 'platform') = (platform IS NOT NULL)),
  ADD CONSTRAINT bookings_platform_ref_needs_platform CHECK (platform_ref IS NULL OR platform IS NOT NULL);

CREATE UNIQUE INDEX bookings_platform_ref_once ON app.bookings (owner_driver_id, platform, lower(platform_ref))
  WHERE platform_ref IS NOT NULL;

CREATE OR REPLACE FUNCTION app.bookings_platform_fixed() RETURNS trigger
LANGUAGE plpgsql SET search_path = app, pg_temp AS $$
BEGIN
  IF NEW.platform IS DISTINCT FROM OLD.platform OR NEW.platform_ref IS DISTINCT FROM OLD.platform_ref THEN
    RAISE EXCEPTION 'La plateforme et la référence d''une course ne changent pas' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER bookings_platform_fixed BEFORE UPDATE OF platform, platform_ref ON app.bookings
  FOR EACH ROW EXECUTE FUNCTION app.bookings_platform_fixed();

-- Le chauffeur crée ses courses perso et celles de ses comptes de plateforme, rien d'autre.
DROP POLICY owner_insert ON app.bookings;
CREATE POLICY owner_insert ON app.bookings FOR INSERT TO app_user
  WITH CHECK (owner_driver_id = app.current_user_id() AND source IN ('own', 'platform')
              AND (assigned_driver_id IS NULL OR assigned_driver_id = app.current_user_id())
              AND status IN ('draft', 'quoted'));

-- Clôture : comme en 0008, sans facture de transport du détenteur pour une course de plateforme.
CREATE OR REPLACE FUNCTION app.close_ride(p_booking_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  b  app.bookings;
  pv app.price_versions;
  sh app.shares;
  sp record;
  client text;
  owner_company text;
BEGIN
  SELECT * INTO b FROM app.bookings WHERE id = p_booking_id;
  IF NOT FOUND OR b.status <> 'completed' THEN RETURN; END IF;
  SELECT * INTO pv FROM app.price_versions WHERE id = b.price_version_id;
  SELECT * INTO sh FROM app.shares WHERE booking_id = b.id AND status = 'accepted';

  PERFORM app.record_booking_settlement(b.id, 'settle:' || b.id, true);

  IF b.source <> 'platform'
     AND NOT EXISTS (SELECT 1 FROM app.documents WHERE booking_id = b.id AND kind = 'facture' AND issuer_driver_id = b.owner_driver_id) THEN
    SELECT full_name INTO client FROM app.clients WHERE id = b.client_id;
    INSERT INTO app.documents (booking_id, kind, issuer_driver_id, recipient_label, number, title, amount_cents, vat_bp, test_mode)
    VALUES (b.id, 'facture', b.owner_driver_id, COALESCE(client, 'Client'),
            app.next_document_number(b.owner_driver_id, 'facture'), 'Facture de transport', pv.total_cents,
            app.transport_vat_bp(b.owner_driver_id), true);
  END IF;

  IF sh.id IS NOT NULL AND b.assigned_driver_id IS DISTINCT FROM b.owner_driver_id
     AND NOT EXISTS (SELECT 1 FROM app.documents WHERE booking_id = b.id AND kind = 'facture' AND issuer_driver_id = b.assigned_driver_id) THEN
    SELECT * INTO sp FROM app.compute_split(pv.total_cents, 500, sh.commission_bp);
    SELECT company_name INTO owner_company FROM app.drivers WHERE id = b.owner_driver_id;
    INSERT INTO app.documents (booking_id, kind, issuer_driver_id, recipient_label, number, title, amount_cents, vat_bp, test_mode)
    VALUES (b.id, 'facture', b.assigned_driver_id, owner_company,
            app.next_document_number(b.assigned_driver_id, 'facture'), 'Facture de sous-traitance', sp.driver_cents,
            app.transport_vat_bp(b.assigned_driver_id), true);
  END IF;
END $$;

COMMIT;
