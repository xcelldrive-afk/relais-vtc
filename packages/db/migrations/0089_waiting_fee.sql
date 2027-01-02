-- Attente du client (décisions de Mehdi du 25/12/2026, mode test) : 15 min gratuites, 60 min à l'aéroport, puis 10 € par tranche de 15 min entamée,
-- le même prix pour tous. Le chauffeur qui a attendu choisit de la facturer ou non, une fois le client à bord.
-- Décompte : de la plus tardive de ces heures (rendez-vous, arrivée annoncée du client, arrivée du chauffeur) à « Client à bord ».
-- Le barème est figé à la création ; seul un départ modifié change la durée gratuite ; la base calcule le montant. Courses existantes, plateformes et assistance : rien.
BEGIN;

ALTER TABLE app.bookings
  ADD COLUMN waiting_free_min integer CHECK (waiting_free_min BETWEEN 0 AND 240),
  ADD COLUMN waiting_slice_cents integer CHECK (waiting_slice_cents BETWEEN 0 AND 10000),
  ADD COLUMN waiting_billed_cents integer CHECK (waiting_billed_cents >= 0);
COMMENT ON COLUMN app.bookings.waiting_free_min IS 'Minutes d''attente gratuites : 60 à l''aéroport, 15 ailleurs.';
COMMENT ON COLUMN app.bookings.waiting_slice_cents IS 'Prix d''une tranche de 15 min d''attente après l''attente gratuite ; NULL : attente non facturable.';
COMMENT ON COLUMN app.bookings.waiting_billed_cents IS 'Attente facturée au client : NULL sans choix, 0 si le chauffeur l''offre.';

-- Même reconnaissance de l'aéroport que l'attente avant « client absent » (0087) ; la gare reste à 15 min.
-- Même règle dans packages/shared/src/money.ts (waitingFreeMin).
CREATE FUNCTION app.waiting_free(p_address text) RETURNS integer
LANGUAGE sql IMMUTABLE SET search_path = app, pg_temp AS $$
  SELECT CASE WHEN app.no_show_wait(p_address) = 60 THEN 60 ELSE 15 END
$$;

CREATE OR REPLACE FUNCTION app.bookings_no_show_fixed() RETURNS trigger
LANGUAGE plpgsql SET search_path = app, pg_temp AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.no_show_bp := OLD.no_show_bp;
    NEW.waiting_slice_cents := OLD.waiting_slice_cents;
    NEW.waiting_free_min := CASE WHEN NEW.pickup_address IS DISTINCT FROM OLD.pickup_address AND OLD.waiting_slice_cents IS NOT NULL
                                 THEN app.waiting_free(NEW.pickup_address) ELSE OLD.waiting_free_min END;
    NEW.no_show_wait_min := CASE WHEN NEW.pickup_address IS DISTINCT FROM OLD.pickup_address AND OLD.no_show_bp IS NOT NULL
                                 THEN app.no_show_wait(NEW.pickup_address) ELSE OLD.no_show_wait_min END;
  ELSE
    NEW.no_show_bp := CASE WHEN NEW.source IN ('own', 'public') THEN 7500 END;
    NEW.no_show_wait_min := CASE WHEN NEW.no_show_bp IS NOT NULL THEN app.no_show_wait(NEW.pickup_address) END;
    NEW.client_delay_until := NULL;
    NEW.waiting_slice_cents := CASE WHEN NEW.source IN ('own', 'public') THEN 1000 END;
    NEW.waiting_free_min := CASE WHEN NEW.waiting_slice_cents IS NOT NULL THEN app.waiting_free(NEW.pickup_address) END;
    NEW.waiting_billed_cents := NULL;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER bookings_no_show_fixed ON app.bookings;
CREATE TRIGGER bookings_no_show_fixed BEFORE INSERT OR UPDATE OF no_show_bp, no_show_wait_min, pickup_address, waiting_slice_cents, waiting_free_min ON app.bookings
  FOR EACH ROW EXECUTE FUNCTION app.bookings_no_show_fixed();

