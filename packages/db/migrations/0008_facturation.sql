-- Relais VTC — migration 0008 : informations de facturation, TVA selon le régime, données des documents PDF.

BEGIN;

ALTER TABLE app.drivers
  ADD COLUMN billing_address text CHECK (billing_address IS NULL OR length(billing_address) BETWEEN 5 AND 300),
  ADD COLUMN vat_regime      text CHECK (vat_regime IS NULL OR vat_regime IN ('franchise', 'assujetti')),
  ADD COLUMN vat_number      text CHECK (vat_number IS NULL OR vat_number ~ '^FR[0-9A-Z]{2}[0-9]{9}$'),
  ADD COLUMN vtc_registry    text CHECK (vtc_registry IS NULL OR length(vtc_registry) BETWEEN 5 AND 40);
ALTER TABLE app.vehicles
  ADD COLUMN plate text CHECK (plate IS NULL OR length(plate) BETWEEN 4 AND 15);

GRANT UPDATE (billing_address, vat_regime, vat_number, vtc_registry) ON app.drivers TO app_user;

-- Taux de TVA d'une facture de transport selon le régime de l'émetteur (inconnu : vide, à compléter).
CREATE OR REPLACE FUNCTION app.transport_vat_bp(p_driver_id uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT CASE vat_regime WHEN 'franchise' THEN 0 WHEN 'assujetti' THEN 1000 ELSE NULL END
  FROM app.drivers WHERE id = p_driver_id
$$;

-- Même clôture qu'en 0007, avec le taux de TVA de chaque émetteur, figé à l'émission.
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

  IF NOT EXISTS (SELECT 1 FROM app.documents WHERE booking_id = b.id AND kind = 'facture' AND issuer_driver_id = b.owner_driver_id) THEN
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

-- Tout ce qu'il faut pour le PDF d'un document, seulement pour qui peut le lire (même règle que la lecture des documents).
CREATE OR REPLACE FUNCTION app.document_pdf_data(p_document_id uuid)
RETURNS TABLE (
  kind app.document_kind, title text, number text, issued_at timestamptz, amount_cents bigint, vat_bp integer, test_mode boolean,
  recipient text,
  seller_name text, seller_address text, seller_siret text, seller_vat_regime text, seller_vat_number text, seller_vtc_registry text,
  booking_reference text, booked_at timestamptz, pickup_address text, dropoff_address text, pickup_at timestamptz, passengers smallint,
  vehicle_label text, vehicle_plate text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT d.kind, d.title, d.number, d.issued_at, d.amount_cents, d.vat_bp, d.test_mode,
         d.recipient_label,
         s.company_name, s.billing_address, s.siret, s.vat_regime, s.vat_number, s.vtc_registry,
         b.reference, b.created_at, b.pickup_address, b.dropoff_address, b.pickup_at, b.passengers,
         v.make || ' ' || v.model, v.plate
  FROM app.documents d
  JOIN app.bookings b ON b.id = d.booking_id
  LEFT JOIN app.drivers s ON s.id = d.issuer_driver_id
  LEFT JOIN LATERAL (
    SELECT make, model, plate FROM app.vehicles
    WHERE driver_id = COALESCE(b.assigned_driver_id, b.owner_driver_id) AND is_active
    ORDER BY created_at LIMIT 1
  ) v ON true
  WHERE d.id = p_document_id
    AND (d.issuer_driver_id = app.current_user_id()
         OR b.owner_driver_id = app.current_user_id()
         OR (d.kind IN ('bon_reservation', 'bon_commande') AND b.assigned_driver_id = app.current_user_id()))
$$;

REVOKE ALL ON FUNCTION app.document_pdf_data(uuid), app.transport_vat_bp(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.document_pdf_data(uuid) TO app_user;

COMMIT;
