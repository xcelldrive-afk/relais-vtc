-- Bon de commande réglementaire et factures en règle (demande de Mehdi du 28/12/2026).
-- Bon : justificatif de la réservation préalable (art. R. 3120-2 du Code des transports, arrêté du 6 août 2025). Il existe pour toute course confirmée,
-- toujours à jour, à montrer sur l'écran ou en PDF. Facture : société, client et lignes figés à l'émission, client professionnel, série de test à part.
BEGIN;

-- ─────────── Bon de commande ───────────

-- L'exploitant est celui qui conduit. L'heure de réservation est celle enregistrée par l'appli : personne ne peut la saisir ni la corriger.
CREATE FUNCTION app.order_form(b app.bookings, p_price boolean) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT jsonb_build_object('reference', b.reference, 'seller', app.seller_card(d.id), 'sellerPhone', pr.phone, 'sellerEmail', pr.email, 'driver', pr.display_name,
    'client', COALESCE(p.full_name, c.full_name), 'phone', COALESCE(p.phone, c.phone),
    'bookedAt', COALESCE((SELECT o.created_at FROM app.orders o WHERE o.booking_id = b.id), (SELECT max(q.accepted_at) FROM app.quotes q WHERE q.booking_id = b.id), b.created_at),
    'pickupAt', b.pickup_at, 'pickup', b.pickup_address, 'dropoff', b.dropoff_address, 'passengers', b.passengers, 'luggage', b.luggage,
    'vehicle', v.make || ' ' || v.model, 'plate', v.plate,
    'totalCents', CASE WHEN p_price THEN (SELECT pv.total_cents FROM app.price_versions pv WHERE pv.id = b.price_version_id) END,
    'logo', encode(l.logo, 'base64'), 'logoType', l.logo_type)
  FROM app.drivers d JOIN app.profiles pr ON pr.id = d.id LEFT JOIN app.driver_letterheads l ON l.driver_id = d.id
  LEFT JOIN app.clients c ON c.id = b.client_id
  LEFT JOIN LATERAL (SELECT x.full_name, x.phone FROM app.booking_passengers x WHERE x.booking_id = b.id LIMIT 1) p ON true
  LEFT JOIN LATERAL (SELECT x.make, x.model, x.plate FROM app.vehicles x WHERE x.driver_id = d.id AND x.is_active ORDER BY x.created_at LIMIT 1) v ON true
  WHERE d.id = COALESCE(b.assigned_driver_id, b.owner_driver_id)
$$;

