-- Relais VTC — migration 0007 : suivi de la course, notifications de statut, clôture (répartition et factures, mode test).

-- Hors transaction : une valeur d'énumération ajoutée ne peut servir qu'après validation.
ALTER TYPE app.notification_kind ADD VALUE IF NOT EXISTS 'ride_status';

BEGIN;

-- Documents : intitulé, montant TTC et taux de TVA pour les factures ; tout reste en mode test pour l'instant.
ALTER TABLE app.documents
  ADD COLUMN title        text,
  ADD COLUMN amount_cents bigint CHECK (amount_cents IS NULL OR amount_cents >= 0),
  ADD COLUMN vat_bp       integer CHECK (vat_bp IS NULL OR vat_bp BETWEEN 0 AND 10000),
  ADD COLUMN test_mode    boolean NOT NULL DEFAULT true;

-- Le chauffeur qui roule lit ses propres documents et les bons de la course, jamais la facture du détenteur (prix du client).
DROP POLICY read_related ON app.documents;
CREATE POLICY read_related ON app.documents FOR SELECT TO app_user
  USING (issuer_driver_id = app.current_user_id() OR app.owns_booking(booking_id)
         OR (kind IN ('bon_reservation', 'bon_commande') AND EXISTS (
               SELECT 1 FROM app.bookings b WHERE b.id = booking_id AND b.assigned_driver_id = app.current_user_id())));

-- Clôture d'une course terminée : répartition au registre et factures. Idempotente.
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

  -- Celui qui détient le client le facture (transport, TVA 10 %).
  IF NOT EXISTS (SELECT 1 FROM app.documents WHERE booking_id = b.id AND kind = 'facture' AND issuer_driver_id = b.owner_driver_id) THEN
    SELECT full_name INTO client FROM app.clients WHERE id = b.client_id;
    INSERT INTO app.documents (booking_id, kind, issuer_driver_id, recipient_label, number, title, amount_cents, vat_bp, test_mode)
    VALUES (b.id, 'facture', b.owner_driver_id, COALESCE(client, 'Client'),
            app.next_document_number(b.owner_driver_id, 'facture'), 'Facture de transport', pv.total_cents, 1000, true);
  END IF;

  -- Course partagée : le chauffeur qui roule facture le détenteur (sous-traitance), pour ce qu'il reçoit.
  IF sh.id IS NOT NULL AND b.assigned_driver_id IS DISTINCT FROM b.owner_driver_id
     AND NOT EXISTS (SELECT 1 FROM app.documents WHERE booking_id = b.id AND kind = 'facture' AND issuer_driver_id = b.assigned_driver_id) THEN
    SELECT * INTO sp FROM app.compute_split(pv.total_cents, 500, sh.commission_bp);
    SELECT company_name INTO owner_company FROM app.drivers WHERE id = b.owner_driver_id;
    INSERT INTO app.documents (booking_id, kind, issuer_driver_id, recipient_label, number, title, amount_cents, vat_bp, test_mode)
    VALUES (b.id, 'facture', b.assigned_driver_id, owner_company,
            app.next_document_number(b.assigned_driver_id, 'facture'), 'Facture de sous-traitance', sp.driver_cents, 1000, true);
  END IF;
END $$;

-- À chaque changement de statut : prévenir l'autre chauffeur de la course, et clôturer à la fin.
CREATE OR REPLACE FUNCTION app.on_ride_status() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  shared boolean := NEW.assigned_driver_id IS NOT NULL AND NEW.assigned_driver_id <> NEW.owner_driver_id;
  who text;
  title text;
BEGIN
  IF shared AND NEW.status IN ('en_route', 'arrived', 'on_board', 'completed', 'no_show') THEN
    SELECT company_name INTO who FROM app.drivers WHERE id = NEW.assigned_driver_id;
    title := CASE NEW.status
      WHEN 'en_route'  THEN 'Ton collègue est en route'
      WHEN 'arrived'   THEN 'Ton collègue est sur place'
      WHEN 'on_board'  THEN 'Client à bord'
      WHEN 'completed' THEN 'Course terminée'
      ELSE 'Client absent' END;
    INSERT INTO app.notifications (recipient_id, kind, title, body, link)
    VALUES (NEW.owner_driver_id, 'ride_status', title,
            who || ' · course du ' || app.fmt_paris(NEW.pickup_at), '/espace/courses/' || NEW.id);
  ELSIF shared AND NEW.status = 'cancelled' THEN
    SELECT company_name INTO who FROM app.drivers WHERE id = NEW.owner_driver_id;
    INSERT INTO app.notifications (recipient_id, kind, title, body, link)
    VALUES (NEW.assigned_driver_id, 'ride_status', 'Course annulée',
            who || ' a annulé la course du ' || app.fmt_paris(NEW.pickup_at), '/espace/courses/' || NEW.id);
  END IF;
  IF NEW.status = 'completed' THEN
    PERFORM app.close_ride(NEW.id);
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER bookings_on_status AFTER UPDATE OF status ON app.bookings
FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status) EXECUTE FUNCTION app.on_ride_status();

-- Répartition et clôture : déclencheur et serveur seulement, jamais un chauffeur directement.
REVOKE ALL ON FUNCTION app.close_ride(uuid), app.record_booking_settlement(uuid, text, boolean) FROM PUBLIC;

COMMIT;
