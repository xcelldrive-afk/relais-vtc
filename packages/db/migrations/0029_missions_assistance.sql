-- Relais VTC — migration 0029 : missions des sociétés d'assistance (premier volet).
-- XCELL est le prestataire référencé : elle tient une fiche par assisteur (délai de paiement, marge, frais acceptés) et
-- saisit chaque mission reçue (numéro de dossier, bénéficiaire, adresses, montant accordé). La mission est une course
-- d'origine « assistance » détenue par le compte chauffeur de l'administrateur, sans client dans son fichier ; XCELL la
-- fait ou la partage au réseau (commission = sa marge). À la clôture, la facture de transport est adressée à
-- l'assisteur avec le numéro de dossier ; le collègue facture la sous-traitance à XCELL. XCELL note le paiement de
-- l'assisteur ; le chauffeur qui a roulé est prévenu (sa part est due ; aucun virement réel en mode test).
-- Plus tard : mode urgence (proposition aux chauffeurs les plus proches), dépassements avec accord, suivi d'échéances.

BEGIN;

CREATE TABLE app.assistance_companies (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 2 AND 80),
  payment_days  smallint NOT NULL DEFAULT 45 CHECK (payment_days BETWEEN 0 AND 180),
  margin_bp     int NOT NULL DEFAULT 1500 CHECK (margin_bp BETWEEN 500 AND 2000),
  accepted_fees text CHECK (accepted_fees IS NULL OR char_length(accepted_fees) <= 300),
  contact_email text CHECK (contact_email IS NULL OR char_length(contact_email) <= 200),
  notes         text CHECK (notes IS NULL OR char_length(notes) <= 1000),
  active        boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER assistance_companies_touch BEFORE UPDATE ON app.assistance_companies FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
ALTER TABLE app.assistance_companies ENABLE ROW LEVEL SECURITY;
CREATE POLICY admin_all ON app.assistance_companies FOR ALL TO app_user USING (app.is_admin()) WITH CHECK (app.is_admin());
GRANT SELECT, INSERT, UPDATE ON app.assistance_companies TO app_user;

ALTER TABLE app.bookings
  ADD COLUMN assistance_company_id uuid REFERENCES app.assistance_companies(id),
  ADD COLUMN file_number text CHECK (file_number IS NULL OR char_length(file_number) BETWEEN 1 AND 40),
  ADD COLUMN assistance_paid_on date,
  ADD CONSTRAINT bookings_assistance_fields CHECK ((source = 'assistance') = (assistance_company_id IS NOT NULL AND file_number IS NOT NULL)),
  ADD CONSTRAINT bookings_assistance_paid CHECK (assistance_paid_on IS NULL OR source = 'assistance');
CREATE UNIQUE INDEX bookings_assistance_file_once ON app.bookings (assistance_company_id, lower(file_number)) WHERE file_number IS NOT NULL;