-- Le collègue qui conduit n'a pas le prix du client, et perd le bon une fois la course finie, comme le nom et le téléphone.
CREATE FUNCTION app.my_order_form(p_booking uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT app.order_form(b, b.owner_driver_id = app.current_user_id()) FROM app.bookings b
  WHERE b.id = p_booking AND (
    (b.owner_driver_id = app.current_user_id() AND b.status IN ('confirmed', 'accepted', 'en_route', 'arrived', 'on_board', 'completed', 'no_show'))
    OR (b.assigned_driver_id = app.current_user_id() AND b.status IN ('accepted', 'en_route', 'arrived', 'on_board')))
$$;

-- Le client, avec son lien de suivi, quand son chauffeur fait la course lui-même.
CREATE FUNCTION app.public_order_form(p_token text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT app.order_form(b, true) FROM app.bookings b
  WHERE b.tracking_token = p_token AND b.source IN ('own', 'public') AND b.status IN ('confirmed', 'accepted', 'en_route', 'arrived', 'on_board', 'completed')
    AND COALESCE(b.assigned_driver_id, b.owner_driver_id) = b.owner_driver_id AND app.seller_ready(b.owner_driver_id)
$$;

-- ─────────── Client professionnel ───────────

ALTER TABLE app.clients
  ADD COLUMN billing_address text CHECK (length(billing_address) BETWEEN 5 AND 300),
  ADD COLUMN billing_siret   text CHECK (billing_siret ~ '^([0-9]{9}|[0-9]{14})$');

-- Demandé par le client sur son suivi, pour une course. Recopié sur la facture, puis effacé.
CREATE TABLE app.booking_billing (
  booking_id uuid PRIMARY KEY REFERENCES app.bookings(id) ON DELETE CASCADE,
  company    text NOT NULL CHECK (length(company) BETWEEN 2 AND 120),
  address    text NOT NULL CHECK (length(address) BETWEEN 5 AND 300),
  siret      text CHECK (siret ~ '^([0-9]{9}|[0-9]{14})$'),
  at         timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE app.booking_billing ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.booking_billing FROM PUBLIC, app_user;

CREATE FUNCTION app.public_billing(p_token text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT jsonb_build_object('company', x.company, 'address', x.address, 'siret', x.siret) FROM app.bookings b LEFT JOIN app.booking_billing x ON x.booking_id = b.id
  WHERE b.tracking_token = p_token AND b.source IN ('own', 'public') AND b.status IN ('confirmed', 'accepted', 'en_route', 'arrived', 'on_board')
$$;
CREATE FUNCTION app.public_set_billing(p_token text, p_company text, p_address text, p_siret text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE bid uuid;
BEGIN
  SELECT b.id INTO bid FROM app.bookings b WHERE b.tracking_token = p_token AND b.source IN ('own', 'public') AND b.status IN ('confirmed', 'accepted', 'en_route', 'arrived', 'on_board') FOR UPDATE;
  IF bid IS NULL THEN RETURN false; END IF;
  IF NULLIF(btrim(p_company), '') IS NULL THEN DELETE FROM app.booking_billing WHERE booking_id = bid; RETURN true; END IF;
  INSERT INTO app.booking_billing (booking_id, company, address, siret) VALUES (bid, btrim(p_company), btrim(p_address), NULLIF(p_siret, ''))
  ON CONFLICT (booking_id) DO UPDATE SET company = EXCLUDED.company, address = EXCLUDED.address, siret = EXCLUDED.siret, at = now();
  RETURN true;
END $$;

-- Effacer un client efface aussi sa société ; une course annulée ou effacée ne garde rien.
CREATE FUNCTION app.client_billing_erase() RETURNS trigger LANGUAGE plpgsql SET search_path = app, pg_temp AS $$
BEGIN
  IF NEW.full_name = 'Client effacé' THEN NEW.company := NULL; NEW.billing_address := NULL; NEW.billing_siret := NULL; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER client_billing_erase BEFORE UPDATE ON app.clients FOR EACH ROW EXECUTE FUNCTION app.client_billing_erase();
CREATE FUNCTION app.booking_billing_erase() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NEW.status = 'cancelled' OR NEW.pickup_address = 'Adresse effacée' THEN DELETE FROM app.booking_billing WHERE booking_id = NEW.id; END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER booking_billing_erase AFTER UPDATE OF status, pickup_address ON app.bookings FOR EACH ROW EXECUTE FUNCTION app.booking_billing_erase();

-- ─────────── Factures : figées à l'émission ───────────

ALTER TABLE app.documents ADD COLUMN seller jsonb, ADD COLUMN recipient jsonb, ADD COLUMN lines jsonb;
COMMENT ON COLUMN app.documents.seller IS 'Société telle qu''imprimée. Vide tant que la fiche du chauffeur est incomplète : la facture n''est alors pas remise (0119).';

-- Transport, options et attente, chacun avec sa quantité et son prix TTC en centimes (quantité en centièmes, comme les factures libres).
CREATE FUNCTION app.invoice_lines(b app.bookings, p_title text, p_amount bigint, p_own boolean) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  extras jsonb := '[]'; rest bigint := p_amount; r record; waited bigint; slice int;
  ride text := CASE WHEN p_title ILIKE '%sous-traitance%' THEN 'Sous-traitance de transport de personnes' ELSE 'Transport de personnes' END
    || CASE WHEN b.status = 'no_show' THEN ', client absent au rendez-vous' ELSE '' END;
  trip text := ' : ' || b.pickup_address || ' -> ' || b.dropoff_address || ', le ' || to_char(b.pickup_at AT TIME ZONE 'Europe/Paris', 'DD/MM/YYYY à HH24:MI');
BEGIN
  waited := COALESCE(b.waiting_billed_cents, 0);
  IF p_own AND b.status = 'completed' THEN
    FOR r IN SELECT o.kind::text AS kind, o.quantity, x.label, (x.cents)::bigint AS cents
             FROM app.price_versions pv CROSS JOIN LATERAL jsonb_to_recordset(CASE WHEN jsonb_typeof(pv.breakdown->'lines') = 'array' THEN pv.breakdown->'lines' ELSE '[]' END) AS x(label text, cents numeric)
             JOIN app.booking_options o ON o.booking_id = b.id AND x.label LIKE CASE o.kind::text WHEN 'baby_seat' THEN 'Siège bébé' WHEN 'child_seat' THEN 'Siège enfant' WHEN 'booster' THEN 'Rehausseur'
               WHEN 'welcome_sign' THEN 'Pancarte d''accueil' WHEN 'waiting' THEN 'Attente' WHEN 'luggage' THEN 'Bagage supplémentaire' WHEN 'pet' THEN 'Animal' END || '%'
             WHERE pv.id = b.price_version_id LOOP
      CONTINUE WHEN r.quantity < 1 OR r.cents < 0 OR r.cents % r.quantity <> 0;
      extras := extras || jsonb_build_object('label', regexp_replace(r.label, ' [×x(].*$', ''), 'qty', r.quantity * 100, 'unit', r.cents / r.quantity); rest := rest - r.cents;
    END LOOP;
    IF waited > 0 THEN
      slice := NULLIF(b.waiting_slice_cents, 0);
      extras := extras || CASE WHEN slice IS NOT NULL AND waited % slice = 0 THEN jsonb_build_object('label', 'Attente, par tranche de 15 minutes', 'qty', waited / slice * 100, 'unit', slice)
        ELSE jsonb_build_object('label', 'Attente', 'qty', 100, 'unit', waited) END;
      rest := rest - waited;
    END IF;
  END IF;
  -- Prix convenu à la main ou décompte qui ne tombe pas juste : une seule ligne, au montant exact.
  IF rest <= 0 THEN extras := '[]'; rest := p_amount; END IF;
  RETURN jsonb_build_array(jsonb_build_object('label', ride || CASE WHEN waited > 0 AND b.status = 'completed' AND (NOT p_own OR extras = '[]') THEN ', attente comprise' ELSE '' END || trip, 'qty', 100, 'unit', rest)) || extras;
END $$;

CREATE FUNCTION app.invoice_snapshot() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE b app.bookings; c app.clients; x app.booking_billing;
BEGIN
  IF NEW.kind <> 'facture' OR NEW.amount_cents IS NULL OR NEW.issuer_driver_id IS NULL THEN RETURN NEW; END IF;
  NEW.test_mode := NOT (SELECT live FROM app.billing_settings);
  IF app.seller_ready(NEW.issuer_driver_id) THEN NEW.seller := app.seller_card(NEW.issuer_driver_id); END IF;
  SELECT * INTO b FROM app.bookings WHERE id = NEW.booking_id;
  NEW.lines := app.invoice_lines(b, COALESCE(NEW.title, ''), NEW.amount_cents, NEW.issuer_driver_id = b.owner_driver_id);
  IF NEW.issuer_driver_id <> b.owner_driver_id THEN
    -- Sous-traitance : le client de la facture est le collègue qui a partagé la course.
    NEW.recipient := (SELECT jsonb_build_object('name', s->>'name', 'address', s->>'address', 'siret', s->>'siret', 'vat', s->>'vatNumber') FROM (SELECT app.seller_card(b.owner_driver_id) AS s) y);
  ELSIF b.source IN ('own', 'public') THEN
    SELECT * INTO c FROM app.clients WHERE id = b.client_id;
    SELECT * INTO x FROM app.booking_billing WHERE booking_id = b.id;
    IF x.booking_id IS NOT NULL THEN NEW.recipient := jsonb_build_object('name', x.company, 'contact', c.full_name, 'address', x.address, 'siret', x.siret);
    ELSIF c.company IS NOT NULL AND c.billing_address IS NOT NULL THEN NEW.recipient := jsonb_build_object('name', c.company, 'contact', c.full_name, 'address', c.billing_address, 'siret', c.billing_siret);
    ELSE NEW.recipient := jsonb_build_object('name', NEW.recipient_label, 'address', c.billing_address); END IF;
    NEW.recipient_label := NEW.recipient->>'name';
    DELETE FROM app.booking_billing WHERE booking_id = b.id;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER invoice_snapshot BEFORE INSERT ON app.documents FOR EACH ROW EXECUTE FUNCTION app.invoice_snapshot();

-- Une facture émise ne change plus. Seule la société encore absente peut être complétée, une fois.
CREATE FUNCTION app.invoice_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = app, pg_temp AS $$
BEGIN
  IF OLD.kind = 'facture' AND ((NEW.number, NEW.issued_at, NEW.amount_cents, NEW.title, NEW.recipient_label, NEW.test_mode, NEW.booking_id, NEW.issuer_driver_id, NEW.recipient, NEW.lines)
       IS DISTINCT FROM (OLD.number, OLD.issued_at, OLD.amount_cents, OLD.title, OLD.recipient_label, OLD.test_mode, OLD.booking_id, OLD.issuer_driver_id, OLD.recipient, OLD.lines)
     OR (OLD.seller IS NOT NULL AND NEW.seller IS DISTINCT FROM OLD.seller) OR (OLD.vat_bp IS NOT NULL AND NEW.vat_bp IS DISTINCT FROM OLD.vat_bp)) THEN
    RAISE EXCEPTION 'Une facture émise ne change plus' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER invoice_guard BEFORE UPDATE ON app.documents FOR EACH ROW EXECUTE FUNCTION app.invoice_guard();

CREATE FUNCTION app.complete_invoices() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE did uuid := CASE WHEN TG_TABLE_NAME = 'drivers' THEN (to_jsonb(NEW)->>'id')::uuid ELSE (to_jsonb(NEW)->>'driver_id')::uuid END;
BEGIN
  IF app.seller_ready(did) THEN
    UPDATE app.documents SET seller = app.seller_card(did), vat_bp = COALESCE(vat_bp, app.transport_vat_bp(did)) WHERE issuer_driver_id = did AND kind = 'facture' AND seller IS NULL;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER complete_invoices AFTER UPDATE OF billing_address, siret, vat_regime, vat_number, vtc_registry, company_name ON app.drivers FOR EACH ROW EXECUTE FUNCTION app.complete_invoices();
CREATE TRIGGER complete_invoices AFTER INSERT OR UPDATE ON app.driver_letterheads FOR EACH ROW EXECUTE FUNCTION app.complete_invoices();
UPDATE app.documents d SET seller = app.seller_card(d.issuer_driver_id), vat_bp = COALESCE(d.vat_bp, app.transport_vat_bp(d.issuer_driver_id))
 WHERE d.kind = 'facture' AND d.seller IS NULL AND d.issuer_driver_id IS NOT NULL AND app.seller_ready(d.issuer_driver_id);

CREATE OR REPLACE FUNCTION app.client_invoice_id(b app.bookings) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT d.id FROM app.documents d
  WHERE d.booking_id = b.id AND d.kind = 'facture' AND d.issuer_driver_id = b.owner_driver_id
    AND b.status IN ('completed', 'no_show') AND b.source IN ('own', 'public') AND d.vat_bp IS NOT NULL AND d.seller IS NOT NULL
  ORDER BY d.issued_at LIMIT 1
$$;
CREATE OR REPLACE FUNCTION app.document_letterhead(p_document_id uuid) RETURNS TABLE (seller jsonb, logo text, logo_type text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT COALESCE(d.seller, app.seller_card(d.issuer_driver_id)), encode(l.logo, 'base64'), l.logo_type
  FROM app.documents d LEFT JOIN app.driver_letterheads l ON l.driver_id = d.issuer_driver_id
  WHERE d.id = p_document_id AND d.issuer_driver_id IS NOT NULL AND EXISTS (SELECT 1 FROM app.document_pdf_data(d.id))
$$;
CREATE OR REPLACE FUNCTION app.public_ride_invoice(p_token text) RETURNS TABLE (
  kind app.document_kind, title text, number text, issued_at timestamptz, amount_cents bigint, vat_bp integer, test_mode boolean, recipient text,
  seller jsonb, logo text, logo_type text, booking_reference text, booked_at timestamptz, pickup_address text, dropoff_address text, pickup_at timestamptz, passengers smallint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT d.kind, d.title, d.number, d.issued_at, d.amount_cents, d.vat_bp, d.test_mode, d.recipient_label,
         d.seller, encode(l.logo, 'base64'), l.logo_type, b.reference, b.created_at, b.pickup_address, b.dropoff_address, b.pickup_at, b.passengers
  FROM app.bookings b JOIN app.documents d ON d.id = app.client_invoice_id(b) LEFT JOIN app.driver_letterheads l ON l.driver_id = b.owner_driver_id
  WHERE b.tracking_token = p_token
$$;
-- Client et lignes figés, pour qui peut déjà lire la facture.
CREATE FUNCTION app.invoice_details(p_document uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT jsonb_build_object('recipient', d.recipient, 'lines', d.lines) FROM app.documents d WHERE d.id = p_document AND EXISTS (SELECT 1 FROM app.document_pdf_data(d.id))
$$;
CREATE FUNCTION app.public_invoice_details(p_token text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT jsonb_build_object('recipient', d.recipient, 'lines', d.lines) FROM app.bookings b JOIN app.documents d ON d.id = app.client_invoice_id(b) WHERE b.tracking_token = p_token
$$;

-- ─────────── Passage aux vrais documents ───────────

-- Les essais ont leur propre série : la première vraie facture porte le n° 1, et la suite n'a pas de trou.
CREATE TABLE app.document_test_counters (
  issuer_driver_id uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE, kind app.document_kind NOT NULL, year integer NOT NULL, last_number integer NOT NULL,
  PRIMARY KEY (issuer_driver_id, kind, year)
);
ALTER TABLE app.document_test_counters ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.document_test_counters FROM PUBLIC, app_user;
CREATE OR REPLACE FUNCTION app.next_document_number(p_issuer uuid, p_kind app.document_kind) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  y int := extract(year FROM now() AT TIME ZONE 'Europe/Paris');
  n int;
  real_one boolean := (SELECT live FROM app.billing_settings);
BEGIN
  IF real_one THEN
    INSERT INTO app.document_counters AS c (issuer_driver_id, kind, year, last_number) VALUES (p_issuer, p_kind, y, 1)
    ON CONFLICT (issuer_driver_id, kind, year) DO UPDATE SET last_number = c.last_number + 1 RETURNING last_number INTO n;
  ELSE
    INSERT INTO app.document_test_counters AS c (issuer_driver_id, kind, year, last_number) VALUES (p_issuer, p_kind, y, 1)
    ON CONFLICT (issuer_driver_id, kind, year) DO UPDATE SET last_number = c.last_number + 1 RETURNING last_number INTO n;
  END IF;
  RETURN CASE WHEN real_one THEN '' ELSE 'TEST-' END
         || CASE p_kind::text WHEN 'bon_commande' THEN 'BC' WHEN 'bon_reservation' THEN 'BR' WHEN 'devis' THEN 'DV' WHEN 'avoir' THEN 'AV' ELSE 'FA' END
         || '-' || y || '-' || lpad(n::text, 5, '0');
END $$;

-- XCELL ouvre les vraies factures, après l'accord de son comptable. Les paiements en ligne restent en mode test : rien à voir.
CREATE FUNCTION app.admin_billing_state() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  PERFORM app.require_admin();
  RETURN jsonb_build_object('live', (SELECT live FROM app.billing_settings),
    'real', (SELECT count(*) FROM app.documents WHERE NOT test_mode) + (SELECT count(*) FROM app.free_documents WHERE number IS NOT NULL AND NOT test_mode),
    'drivers', (SELECT count(*) FROM app.drivers WHERE status = 'verified'), 'ready', (SELECT count(*) FROM app.drivers WHERE status = 'verified' AND vtc_registry IS NOT NULL AND app.seller_ready(id)));
END $$;
CREATE FUNCTION app.admin_set_billing_live(p_live boolean, p_checked boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  PERFORM app.require_admin();
  IF p_live AND p_checked IS NOT TRUE THEN RAISE EXCEPTION 'Accord du comptable requis' USING ERRCODE = '22023'; END IF;
  UPDATE app.billing_settings SET live = p_live WHERE live IS DISTINCT FROM p_live;
  IF FOUND THEN INSERT INTO app.audit_logs (actor_id, action, entity, data) VALUES (app.current_user_id(), 'billing.live', 'billing_settings', jsonb_build_object('live', p_live)); END IF;
END $$;

REVOKE ALL ON FUNCTION app.order_form(app.bookings, boolean), app.public_order_form(text), app.public_billing(text), app.public_set_billing(text, text, text, text), app.client_billing_erase(), app.booking_billing_erase(),
  app.invoice_lines(app.bookings, text, bigint, boolean), app.invoice_snapshot(), app.invoice_guard(), app.complete_invoices(), app.public_invoice_details(text), app.client_invoice_id(app.bookings),
  app.public_ride_invoice(text), app.next_document_number(uuid, app.document_kind) FROM PUBLIC, app_user;
REVOKE ALL ON FUNCTION app.my_order_form(uuid), app.invoice_details(uuid), app.admin_billing_state(), app.admin_set_billing_live(boolean, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.my_order_form(uuid), app.invoice_details(uuid), app.admin_billing_state(), app.admin_set_billing_live(boolean, boolean) TO app_user;
COMMIT;
