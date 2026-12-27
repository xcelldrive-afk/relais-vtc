-- Demande en ligne sans réponse : le chauffeur est relancé, puis le client peut choisir un autre chauffeur.
-- Règle de Mehdi (25/12/2026) : 1 heure, ou 15 minutes quand le départ est dans moins de 3 heures.
BEGIN;

-- Heure à partir de laquelle le client peut changer de chauffeur.
CREATE FUNCTION app.request_answer_by(p_created timestamptz, p_pickup timestamptz) RETURNS timestamptz
LANGUAGE sql IMMUTABLE SET search_path = app, pg_temp AS $$
  SELECT least(p_created + interval '1 hour', greatest(p_created + interval '15 minutes', p_pickup - interval '3 hours'))
$$;
REVOKE ALL ON FUNCTION app.request_answer_by(timestamptz, timestamptz) FROM PUBLIC, app_user;

CREATE TABLE app.request_followups (
  booking_id  uuid PRIMARY KEY REFERENCES app.bookings(id) ON DELETE CASCADE,
  reminded_at timestamptz,
  told_at     timestamptz,
  replaced_by uuid UNIQUE REFERENCES app.bookings(id) ON DELETE SET NULL
);
ALTER TABLE app.request_followups ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.request_followups FROM PUBLIC, app_user;

-- Demande d'un client en ligne, encore sans réponse. Un devis est déjà une réponse ; une demande au réseau suit son propre parcours.
CREATE FUNCTION app.request_waiting(b app.bookings, p_now timestamptz) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT b.status = 'draft' AND b.source = 'own' AND b.channel IS NOT NULL AND b.pickup_at > p_now
    AND NOT EXISTS (SELECT 1 FROM app.booking_network_preferences n WHERE n.booking_id = b.id)
$$;
-- Le client d'un chauffeur (compte rattaché) ou d'un de ses partenaires reste le sien : on lui propose seulement de l'appeler.
CREATE FUNCTION app.request_switchable(b app.bookings, p_now timestamptz) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT app.request_waiting(b, p_now) AND p_now >= app.request_answer_by(b.created_at, b.pickup_at) AND b.pickup_at > p_now + interval '1 hour'
    AND b.partner_id IS NULL AND b.pickup_point IS NOT NULL AND b.dropoff_point IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM app.client_account_links l WHERE l.client_id = b.client_id)
    AND EXISTS (SELECT 1 FROM app.booking_passengers bp WHERE bp.booking_id = b.id AND bp.phone IS NOT NULL)
$$;

