-- Problème sur une course : le client écrit depuis son lien de suivi, le chauffeur répond, XCELL n'intervient que si le client le demande.
-- Un dossier par course. Aucun argent ne bouge ici : un remboursement reste une décision humaine, hors de ce circuit.
BEGIN;

CREATE TABLE app.ride_issues (
  booking_id   uuid PRIMARY KEY REFERENCES app.bookings(id) ON DELETE CASCADE,
  kind         text NOT NULL CHECK (kind IN ('lost_item', 'driver_absent', 'price', 'service', 'other')),
  status       text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'answered', 'resolved')),
  escalated_at timestamptz,
  opened_at    timestamptz NOT NULL DEFAULT now(),
  waiting_since timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
COMMENT ON COLUMN app.ride_issues.waiting_since IS 'Premier message du client resté sans réponse.';
CREATE TABLE app.ride_issue_messages (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id uuid NOT NULL REFERENCES app.ride_issues(booking_id) ON DELETE CASCADE,
  author     text NOT NULL CHECK (author IN ('client', 'driver', 'xcell')),
  author_id  uuid,
  body       text NOT NULL CHECK (char_length(body) BETWEEN 2 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((author = 'client') = (author_id IS NULL))
);
CREATE INDEX ON app.ride_issue_messages (booking_id, id);
CREATE INDEX ride_issues_escalated ON app.ride_issues (escalated_at) WHERE escalated_at IS NOT NULL;
ALTER TABLE app.ride_issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.ride_issue_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.ride_issues, app.ride_issue_messages FROM PUBLIC, app_user;

-- Course confirmée dont l'heure est passée depuis 30 jours au plus. Plateformes et assistance : leur propre circuit.
CREATE FUNCTION app.ride_issue_open_to(b app.bookings) RETURNS boolean
LANGUAGE sql STABLE SET search_path = app, pg_temp AS $$
  SELECT b.source NOT IN ('platform', 'assistance') AND b.pickup_at > now() - interval '30 days'
     AND (b.status IN ('completed', 'no_show') OR (b.status IN ('confirmed', 'accepted', 'en_route', 'arrived', 'on_board') AND b.pickup_at < now()))
$$;
CREATE FUNCTION app.ride_issue_label(p_kind text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = app, pg_temp AS $$
  SELECT CASE p_kind WHEN 'lost_item' THEN 'Objet oublié' WHEN 'driver_absent' THEN 'Chauffeur non venu' WHEN 'price' THEN 'Prix ou facture' WHEN 'service' THEN 'Déroulement de la course' ELSE 'Autre demande' END
$$;
CREATE FUNCTION app.ride_issue_thread(p_booking uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object('author', m.author, 'company', d.company_name, 'body', m.body, 'at', m.created_at) ORDER BY m.id), '[]'::jsonb)
  FROM app.ride_issue_messages m LEFT JOIN app.drivers d ON m.author = 'driver' AND d.id = m.author_id WHERE m.booking_id = p_booking
$$;

-- 1. Client : serveur seulement, avec le lien de suivi.
CREATE FUNCTION app.public_ride_issue(p_token text) RETURNS TABLE (can_write boolean, can_escalate boolean, kind text, status text, escalated boolean, messages jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT app.ride_issue_open_to(b) OR COALESCE(i.status IN ('open', 'answered'), false),
         COALESCE(i.escalated_at IS NULL AND (i.status = 'answered' OR (i.status = 'open' AND (i.kind = 'driver_absent' OR i.waiting_since < now() - interval '24 hours'))), false),
         i.kind, i.status, i.escalated_at IS NOT NULL, app.ride_issue_thread(b.id)
  FROM app.bookings b LEFT JOIN app.ride_issues i ON i.booking_id = b.id WHERE b.tracking_token = p_token
$$;

CREATE FUNCTION app.public_write_issue(p_token text, p_kind text, p_body text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  b app.bookings;
  i app.ride_issues;
  txt text := btrim(COALESCE(p_body, ''));
BEGIN
  SELECT * INTO b FROM app.bookings x WHERE x.tracking_token = p_token FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = 'P0002'; END IF;
  SELECT * INTO i FROM app.ride_issues x WHERE x.booking_id = b.id FOR UPDATE;
  IF NOT app.ride_issue_open_to(b) AND COALESCE(i.status, 'resolved') = 'resolved' THEN RAISE EXCEPTION 'Signalement fermé' USING ERRCODE = 'P0001'; END IF;
  IF char_length(txt) NOT BETWEEN 2 AND 1000 THEN RAISE EXCEPTION 'Message à écrire' USING ERRCODE = '22023'; END IF;
  IF COALESCE(i.status, 'resolved') = 'resolved' AND (p_kind IS NULL OR p_kind NOT IN ('lost_item', 'driver_absent', 'price', 'service', 'other')) THEN RAISE EXCEPTION 'Motif à choisir' USING ERRCODE = '22023'; END IF;
  IF (SELECT count(*) FILTER (WHERE m.created_at > now() - interval '24 hours') >= 6 OR count(*) >= 40 FROM app.ride_issue_messages m WHERE m.booking_id = b.id AND m.author = 'client') THEN
    RAISE EXCEPTION 'Trop de messages' USING ERRCODE = 'P0100'; END IF;
  IF i.booking_id IS NULL THEN INSERT INTO app.ride_issues (booking_id, kind) VALUES (b.id, p_kind) RETURNING * INTO i;
  ELSE
    UPDATE app.ride_issues x SET status = 'open', updated_at = now(), waiting_since = CASE WHEN x.status = 'open' THEN x.waiting_since ELSE now() END,
      kind = CASE WHEN x.status = 'resolved' THEN p_kind ELSE x.kind END, opened_at = CASE WHEN x.status = 'resolved' THEN now() ELSE x.opened_at END,
      escalated_at = CASE WHEN x.status = 'resolved' THEN NULL ELSE x.escalated_at END WHERE x.booking_id = b.id RETURNING * INTO i;
  END IF;
  INSERT INTO app.ride_issue_messages (booking_id, author, body) VALUES (b.id, 'client', txt);
  -- Le détenteur du client répond. Le collègue qui a roulé n'est prévenu que pour un objet oublié : c'est lui qui a le véhicule.
  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  SELECT d.id, 'ride_status', 'Problème signalé', app.ride_issue_label(i.kind) || ' · ' || b.reference, '/espace/courses/' || b.id || '#probleme'
  FROM app.drivers d WHERE d.id = b.owner_driver_id OR (d.id = b.assigned_driver_id AND i.kind = 'lost_item');
  DELETE FROM app.email_queue q WHERE q.booking_id = b.id AND q.kind = 'driver_issue' AND q.sent_at IS NULL;
  INSERT INTO app.email_queue (booking_id, kind) VALUES (b.id, 'driver_issue');
  IF i.escalated_at IS NOT NULL THEN PERFORM app.tell_admins_issue(b.id); END IF;
END $$;

CREATE FUNCTION app.tell_admins_issue(p_booking uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$
  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  SELECT a.id, 'account_update', 'Aide demandée sur une course', app.ride_issue_label(i.kind) || ' · ' || b.reference, '/admin/problemes'
  FROM app.profiles a, app.ride_issues i JOIN app.bookings b ON b.id = i.booking_id WHERE a.role = 'admin' AND i.booking_id = p_booking
$$;

-- p_step : « resolved » (c'est réglé) ou « escalate » (demander l'aide de Relais VTC).
CREATE FUNCTION app.public_issue_step(p_token text, p_step text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  bid uuid;
  allowed boolean;
BEGIN
  SELECT x.id INTO bid FROM app.bookings x WHERE x.tracking_token = p_token FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = 'P0002'; END IF;
  IF p_step = 'resolved' THEN
    UPDATE app.ride_issues x SET status = 'resolved', updated_at = now() WHERE x.booking_id = bid AND x.status <> 'resolved';
    IF NOT FOUND THEN RAISE EXCEPTION 'Rien à fermer' USING ERRCODE = 'P0001'; END IF;
  ELSIF p_step = 'escalate' THEN
    SELECT p.can_escalate INTO allowed FROM app.public_ride_issue(p_token) p;
    IF allowed IS NOT TRUE THEN RAISE EXCEPTION 'Aide pas encore ouverte' USING ERRCODE = 'P0001'; END IF;
    UPDATE app.ride_issues x SET escalated_at = now(), updated_at = now(), waiting_since = now(), status = 'open' WHERE x.booking_id = bid;
    PERFORM app.tell_admins_issue(bid);
  ELSE RAISE EXCEPTION 'Étape inconnue' USING ERRCODE = '22023';
  END IF;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id) VALUES (NULL, 'issue.' || p_step || '_by_client', 'ride_issues', bid);
END $$;

-- 2. Chauffeur : le détenteur du client, et le collègue qui a roulé pour un objet oublié.
CREATE FUNCTION app.my_ride_issue(p_booking uuid) RETURNS TABLE (kind text, status text, escalated boolean, messages jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT i.kind, i.status, i.escalated_at IS NOT NULL, app.ride_issue_thread(b.id)
  FROM app.ride_issues i JOIN app.bookings b ON b.id = i.booking_id
  WHERE b.id = p_booking AND (b.owner_driver_id = app.current_user_id() OR (b.assigned_driver_id = app.current_user_id() AND i.kind = 'lost_item'))
$$;
CREATE FUNCTION app.my_open_issues() RETURNS TABLE (booking_id uuid, reference text, kind text, waiting_since timestamptz, pickup_at timestamptz, escalated boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT b.id, b.reference, i.kind, i.waiting_since, b.pickup_at, i.escalated_at IS NOT NULL
  FROM app.ride_issues i JOIN app.bookings b ON b.id = i.booking_id
  WHERE i.status = 'open' AND (b.owner_driver_id = app.current_user_id() OR (b.assigned_driver_id = app.current_user_id() AND i.kind = 'lost_item'))
  ORDER BY i.waiting_since LIMIT 20
$$;

-- Réponse commune ; appelée par les deux fonctions qui suivent, jamais directement.
CREATE FUNCTION app.add_issue_answer(p_booking uuid, p_author text, p_body text, p_resolve boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE txt text := btrim(COALESCE(p_body, ''));
BEGIN
  IF char_length(txt) NOT BETWEEN 2 AND 1000 THEN RAISE EXCEPTION 'Message à écrire' USING ERRCODE = '22023'; END IF;
  UPDATE app.ride_issues x SET status = CASE WHEN p_resolve THEN 'resolved' ELSE 'answered' END, updated_at = now() WHERE x.booking_id = p_booking AND x.status <> 'resolved';
  IF NOT FOUND THEN RAISE EXCEPTION 'Dossier déjà réglé' USING ERRCODE = 'P0001'; END IF;
  INSERT INTO app.ride_issue_messages (booking_id, author, author_id, body) VALUES (p_booking, p_author, app.current_user_id(), txt);
  DELETE FROM app.email_queue q WHERE q.booking_id = p_booking AND q.kind = 'client_issue_answer' AND q.sent_at IS NULL;
  INSERT INTO app.email_queue (booking_id, kind) VALUES (p_booking, 'client_issue_answer');
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id) VALUES (app.current_user_id(), 'issue.answered', 'ride_issues', p_booking);
END $$;

CREATE FUNCTION app.answer_ride_issue(p_booking uuid, p_body text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app.my_ride_issue(p_booking)) THEN RAISE EXCEPTION 'Dossier introuvable' USING ERRCODE = 'P0002'; END IF;
  PERFORM app.add_issue_answer(p_booking, 'driver', p_body, false);
END $$;

-- 3. XCELL : seulement les dossiers où le client a demandé de l'aide.
CREATE FUNCTION app.admin_ride_issues() RETURNS TABLE (booking_id uuid, reference text, kind text, status text, escalated_at timestamptz, waiting_since timestamptz, pickup_at timestamptz, ride_status text,
  owner_company text, owner_phone text, driver_company text, client_name text, messages jsonb)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
#variable_conflict use_column
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  RETURN QUERY SELECT b.id, b.reference, i.kind, i.status, i.escalated_at, i.waiting_since, b.pickup_at, b.status::text, d.company_name, p.phone,
    CASE WHEN b.assigned_driver_id <> b.owner_driver_id THEN a.company_name END, c.full_name, app.ride_issue_thread(b.id)
  FROM app.ride_issues i JOIN app.bookings b ON b.id = i.booking_id JOIN app.drivers d ON d.id = b.owner_driver_id JOIN app.profiles p ON p.id = d.id
  LEFT JOIN app.drivers a ON a.id = b.assigned_driver_id LEFT JOIN app.clients c ON c.id = b.client_id
  WHERE i.escalated_at IS NOT NULL ORDER BY (i.status = 'open') DESC, (i.status = 'answered') DESC, i.updated_at DESC LIMIT 50;
END $$;
CREATE FUNCTION app.admin_answer_issue(p_booking uuid, p_body text, p_resolve boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM app.ride_issues i WHERE i.booking_id = p_booking AND i.escalated_at IS NOT NULL) THEN RAISE EXCEPTION 'Dossier introuvable' USING ERRCODE = 'P0002'; END IF;
  PERFORM app.add_issue_answer(p_booking, 'xcell', p_body, COALESCE(p_resolve, false));
END $$;
CREATE FUNCTION app.admin_issues_pending() RETURNS integer
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  RETURN (SELECT count(*) FROM app.ride_issues i WHERE i.escalated_at IS NOT NULL AND i.status = 'open');
END $$;

-- 4. Alertes : e-mail et téléphone, comme pour les demandes.
ALTER TABLE app.email_queue DROP CONSTRAINT email_queue_kind_check;
ALTER TABLE app.email_queue ADD CONSTRAINT email_queue_kind_check
  CHECK (kind IN ('driver_request', 'driver_cancelled', 'client_received', 'client_confirmed', 'client_cancelled', 'client_rescheduled', 'client_alternatives', 'client_invoice', 'driver_issue', 'client_issue_answer'));

CREATE OR REPLACE FUNCTION app.claim_email_batch(p_limit int DEFAULT 50)
RETURNS TABLE (id bigint, kind text, to_email text, to_name text, company text, reference text, booking_id uuid, tracking_token text,
               pickup_at timestamptz, pickup_address text, dropoff_address text, total_cents bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
#variable_conflict use_column
BEGIN
  DELETE FROM app.email_queue q WHERE q.created_at < now() - interval '30 days';
  DELETE FROM app.email_queue q USING app.bookings b
  WHERE b.id = q.booking_id AND q.sent_at IS NULL AND (
    (q.kind NOT IN ('client_invoice', 'driver_issue', 'client_issue_answer') AND b.pickup_at < now()) OR (q.kind = 'client_invoice' AND app.client_invoice_id(b) IS NULL) OR q.created_at < now() - interval '24 hours'
    OR (q.kind = 'driver_issue' AND NOT EXISTS (SELECT 1 FROM app.ride_issues i WHERE i.booking_id = b.id AND i.status = 'open'))
    OR (q.kind IN ('driver_request', 'client_received') AND b.status NOT IN ('draft', 'quoted'))
    OR (q.kind IN ('client_confirmed', 'client_rescheduled') AND b.status NOT IN ('confirmed', 'accepted'))
    OR (q.kind LIKE 'driver%' AND NOT EXISTS (SELECT 1 FROM app.drivers d JOIN app.profiles p ON p.id = d.id WHERE d.id = b.owner_driver_id AND d.email_alerts AND p.email LIKE '%_@_%'))
    OR (q.kind LIKE 'client%' AND NOT EXISTS (SELECT 1 FROM app.clients c WHERE c.id = b.client_id AND c.email LIKE '%_@_%')));
  RETURN QUERY
  WITH picked AS (
    SELECT q.id FROM app.email_queue q
    WHERE q.sent_at IS NULL AND q.attempts < 3 AND (q.claimed_at IS NULL OR q.claimed_at < now() - interval '5 minutes')
    ORDER BY q.id LIMIT least(greatest(p_limit, 1), 100) FOR UPDATE SKIP LOCKED
  ), claimed AS (
    UPDATE app.email_queue q SET claimed_at = now(), attempts = q.attempts + 1 FROM picked WHERE q.id = picked.id RETURNING q.id, q.kind, q.booking_id
  )
  SELECT q.id, q.kind, CASE WHEN q.kind LIKE 'driver%' THEN p.email ELSE c.email END, CASE WHEN q.kind LIKE 'driver%' THEN p.display_name ELSE c.full_name END,
         d.company_name, b.reference, b.id, b.tracking_token, b.pickup_at,
         -- L'e-mail du chauffeur ne porte jamais les adresses du client.
         CASE WHEN q.kind LIKE 'client%' THEN b.pickup_address END, CASE WHEN q.kind LIKE 'client%' THEN b.dropoff_address END,
         CASE WHEN q.kind = 'client_invoice' THEN app.booking_due_cents(b.id) ELSE pv.total_cents END
  FROM claimed q JOIN app.bookings b ON b.id = q.booking_id JOIN app.drivers d ON d.id = b.owner_driver_id JOIN app.profiles p ON p.id = d.id
  LEFT JOIN app.clients c ON c.id = b.client_id LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
  ORDER BY q.id;
END $$;

CREATE OR REPLACE FUNCTION app.claim_push_batch(p_limit int DEFAULT 200)
RETURNS TABLE (kind app.notification_kind, title text, body text, link text, share_id uuid, endpoint text, p256dh text, auth text)
LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$
  WITH picked AS (
    SELECT n.id FROM app.notifications n
    WHERE n.pushed_at IS NULL AND n.read_at IS NULL
      AND (n.kind IN ('new_offer', 'offer_accepted', 'booking_request', 'quote_accepted')
           OR (n.kind = 'ride_status' AND n.title IN ('Course annulée', 'Course annulée par le client', 'Client en retard', 'Heure modifiée', 'Course à terminer', 'Voyageur modifié', 'Problème signalé'))
           OR (n.kind = 'account_update' AND (n.title LIKE 'Demande passager : %' OR n.title LIKE 'Entreprise : %' OR n.title = 'Aide demandée sur une course')))
      AND n.created_at > now() - interval '10 minutes'
      AND EXISTS (SELECT 1 FROM app.push_subscriptions s WHERE s.driver_id = n.recipient_id)
    ORDER BY n.id LIMIT least(greatest(p_limit, 1), 500) FOR UPDATE SKIP LOCKED
  ), claimed AS (
    UPDATE app.notifications n SET pushed_at = now() FROM picked WHERE n.id = picked.id RETURNING n.*
  )
  SELECT c.kind, c.title, c.body, c.link, c.share_id, s.endpoint, s.p256dh, s.auth
  FROM claimed c JOIN app.push_subscriptions s ON s.driver_id = c.recipient_id
$$;

REVOKE ALL ON FUNCTION app.ride_issue_open_to(app.bookings), app.ride_issue_label(text), app.ride_issue_thread(uuid), app.public_ride_issue(text), app.public_write_issue(text, text, text), app.tell_admins_issue(uuid),
  app.public_issue_step(text, text), app.add_issue_answer(uuid, text, text, boolean) FROM PUBLIC, app_user;
REVOKE ALL ON FUNCTION app.my_ride_issue(uuid), app.my_open_issues(), app.answer_ride_issue(uuid, text), app.admin_ride_issues(), app.admin_answer_issue(uuid, text, boolean), app.admin_issues_pending() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.my_ride_issue(uuid), app.my_open_issues(), app.answer_ride_issue(uuid, text), app.admin_ride_issues(), app.admin_answer_issue(uuid, text, boolean), app.admin_issues_pending() TO app_user;

COMMIT;
