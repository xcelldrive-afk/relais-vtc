-- Durées de conservation (accord de Mehdi du 27/12/2026) : demande sans course, 1 an ; client sans course, 3 ans ; factures, 10 ans.
-- Rien n'est supprimé du registre ni des factures : les données personnelles sont remplacées, chaque soir, par lots.
BEGIN;

-- Traces d'un client sur des courses : passager, messages, avis signé, alertes et comptes rattachés. Serveur seulement.
CREATE FUNCTION app.erase_ride_traces(p_ids uuid[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  UPDATE app.booking_passengers SET full_name = 'Client effacé', phone = NULL WHERE booking_id = ANY (p_ids);
  UPDATE app.bookings SET client_message = NULL, driver_notes = NULL
   WHERE id = ANY (p_ids) AND (client_message IS NOT NULL OR driver_notes IS NOT NULL);
  UPDATE app.passenger_change_requests SET note = 'Message effacé' WHERE booking_id = ANY (p_ids);
  UPDATE app.ride_issue_messages SET body = 'Message effacé' WHERE booking_id = ANY (p_ids);
  UPDATE app.reviews SET display_name = NULL WHERE booking_id = ANY (p_ids);
  DELETE FROM app.passenger_booking_accounts WHERE booking_id = ANY (p_ids);
  DELETE FROM app.public_booking_attempts WHERE booking_id = ANY (p_ids);
  DELETE FROM app.notifications WHERE link LIKE '/espace/courses/%' AND split_part(split_part(link, '#', 1), '/', 4) = ANY (p_ids::text[]);
END $$;

-- Adresses et lien de suivi, seulement pour une course sans facture ni écriture comptable. Serveur seulement.
CREATE FUNCTION app.erase_ride_places(p_ids uuid[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE ids uuid[];
BEGIN
  SELECT array_agg(b.id) INTO ids FROM app.bookings b WHERE b.id = ANY (p_ids)
     AND NOT EXISTS (SELECT 1 FROM app.documents d WHERE d.booking_id = b.id AND d.kind::text NOT IN ('devis', 'bon_commande', 'bon_reservation'))
     AND NOT EXISTS (SELECT 1 FROM app.free_documents f WHERE f.booking_id = b.id)
     AND NOT EXISTS (SELECT 1 FROM app.ledger_transactions t WHERE t.booking_id = b.id);
  IF ids IS NULL THEN RETURN; END IF;
  UPDATE app.bookings SET pickup_address = 'Adresse effacée', dropoff_address = 'Adresse effacée', pickup_point = NULL, dropoff_point = NULL,
         tracking_token = translate(encode(public.gen_random_bytes(18), 'base64'), '+/', '-_')
   WHERE id = ANY (ids);
  UPDATE app.documents SET recipient_label = 'Client effacé' WHERE booking_id = ANY (ids);
  UPDATE app.network_quote_rounds SET snapshot = snapshot - ARRAY['pickup', 'dropoff', 'pickup_point', 'dropoff_point'] WHERE booking_id = ANY (ids);
END $$;

-- Effacement demandé par le client : mêmes refus qu'avant, traces effacées en plus (signalements, avis signé, demandes de changement).
CREATE OR REPLACE FUNCTION app.client_erase(p_client uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  uid uuid := app.current_user_id();
  c app.clients;
  erased constant text := 'Client effacé';
BEGIN
  SELECT * INTO c FROM app.clients WHERE id = p_client AND owner_driver_id = uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Client introuvable' USING ERRCODE = 'P0002'; END IF;
  IF EXISTS (SELECT 1 FROM app.bookings b WHERE b.client_id = c.id
             AND b.status IN ('draft', 'quoted', 'confirmed', 'accepted', 'en_route', 'arrived', 'on_board')) THEN
    RAISE EXCEPTION 'Courses en cours ou à venir' USING ERRCODE = 'P0001';
  END IF;
  PERFORM app.erase_ride_traces(ARRAY(SELECT id FROM app.bookings WHERE client_id = c.id));
  IF length(c.full_name) >= 3 THEN
    UPDATE app.notifications SET body = replace(body, c.full_name, erased)
     WHERE recipient_id = uid AND strpos(body, c.full_name) > 0;
  END IF;
  UPDATE app.clients SET full_name = erased, phone = NULL, email = NULL, company = NULL, notes = NULL WHERE id = c.id;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id) VALUES (uid, 'client.erased', 'clients', c.id);
END $$;

-- Passage du soir (serveur seulement). Relançable sans risque : une ligne déjà effacée n'est plus choisie.
CREATE FUNCTION app.erase_old_data(p_now timestamptz DEFAULT now(), p_limit int DEFAULT 200) RETURNS TABLE (requests int, clients int)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  dead uuid[];
  gone uuid[];
  rides uuid[];
BEGIN
  -- 1. Demandes jamais devenues une course, dont la date est passée depuis plus d'un an.
  SELECT array_agg(x.id) INTO dead FROM (
    SELECT b.id FROM app.bookings b
     WHERE b.status IN ('draft', 'quoted', 'cancelled') AND greatest(b.pickup_at, b.created_at) < p_now - interval '1 year'
       AND b.pickup_address <> 'Adresse effacée'
       AND NOT EXISTS (SELECT 1 FROM app.documents d WHERE d.booking_id = b.id AND d.kind::text NOT IN ('devis', 'bon_commande', 'bon_reservation'))
       AND NOT EXISTS (SELECT 1 FROM app.free_documents f WHERE f.booking_id = b.id)
       AND NOT EXISTS (SELECT 1 FROM app.ledger_transactions t WHERE t.booking_id = b.id)
     ORDER BY b.pickup_at LIMIT p_limit FOR UPDATE OF b SKIP LOCKED) x;
  IF dead IS NOT NULL THEN
    PERFORM app.erase_ride_traces(dead);
    PERFORM app.erase_ride_places(dead);
  END IF;

  -- 2. Fiches clients : plus aucune course depuis 3 ans, ou seulement des demandes déjà effacées ci-dessus.
  SELECT array_agg(x.id) INTO gone FROM (
    SELECT c.id FROM app.clients c
     WHERE c.full_name <> 'Client effacé' AND (
       (c.created_at < p_now - interval '3 years'
        AND NOT EXISTS (SELECT 1 FROM app.bookings b WHERE b.client_id = c.id AND greatest(b.pickup_at, b.created_at) >= p_now - interval '3 years')
        AND NOT EXISTS (SELECT 1 FROM app.free_documents f WHERE f.client_id = c.id AND f.updated_at >= p_now - interval '3 years')
        AND NOT EXISTS (SELECT 1 FROM app.client_account_links l WHERE l.client_id = c.id AND l.linked_at >= p_now - interval '3 years'))
       OR
       (c.created_at < p_now - interval '1 year'
        AND EXISTS (SELECT 1 FROM app.bookings b WHERE b.client_id = c.id)
        AND NOT EXISTS (SELECT 1 FROM app.bookings b WHERE b.client_id = c.id AND b.pickup_address <> 'Adresse effacée')
        AND NOT EXISTS (SELECT 1 FROM app.free_documents f WHERE f.client_id = c.id)
        AND NOT EXISTS (SELECT 1 FROM app.client_account_links l WHERE l.client_id = c.id)))
     ORDER BY c.created_at LIMIT p_limit FOR UPDATE OF c SKIP LOCKED) x;
  IF gone IS NOT NULL THEN
    rides := ARRAY(SELECT b.id FROM app.bookings b WHERE b.client_id = ANY (gone));
    PERFORM app.erase_ride_traces(rides);
    PERFORM app.erase_ride_places(rides);
    DELETE FROM app.client_account_invites WHERE client_id = ANY (gone);
    DELETE FROM app.client_account_links WHERE client_id = ANY (gone);
    UPDATE app.clients SET full_name = 'Client effacé', phone = NULL, email = NULL, company = NULL, notes = NULL WHERE id = ANY (gone);
  END IF;

  requests := coalesce(cardinality(dead), 0);
  clients := coalesce(cardinality(gone), 0);
  IF requests + clients > 0 THEN
    INSERT INTO app.audit_logs (actor_id, action, entity, data)
    VALUES (NULL, 'retention.erased', 'clients', jsonb_build_object('requests', requests, 'clients', clients));
  END IF;
  RETURN NEXT;
END $$;

REVOKE ALL ON FUNCTION app.erase_ride_traces(uuid[]), app.erase_ride_places(uuid[]), app.erase_old_data(timestamptz, int) FROM PUBLIC, app_user;

COMMIT;