-- Minutes entières ; même barème dans packages/shared/src/money.ts (waitingFeeCents).
CREATE FUNCTION app.waiting_amount(p_waited interval, p_free_min integer, p_slice_cents integer) RETURNS integer
LANGUAGE sql IMMUTABLE SET search_path = app, pg_temp AS $$
  SELECT CASE WHEN p_slice_cents IS NOT NULL
              THEN greatest(0, ceil((floor(extract(epoch FROM p_waited) / 60) - p_free_min) / 15.0))::integer * p_slice_cents END
$$;

-- Attente constatée, pour le détenteur et le chauffeur qui roule ; rien si la course n'a pas de barème.
-- mine_cents : ce que la facturer ajoute à la part du chauffeur connecté (même répartition que le prix).
CREATE FUNCTION app.ride_waiting(p_booking_id uuid)
RETURNS TABLE (free_min integer, slice_cents integer, from_at timestamptz, to_at timestamptz, minutes integer, amount_cents integer, mine_cents bigint, billed_cents integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT b.waiting_free_min, b.waiting_slice_cents, w.f, w.t, greatest(0, floor(extract(epoch FROM w.t - w.f) / 60))::integer,
         a.cents,
         CASE WHEN b.assigned_driver_id = app.current_user_id() THEN more.driver_cents - base.driver_cents
              WHEN sh.id IS NOT NULL THEN more.sharer_cents - base.sharer_cents END,
         b.waiting_billed_cents
  FROM app.bookings b
  JOIN app.price_versions pv ON pv.id = b.price_version_id
  LEFT JOIN app.shares sh ON sh.booking_id = b.id AND sh.status = 'accepted'
  CROSS JOIN LATERAL (
    SELECT greatest(b.pickup_at, b.client_delay_until, max(e.at) FILTER (WHERE e.to_status = 'arrived')) AS f,
           max(e.at) FILTER (WHERE e.to_status = 'on_board') AS t
    FROM app.booking_status_events e WHERE e.booking_id = b.id) w
  CROSS JOIN LATERAL (SELECT app.waiting_amount(w.t - w.f, b.waiting_free_min, b.waiting_slice_cents) AS cents,
                             CASE WHEN b.source = 'public' THEN 1500 WHEN sh.id IS NOT NULL THEN 500 ELSE 0 END AS pf_bp) a
  LEFT JOIN LATERAL app.compute_split(pv.total_cents, a.pf_bp, coalesce(sh.commission_bp, 0)) base ON a.cents IS NOT NULL
  LEFT JOIN LATERAL app.compute_split(pv.total_cents + a.cents, a.pf_bp, coalesce(sh.commission_bp, 0)) more ON a.cents IS NOT NULL
  WHERE b.id = p_booking_id AND b.waiting_slice_cents > 0 AND app.current_user_id() IN (b.owner_driver_id, b.assigned_driver_id)
$$;
REVOKE ALL ON FUNCTION app.ride_waiting(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.ride_waiting(uuid) TO app_user;

-- Le chauffeur qui a attendu dit oui ou non ; il ne choisit pas le montant. Modifiable jusqu'à la fin de la course.
CREATE FUNCTION app.bill_waiting(p_booking_id uuid, p_bill boolean) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  me uuid := app.current_user_id();
  b app.bookings;
  amount integer;
BEGIN
  SELECT * INTO b FROM app.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND OR me IS NULL OR me IS DISTINCT FROM b.assigned_driver_id THEN
    RAISE EXCEPTION 'Seul le chauffeur qui roule décide de l''attente' USING ERRCODE = '42501';
  END IF;
  SELECT w.amount_cents INTO amount FROM app.ride_waiting(b.id) w;
  IF b.status <> 'on_board' OR amount IS NULL OR amount = 0 THEN
    RAISE EXCEPTION 'Aucune attente à facturer' USING ERRCODE = 'P0001';
  END IF;
  amount := CASE WHEN p_bill THEN amount ELSE 0 END;
  IF b.waiting_billed_cents IS NOT DISTINCT FROM amount THEN RETURN amount; END IF;
  UPDATE app.bookings SET waiting_billed_cents = amount WHERE id = b.id;
  IF me <> b.owner_driver_id AND (amount > 0 OR b.waiting_billed_cents > 0) THEN
    INSERT INTO app.notifications (recipient_id, kind, title, body, link)
    SELECT b.owner_driver_id, 'ride_status', CASE WHEN amount > 0 THEN 'Attente facturée' ELSE 'Attente offerte' END,
           d.company_name || ' · ' || CASE WHEN amount > 0 THEN app.fmt_euros(amount) || ' ajoutés' ELSE 'rien n''est ajouté' END || ' · course du ' || app.fmt_paris(b.pickup_at),
           '/espace/courses/' || b.id
    FROM app.drivers d WHERE d.id = me;
  END IF;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (me, 'booking.waiting', 'bookings', b.id, jsonb_build_object('billed_cents', amount));
  RETURN amount;
END $$;
REVOKE ALL ON FUNCTION app.bill_waiting(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.bill_waiting(uuid, boolean) TO app_user;

-- Serveur seulement : le barème et le montant que le client lit avec son lien de suivi ou de devis.
CREATE FUNCTION app.public_waiting(p_token text) RETURNS TABLE (free_min integer, slice_cents integer, billed_cents integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT b.waiting_free_min, b.waiting_slice_cents, b.waiting_billed_cents FROM app.bookings b
  WHERE b.waiting_slice_cents > 0
    AND (b.tracking_token = p_token OR b.id = (SELECT q.booking_id FROM app.quotes q WHERE q.token_hash = public.digest(p_token, 'sha256')))
$$;
REVOKE ALL ON FUNCTION app.public_waiting(text) FROM PUBLIC, app_user;

-- L'attente facturée s'ajoute au prix d'une course faite ; jamais à une absence (75 % du prix).
CREATE OR REPLACE FUNCTION app.booking_due_cents(p_booking_id uuid) RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT CASE WHEN b.status = 'completed' THEN pv.total_cents + coalesce(b.waiting_billed_cents, 0)
              WHEN b.status = 'no_show' AND b.no_show_bp > 0 THEN round(pv.total_cents * b.no_show_bp / 10000.0)::bigint END
  FROM app.bookings b JOIN app.price_versions pv ON pv.id = b.price_version_id WHERE b.id = p_booking_id
$$;

CREATE OR REPLACE FUNCTION app.close_ride(p_booking_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'app', 'pg_temp'
AS $$
DECLARE
  b  app.bookings;
  sh app.shares;
  sp record;
  client text;
  owner_company text;
  due bigint;
  absent text;
  waited bigint;
BEGIN
  SELECT * INTO b FROM app.bookings WHERE id = p_booking_id;
  due := app.booking_due_cents(p_booking_id);
  IF due IS NULL THEN RETURN; END IF;
  absent := CASE WHEN b.status = 'no_show' THEN 'client absent (' || replace(trim_scale(b.no_show_bp / 100.0)::text, '.', ',') || ' % du prix prévu)' END;
  waited := CASE WHEN b.status = 'completed' AND b.waiting_billed_cents > 0 THEN b.waiting_billed_cents END;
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
            app.next_document_number(b.owner_driver_id, 'facture'), COALESCE('Facture ' || absent, 'Facture de transport' || COALESCE(', attente de ' || app.fmt_euros(waited) || ' comprise', '')), due,
            app.transport_vat_bp(b.owner_driver_id), true);
  END IF;

  IF sh.id IS NOT NULL AND b.assigned_driver_id IS DISTINCT FROM b.owner_driver_id
     AND NOT EXISTS (SELECT 1 FROM app.documents WHERE booking_id = b.id AND kind = 'facture' AND issuer_driver_id = b.assigned_driver_id) THEN
    SELECT * INTO sp FROM app.compute_split(due, 500, sh.commission_bp);
    SELECT company_name INTO owner_company FROM app.drivers WHERE id = b.owner_driver_id;
    INSERT INTO app.documents (booking_id, kind, issuer_driver_id, recipient_label, number, title, amount_cents, vat_bp, test_mode)
    VALUES (b.id, 'facture', b.assigned_driver_id, owner_company,
            app.next_document_number(b.assigned_driver_id, 'facture'), 'Facture de sous-traitance' || COALESCE(', ' || absent, CASE WHEN waited IS NOT NULL THEN ', attente comprise' END, ''), sp.driver_cents,
            app.transport_vat_bp(b.assigned_driver_id), true);
  END IF;
END $$;

COMMIT;