-- Page de suivi : état de l'attente. Le trajet sert au calcul des prix par le serveur ; aucune coordonnée du client n'est rendue.
CREATE FUNCTION app.public_request_state(p_token text, p_now timestamptz DEFAULT now())
RETURNS TABLE (waiting boolean, answer_by timestamptz, switchable boolean, switchable_later boolean, replaced_token text, owner_slug text,
               pickup_label text, pickup_lon float8, pickup_lat float8, dropoff_label text, dropoff_lon float8, dropoff_lat float8,
               pickup_at timestamptz, passengers int, luggage int, options jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT app.request_waiting(b, p_now), app.request_answer_by(b.created_at, b.pickup_at), app.request_switchable(b, p_now),
         app.request_switchable(b, greatest(p_now, app.request_answer_by(b.created_at, b.pickup_at))), nb.tracking_token, d.slug,
         b.pickup_address, public.ST_X(b.pickup_point::public.geometry), public.ST_Y(b.pickup_point::public.geometry),
         b.dropoff_address, public.ST_X(b.dropoff_point::public.geometry), public.ST_Y(b.dropoff_point::public.geometry),
         b.pickup_at, b.passengers::int, b.luggage::int,
         COALESCE((SELECT jsonb_object_agg(o.kind, o.quantity) FROM app.booking_options o WHERE o.booking_id = b.id), '{}'::jsonb)
  FROM app.bookings b JOIN app.drivers d ON d.id = b.owner_driver_id
  LEFT JOIN app.request_followups f ON f.booking_id = b.id LEFT JOIN app.bookings nb ON nb.id = f.replaced_by
  WHERE b.tracking_token = p_token
$$;

-- Le chauffeur voit jusqu'à quand répondre, et si le client pourra ensuite en choisir un autre.
CREATE FUNCTION app.my_request_deadline(p_booking uuid) RETURNS TABLE (answer_by timestamptz, can_switch boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT app.request_answer_by(b.created_at, b.pickup_at), app.request_switchable(b, greatest(now(), app.request_answer_by(b.created_at, b.pickup_at)))
  FROM app.bookings b WHERE b.id = p_booking AND b.owner_driver_id = app.current_user_id() AND app.request_waiting(b, now())
$$;

-- Le client choisit un autre chauffeur : nouvelle demande et annulation de l'ancienne d'un seul bloc, jamais deux chauffeurs.
-- p_offer ne porte que le chauffeur choisi et son prix ; trajet, passager et coordonnées viennent de la première demande.
CREATE FUNCTION app.public_switch_driver(p_token text, p_offer jsonb) RETURNS TABLE (reference text, tracking_token text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
#variable_conflict use_column
DECLARE
  b app.bookings;
  bp app.booking_passengers;
  done uuid;
  nid uuid;
  account uuid;
  mail text;
BEGIN
  SELECT * INTO b FROM app.bookings WHERE tracking_token = p_token FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = 'P0002'; END IF;
  -- Deux envois du même choix : le même résultat.
  SELECT f.replaced_by INTO done FROM app.request_followups f WHERE f.booking_id = b.id;
  IF done IS NOT NULL THEN
    RETURN QUERY SELECT n.reference, n.tracking_token FROM app.bookings n WHERE n.id = done;
    RETURN;
  END IF;
  IF NOT app.request_switchable(b, now()) THEN RAISE EXCEPTION 'Changement impossible' USING ERRCODE = 'P0093'; END IF;
  IF lower(p_offer->>'slug') = (SELECT slug FROM app.drivers WHERE id = b.owner_driver_id) THEN
    RAISE EXCEPTION 'Même chauffeur' USING ERRCODE = 'P0093';
  END IF;
  IF app.public_driver_unavailable(p_offer->>'slug', b.pickup_at) THEN RAISE EXCEPTION 'Chauffeur absent' USING ERRCODE = 'P0093'; END IF;
  SELECT * INTO bp FROM app.booking_passengers WHERE booking_id = b.id;
  SELECT email INTO mail FROM app.clients WHERE id = b.client_id;
  SELECT passenger_user_id INTO account FROM app.passenger_booking_accounts WHERE booking_id = b.id;

  SELECT q.booking_id INTO STRICT nid FROM app.public_booking_request(jsonb_build_object(
    'slug', p_offer->>'slug', 'totalCents', p_offer->'totalCents', 'distanceM', p_offer->'distanceM', 'durationS', p_offer->'durationS',
    'breakdown', p_offer->'breakdown', 'vehicleCategory', p_offer->>'vehicleCategory',
    'clientName', bp.full_name, 'phone', bp.phone, 'email', COALESCE(mail, ''), 'message', COALESCE(b.client_message, ''),
    'pickupLabel', b.pickup_address, 'pickupLon', public.ST_X(b.pickup_point::public.geometry), 'pickupLat', public.ST_Y(b.pickup_point::public.geometry),
    'dropoffLabel', b.dropoff_address, 'dropoffLon', public.ST_X(b.dropoff_point::public.geometry), 'dropoffLat', public.ST_Y(b.dropoff_point::public.geometry),
    'pickupAt', b.pickup_at, 'passengers', b.passengers, 'luggage', b.luggage, 'channel', 'page',
    'options', COALESCE((SELECT jsonb_object_agg(o.kind, o.quantity) FROM app.booking_options o WHERE o.booking_id = b.id), '{}'::jsonb))) q;
  -- L'historique du compte passager suit la nouvelle demande.
  IF account IS NOT NULL THEN INSERT INTO app.passenger_booking_accounts (booking_id, passenger_user_id) VALUES (nid, account); END IF;

  -- « replaced » : ni « annulée par le client », ni « le chauffeur refuse ». Le client reçoit seulement l'e-mail de sa nouvelle demande.
  PERFORM set_config('app.cancelled_by', 'replaced', true);
  UPDATE app.bookings SET status = 'cancelled' WHERE id = b.id;
  PERFORM set_config('app.cancelled_by', '', true);
  INSERT INTO app.request_followups (booking_id, replaced_by) VALUES (b.id, nid)
  ON CONFLICT (booking_id) DO UPDATE SET replaced_by = nid;
  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  VALUES (b.owner_driver_id, 'ride_status', 'Le client a choisi un autre chauffeur', 'Demande restée sans réponse · ' || app.fmt_paris(b.pickup_at), '/espace/courses/' || b.id);
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data) VALUES (NULL, 'booking.driver_switched', 'bookings', b.id, jsonb_build_object('new_booking', nid));
  RETURN QUERY SELECT n.reference, n.tracking_token FROM app.bookings n WHERE n.id = nid;
END $$;

-- E-mails : aucun message d'annulation quand le client a changé de chauffeur ; nouveau message « d'autres chauffeurs ».
ALTER TABLE app.email_queue DROP CONSTRAINT email_queue_kind_check;
ALTER TABLE app.email_queue ADD CONSTRAINT email_queue_kind_check
  CHECK (kind IN ('driver_request', 'driver_cancelled', 'client_received', 'client_confirmed', 'client_cancelled', 'client_rescheduled', 'client_alternatives'));

CREATE OR REPLACE FUNCTION app.queue_booking_emails() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  kinds text[] := '{}';
  who text := COALESCE(current_setting('app.cancelled_by', true), '');
BEGIN
  IF NEW.channel IS NULL OR NEW.source NOT IN ('own', 'public') THEN RETURN NULL; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'draft' THEN kinds := ARRAY['driver_request', 'client_received']; END IF;
  ELSE
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF NEW.status = 'confirmed' AND OLD.status IN ('draft', 'quoted') THEN kinds := kinds || 'client_confirmed'::text;
      ELSIF NEW.status = 'cancelled' AND who <> 'replaced' THEN
        kinds := kinds || CASE WHEN who = 'client' THEN 'driver_cancelled' ELSE 'client_cancelled' END;
      END IF;
    ELSIF NEW.pickup_at IS DISTINCT FROM OLD.pickup_at AND NEW.status IN ('confirmed', 'accepted') THEN
      kinds := kinds || 'client_rescheduled'::text;
    END IF;
  END IF;
  -- Un message pas encore parti est remplacé par le plus récent du même type.
  DELETE FROM app.email_queue WHERE booking_id = NEW.id AND kind = ANY (kinds) AND sent_at IS NULL;
  INSERT INTO app.email_queue (booking_id, kind) SELECT NEW.id, unnest(kinds);
  RETURN NULL;
END $$;

-- « D'autres chauffeurs » ne part que si la demande attend toujours.
CREATE FUNCTION app.drop_stale_alternatives() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  DELETE FROM app.email_queue WHERE booking_id = NEW.id AND kind = 'client_alternatives' AND sent_at IS NULL;
  RETURN NULL;
END $$;
CREATE TRIGGER drop_stale_alternatives AFTER UPDATE OF status ON app.bookings
  FOR EACH ROW WHEN (OLD.status = 'draft' AND NEW.status <> 'draft') EXECUTE FUNCTION app.drop_stale_alternatives();

-- Relances (serveur seulement) : une au chauffeur à la moitié du délai, un message au client quand il peut changer. Sans doublon.
CREATE FUNCTION app.follow_unanswered(p_now timestamptz DEFAULT now()) RETURNS TABLE (reminded int, told int)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  b app.bookings;
  answer timestamptz;
  n1 int := 0;
  n2 int := 0;
BEGIN
  FOR b IN SELECT * FROM app.bookings x WHERE x.status = 'draft' AND x.channel IS NOT NULL AND x.pickup_at > p_now
           AND x.created_at <= p_now - interval '7 minutes' ORDER BY x.created_at LIMIT 200 FOR UPDATE SKIP LOCKED LOOP
    CONTINUE WHEN NOT app.request_waiting(b, p_now);
    answer := app.request_answer_by(b.created_at, b.pickup_at);
    INSERT INTO app.request_followups (booking_id) VALUES (b.id) ON CONFLICT DO NOTHING;
    IF p_now >= b.created_at + (answer - b.created_at) / 2 THEN
      UPDATE app.request_followups SET reminded_at = p_now WHERE booking_id = b.id AND reminded_at IS NULL;
      IF FOUND THEN
        INSERT INTO app.notifications (recipient_id, kind, title, body, link)
        VALUES (b.owner_driver_id, 'booking_request', 'Un client attend ta réponse',
                'Course du ' || app.fmt_paris(b.pickup_at) || CASE WHEN p_now < answer
                  THEN ' · réponds avant ' || to_char(answer AT TIME ZONE 'Europe/Paris', 'HH24:MI') ELSE ' · réponds vite' END,
                '/espace/courses/' || b.id);
        n1 := n1 + 1;
      END IF;
    END IF;
    IF app.request_switchable(b, p_now) THEN
      UPDATE app.request_followups SET told_at = p_now WHERE booking_id = b.id AND told_at IS NULL;
      IF FOUND THEN INSERT INTO app.email_queue (booking_id, kind) VALUES (b.id, 'client_alternatives'); n2 := n2 + 1; END IF;
    END IF;
  END LOOP;
  RETURN QUERY SELECT n1, n2;
END $$;

REVOKE ALL ON FUNCTION app.request_waiting(app.bookings, timestamptz), app.request_switchable(app.bookings, timestamptz), app.public_request_state(text, timestamptz),
  app.public_switch_driver(text, jsonb), app.drop_stale_alternatives(), app.follow_unanswered(timestamptz), app.queue_booking_emails() FROM PUBLIC, app_user;
REVOKE ALL ON FUNCTION app.my_request_deadline(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.my_request_deadline(uuid) TO app_user;
COMMIT;
