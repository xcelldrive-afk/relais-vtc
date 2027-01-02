-- Client absent : 75 % du prix prévu est dû, réparti comme une course (décision de Mehdi du 25/12/2026, mode test).
-- Le taux est figé à la création de la course, comme le prix. Les courses déjà enregistrées restent sans montant :
-- leurs clients n'ont pas été prévenus. Plateformes et assistance appliquent leurs propres règles.
-- Aucun paiement réel avant la validation juridique (information du client, preuve de l'attente, TVA).
BEGIN;

ALTER TABLE app.bookings ADD COLUMN no_show_bp integer CHECK (no_show_bp BETWEEN 0 AND 10000);
COMMENT ON COLUMN app.bookings.no_show_bp IS 'Part du prix due si le client est absent, en points de base ; NULL : rien n''est dû.';

CREATE FUNCTION app.bookings_no_show_fixed() RETURNS trigger
LANGUAGE plpgsql SET search_path = app, pg_temp AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN NEW.no_show_bp := OLD.no_show_bp;
  ELSE NEW.no_show_bp := CASE WHEN NEW.source IN ('own', 'public') THEN 7500 END;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER bookings_no_show_fixed BEFORE INSERT OR UPDATE OF no_show_bp ON app.bookings
  FOR EACH ROW EXECUTE FUNCTION app.bookings_no_show_fixed();

-- Montant dû par le client à la clôture ; NULL si la course n'est pas close ou si rien n'est dû.
CREATE FUNCTION app.booking_due_cents(p_booking_id uuid) RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT CASE WHEN b.status = 'completed' THEN pv.total_cents
              WHEN b.status = 'no_show' AND b.no_show_bp > 0 THEN round(pv.total_cents * b.no_show_bp / 10000.0)::bigint END
  FROM app.bookings b JOIN app.price_versions pv ON pv.id = b.price_version_id WHERE b.id = p_booking_id
$$;
REVOKE ALL ON FUNCTION app.booking_due_cents(uuid) FROM PUBLIC, app_user;

-- Ce que chacun doit savoir avant de déclarer le client absent. Le collègue ne voit que sa part, jamais le prix du client.
CREATE FUNCTION app.no_show_terms(p_booking_id uuid) RETURNS TABLE (bp integer, mine_cents bigint, due_cents bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT b.no_show_bp,
         CASE WHEN b.assigned_driver_id = app.current_user_id() THEN sp.driver_cents
              WHEN sh.id IS NOT NULL THEN sp.sharer_cents END,
         CASE WHEN b.owner_driver_id = app.current_user_id() THEN d.due END
  FROM app.bookings b
  JOIN app.price_versions pv ON pv.id = b.price_version_id
  LEFT JOIN app.shares sh ON sh.booking_id = b.id AND sh.status = 'accepted'
  CROSS JOIN LATERAL (SELECT round(pv.total_cents * b.no_show_bp / 10000.0)::bigint AS due) d
  CROSS JOIN LATERAL app.compute_split(d.due, CASE WHEN b.source = 'public' THEN 1500 WHEN sh.id IS NOT NULL THEN 500 ELSE 0 END, coalesce(sh.commission_bp, 0)) sp
  WHERE b.id = p_booking_id AND b.no_show_bp > 0 AND app.current_user_id() IN (b.owner_driver_id, b.assigned_driver_id)
$$;
REVOKE ALL ON FUNCTION app.no_show_terms(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.no_show_terms(uuid) TO app_user;

-- Serveur seulement : la règle que le client lit avec son lien de suivi ou de devis.
CREATE FUNCTION app.public_no_show_bp(p_token text) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT coalesce(
    (SELECT b.no_show_bp FROM app.bookings b WHERE b.tracking_token = p_token),
    (SELECT b.no_show_bp FROM app.quotes q JOIN app.bookings b ON b.id = q.booking_id WHERE q.token_hash = public.digest(p_token, 'sha256')))
$$;
REVOKE ALL ON FUNCTION app.public_no_show_bp(text) FROM PUBLIC, app_user;

CREATE OR REPLACE FUNCTION app.record_booking_settlement(p_booking_id uuid, p_idempotency_key text, p_test_mode boolean DEFAULT true)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'app', 'pg_temp'
AS $$
DECLARE
  b   app.bookings;
  sh  app.shares;
  sp  record;
  tx  uuid;
  pf_bp integer;
  due bigint;
BEGIN
  SELECT id INTO tx FROM app.ledger_transactions WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN RETURN tx; END IF;
  IF NOT p_test_mode THEN
    RAISE EXCEPTION 'Paiements réels désactivés tant que la validation juridique n''est pas faite' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO b FROM app.bookings WHERE id = p_booking_id;
  due := app.booking_due_cents(b.id);
  IF due IS NULL THEN RAISE EXCEPTION 'Course non terminée' USING ERRCODE = 'P0001'; END IF;
  SELECT * INTO sh FROM app.shares WHERE booking_id = b.id AND status = 'accepted';

  pf_bp := CASE WHEN b.source = 'public' THEN 1500 WHEN sh.id IS NOT NULL THEN 500 ELSE 0 END;
  SELECT * INTO sp FROM app.compute_split(due, pf_bp, coalesce(sh.commission_bp, 0));

  INSERT INTO app.ledger_accounts (kind, owner_id) VALUES
    ('client_receivable', NULL), ('stripe_fees', NULL), ('platform_revenue', NULL),
    ('driver_earnings', b.assigned_driver_id)
  ON CONFLICT DO NOTHING;
  IF sh.id IS NOT NULL THEN
    INSERT INTO app.ledger_accounts (kind, owner_id) VALUES ('sharer_commission', sh.from_driver_id) ON CONFLICT DO NOTHING;
  END IF;

  INSERT INTO app.ledger_transactions (idempotency_key, booking_id, label, test_mode)
  VALUES (p_idempotency_key, b.id, CASE WHEN b.status = 'no_show' THEN 'Client absent, course ' ELSE 'Règlement course ' END || b.reference, p_test_mode) RETURNING id INTO tx;

  INSERT INTO app.ledger_entries (transaction_id, account_id, amount_cents)
  SELECT tx, a.id, e.amount FROM (VALUES
      ('client_receivable'::app.account_kind, NULL::uuid, due),
      ('stripe_fees',       NULL,                 -sp.stripe_cents),
      ('platform_revenue',  NULL,                 -sp.platform_cents),
      ('sharer_commission', sh.from_driver_id,    -sp.sharer_cents),
      ('driver_earnings',   b.assigned_driver_id, -sp.driver_cents)
    ) AS e(kind, owner, amount)
  JOIN app.ledger_accounts a ON a.kind = e.kind AND a.owner_id IS NOT DISTINCT FROM e.owner
  WHERE e.amount <> 0;

  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (app.current_user_id(), 'ledger.settlement', 'bookings', b.id, to_jsonb(sp));
  RETURN tx;
END $$;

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
BEGIN
  SELECT * INTO b FROM app.bookings WHERE id = p_booking_id;
  due := app.booking_due_cents(p_booking_id);
  IF due IS NULL THEN RETURN; END IF;
  absent := CASE WHEN b.status = 'no_show' THEN 'client absent (' || replace(trim_scale(b.no_show_bp / 100.0)::text, '.', ',') || ' % du prix prévu)' END;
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
            app.next_document_number(b.owner_driver_id, 'facture'), COALESCE('Facture ' || absent, 'Facture de transport'), due,
            app.transport_vat_bp(b.owner_driver_id), true);
  END IF;

  IF sh.id IS NOT NULL AND b.assigned_driver_id IS DISTINCT FROM b.owner_driver_id
     AND NOT EXISTS (SELECT 1 FROM app.documents WHERE booking_id = b.id AND kind = 'facture' AND issuer_driver_id = b.assigned_driver_id) THEN
    SELECT * INTO sp FROM app.compute_split(due, 500, sh.commission_bp);
    SELECT company_name INTO owner_company FROM app.drivers WHERE id = b.owner_driver_id;
    INSERT INTO app.documents (booking_id, kind, issuer_driver_id, recipient_label, number, title, amount_cents, vat_bp, test_mode)
    VALUES (b.id, 'facture', b.assigned_driver_id, owner_company,
            app.next_document_number(b.assigned_driver_id, 'facture'), 'Facture de sous-traitance' || COALESCE(', ' || absent, ''), sp.driver_cents,
            app.transport_vat_bp(b.assigned_driver_id), true);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION app.set_booking_status(p_booking_id uuid, p_status app.booking_status)
RETURNS app.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'app', 'pg_temp'
AS $$
DECLARE
  me uuid := app.current_user_id();
  b  app.bookings;
BEGIN
  SELECT * INTO b FROM app.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = 'P0002'; END IF;
  IF p_status IN ('en_route', 'arrived', 'on_board', 'completed', 'no_show') THEN
    IF me IS DISTINCT FROM b.assigned_driver_id THEN
      RAISE EXCEPTION 'Seul le chauffeur qui roule change ce statut' USING ERRCODE = '42501';
    END IF;
    -- Un montant est dû : pas de « client absent » avant l'heure du rendez-vous.
    IF p_status = 'no_show' AND b.status = 'arrived' AND now() < b.pickup_at THEN
      RAISE EXCEPTION 'Client attendu à l''heure de prise en charge' USING ERRCODE = 'P0086';
    END IF;
  ELSIF me IS DISTINCT FROM b.owner_driver_id THEN
    RAISE EXCEPTION 'Seul le détenteur de la course change ce statut' USING ERRCODE = '42501';
  END IF;
  -- Le détenteur qui roule lui-même passe directement à « acceptée ».
  UPDATE app.bookings
     SET status = p_status,
         assigned_driver_id = CASE WHEN p_status = 'accepted' AND assigned_driver_id IS NULL THEN me ELSE assigned_driver_id END
   WHERE id = b.id RETURNING * INTO b;
  RETURN b;
END $$;

CREATE OR REPLACE FUNCTION app.on_ride_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'app', 'pg_temp'
AS $$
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
            who || ' · course du ' || app.fmt_paris(NEW.pickup_at)
            || CASE WHEN NEW.status = 'no_show' AND NEW.no_show_bp IS NOT NULL
                 THEN ' · ' || replace(trim_scale(NEW.no_show_bp / 100.0)::text, '.', ',') || ' % du prix comptés' ELSE '' END, '/espace/courses/' || NEW.id);
  ELSIF shared AND NEW.status = 'cancelled' THEN
    IF current_setting('app.cancelled_by', true) = 'client' THEN
      who := 'Le client';
    ELSE
      SELECT company_name INTO who FROM app.drivers WHERE id = NEW.owner_driver_id;
    END IF;
    INSERT INTO app.notifications (recipient_id, kind, title, body, link)
    VALUES (NEW.assigned_driver_id, 'ride_status', 'Course annulée',
            who || ' a annulé la course du ' || app.fmt_paris(NEW.pickup_at), '/espace/courses/' || NEW.id);
  END IF;
  IF NEW.status IN ('completed', 'no_show') THEN
    PERFORM app.close_ride(NEW.id);
  END IF;
  RETURN NULL;
END $$;

COMMIT;