-- Saisie d'une mission par XCELL (administrateur qui est aussi chauffeur vérifié).
CREATE OR REPLACE FUNCTION app.admin_create_mission(p jsonb)
RETURNS TABLE (booking_id uuid, reference text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  me uuid := app.current_user_id();
  co app.assistance_companies;
  bid uuid := gen_random_uuid();
  pvid uuid := gen_random_uuid();
  pickup timestamptz := (p->>'pickupAt')::timestamptz;
  ref text;
BEGIN
  IF NOT app.is_admin() OR NOT app.is_verified_driver(me) THEN
    RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO co FROM app.assistance_companies WHERE id = (p->>'companyId')::uuid AND active;
  IF NOT FOUND THEN RAISE EXCEPTION 'Assisteur introuvable' USING ERRCODE = 'P0002'; END IF;
  IF pickup IS NULL OR pickup < now() - interval '1 hour' THEN RAISE EXCEPTION 'Heure invalide' USING ERRCODE = '22023'; END IF;
  IF (p->>'amountCents')::bigint IS NULL OR (p->>'amountCents')::bigint NOT BETWEEN 100 AND 1000000 THEN
    RAISE EXCEPTION 'Montant invalide' USING ERRCODE = '22023';
  END IF;

  INSERT INTO app.bookings (id, owner_driver_id, source, assistance_company_id, file_number, status, pickup_address, pickup_point,
                            dropoff_address, dropoff_point, pickup_at, passengers, luggage, driver_notes)
  VALUES (bid, me, 'assistance', co.id, btrim(p->>'fileNumber'), 'draft',
          p->>'pickupLabel', public.ST_SetSRID(public.ST_MakePoint((p->>'pickupLon')::float8, (p->>'pickupLat')::float8), 4326)::public.geography,
          p->>'dropoffLabel', public.ST_SetSRID(public.ST_MakePoint((p->>'dropoffLon')::float8, (p->>'dropoffLat')::float8), 4326)::public.geography,
          pickup, COALESCE((p->>'passengers')::smallint, 1), COALESCE((p->>'luggage')::smallint, 0), NULLIF(btrim(p->>'notes'), ''));
  INSERT INTO app.booking_passengers (booking_id, full_name, phone) VALUES (bid, p->>'beneficiaryName', NULLIF(p->>'beneficiaryPhone', ''));
  INSERT INTO app.price_versions (id, booking_id, total_cents, distance_m, duration_s, breakdown, created_by)
  VALUES (pvid, bid, (p->>'amountCents')::bigint, (p->>'distanceM')::int, (p->>'durationS')::int,
          jsonb_build_object('source', 'assistance', 'company', co.name, 'fileNumber', btrim(p->>'fileNumber')), me);
  UPDATE app.bookings SET price_version_id = pvid, status = 'confirmed' WHERE id = bid RETURNING bookings.reference INTO ref;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (me, 'mission.created', 'bookings', bid, jsonb_build_object('company_id', co.id, 'file_number', btrim(p->>'fileNumber')));
  booking_id := bid; reference := ref;
  RETURN NEXT;
END $$;

-- XCELL note le paiement de l'assisteur ; le chauffeur qui a roulé est prévenu.
CREATE OR REPLACE FUNCTION app.admin_mark_mission_paid(p_booking_id uuid, p_paid_on date)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  b app.bookings;
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  SELECT * INTO b FROM app.bookings WHERE id = p_booking_id AND source = 'assistance' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Mission introuvable' USING ERRCODE = 'P0002'; END IF;
  IF b.status <> 'completed' THEN RAISE EXCEPTION 'Mission pas encore terminée' USING ERRCODE = 'P0001'; END IF;
  IF p_paid_on IS NULL OR p_paid_on > current_date THEN RAISE EXCEPTION 'Date invalide' USING ERRCODE = '22023'; END IF;
  UPDATE app.bookings SET assistance_paid_on = p_paid_on WHERE id = b.id;
  IF b.assigned_driver_id IS NOT NULL AND b.assigned_driver_id <> b.owner_driver_id THEN
    INSERT INTO app.notifications (recipient_id, kind, title, body, link)
    VALUES (b.assigned_driver_id, 'ride_status', 'Mission payée par l''assisteur',
            'Course ' || b.reference || ' du ' || app.fmt_paris(b.pickup_at) || ' : l''assisteur a payé, ta part est due.',
            '/espace/courses/' || b.id);
  END IF;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (app.current_user_id(), 'mission.paid', 'bookings', b.id, jsonb_build_object('paid_on', p_paid_on));
END $$;

-- Missions pour le tableau XCELL : assisteur, dossier, chauffeur qui roule, montant, échéance et paiement.
CREATE OR REPLACE FUNCTION app.admin_list_missions()
RETURNS TABLE (booking_id uuid, reference text, company_name text, file_number text, pickup_at timestamptz, pickup_address text,
               dropoff_address text, status app.booking_status, total_cents bigint, driver_company text, completed_at timestamptz,
               due_on date, paid_on date)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
    SELECT b.id, b.reference, ac.name, b.file_number, b.pickup_at, b.pickup_address, b.dropoff_address, b.status, pv.total_cents,
           d.company_name, ev.at,
           CASE WHEN ev.at IS NULL THEN NULL ELSE (ev.at AT TIME ZONE 'Europe/Paris')::date + ac.payment_days END,
           b.assistance_paid_on
    FROM app.bookings b
    JOIN app.assistance_companies ac ON ac.id = b.assistance_company_id
    LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
    LEFT JOIN app.drivers d ON d.id = b.assigned_driver_id
    LEFT JOIN LATERAL (SELECT max(e.at) AS at FROM app.booking_status_events e WHERE e.booking_id = b.id AND e.to_status = 'completed') ev ON true
    WHERE b.source = 'assistance'
    ORDER BY b.pickup_at DESC
    LIMIT 500;
END $$;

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
    IF b.source = 'assistance' THEN
      SELECT ac.name || ' · dossier ' || b.file_number INTO client FROM app.assistance_companies ac WHERE ac.id = b.assistance_company_id;
    ELSE
      SELECT full_name INTO client FROM app.clients WHERE id = b.client_id;
    END IF;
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

REVOKE ALL ON FUNCTION app.admin_create_mission(jsonb), app.admin_mark_mission_paid(uuid, date), app.admin_list_missions() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_create_mission(jsonb), app.admin_mark_mission_paid(uuid, date), app.admin_list_missions() TO app_user;

COMMIT;
