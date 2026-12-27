-- Réservation d'un passager rattaché : identité vérifiée côté serveur, rattachement revérifié en transaction.
BEGIN;
ALTER TABLE app.drivers DROP CONSTRAINT drivers_slug_not_reserved;
ALTER TABLE app.drivers ADD CONSTRAINT drivers_slug_not_reserved CHECK (slug NOT IN (
  'espace','admin','devis','api','connexion','inscription','bienvenue','simulateur','auth','compte','aide','contact',
  'mentions-legales','confidentialite','cgu','cgv','chauffeurs','chauffeur','reserver','reservation','partenaires','entreprises',
  'plateformes','assistance','tarifs','blog','suivi','partenaire','passager'
)) NOT VALID;

CREATE OR REPLACE FUNCTION app.passenger_client_link()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT jsonb_build_object('company',d.company_name,'slug',d.slug,'linked_at',l.linked_at)
  FROM app.client_account_links l JOIN app.clients c ON c.id=l.client_id JOIN app.drivers d ON d.id=c.owner_driver_id
  WHERE l.passenger_user_id=app.current_user_id()
$$;

CREATE OR REPLACE FUNCTION app.public_booking_request(p jsonb)
RETURNS TABLE (booking_id uuid, reference text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  d app.drivers;
  pickup timestamptz := (p->>'pickupAt')::timestamptz;
  v_phone text := p->>'phone';
  cid uuid;
  linked_account text := p->>'linkedAccountId';
  bid uuid := gen_random_uuid();
  pvid uuid := gen_random_uuid();
  k text;
  n int;
  ref text;
  pid uuid;
  pname text;
  v_channel text := CASE WHEN p->>'channel' = 'qr' THEN 'qr' ELSE 'page' END;
BEGIN
  SELECT * INTO d FROM app.drivers WHERE slug = lower(p->>'slug') AND status = 'verified';
  IF NOT FOUND THEN RAISE EXCEPTION 'Chauffeur introuvable' USING ERRCODE = 'P0002'; END IF;
  IF pickup < now() + interval '1 hour' THEN RAISE EXCEPTION 'Délai trop court' USING ERRCODE = 'P0001'; END IF;
  IF v_phone IS NULL OR v_phone !~ '^\+[0-9]{8,15}$' THEN RAISE EXCEPTION 'Téléphone invalide' USING ERRCODE = 'P0001'; END IF;
  FOR k IN SELECT jsonb_object_keys(COALESCE(p->'options', '{}'::jsonb)) LOOP
    IF NOT EXISTS (SELECT 1 FROM app.driver_options WHERE driver_id = d.id AND kind::text = k AND available) THEN
      RAISE EXCEPTION 'Option non proposée' USING ERRCODE = 'P0001';
    END IF;
  END LOOP;
  -- Un identifiant de compte ne provient que du serveur authentifié. La base revalide le rattachement sous verrou.
  IF linked_account IS NOT NULL THEN
    IF linked_account !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
      RAISE EXCEPTION 'Rattachement non valide' USING ERRCODE='P4091';
    END IF;
    SELECT c.id INTO cid FROM app.client_account_links l JOIN app.clients c ON c.id=l.client_id
      WHERE l.passenger_user_id=linked_account::uuid AND c.owner_driver_id=d.id FOR SHARE OF l,c;
    IF NOT FOUND THEN RAISE EXCEPTION 'Rattachement non valide' USING ERRCODE='P4091'; END IF;
  ELSE
    -- Le téléphone non vérifié n'autorise pas une attribution à un compte rattaché.
    SELECT c.id INTO cid FROM app.clients c WHERE c.owner_driver_id=d.id AND c.phone=v_phone
      AND NOT EXISTS(SELECT 1 FROM app.client_account_links l WHERE l.client_id=c.id) ORDER BY c.created_at LIMIT 1;
  END IF;

  -- Anti-abus : le numéro du passager ou la fiche rattachée, sans modifier la fiche historique.
  SELECT count(*) INTO n FROM app.audit_logs a
   JOIN app.bookings b ON b.id=a.entity_id
   LEFT JOIN app.booking_passengers bp ON bp.booking_id=b.id
   WHERE a.action='booking.requested' AND a.at>now()-interval '24 hours'
     AND b.owner_driver_id=d.id AND (bp.phone=v_phone OR (cid IS NOT NULL AND b.client_id=cid));
  IF n>=5 THEN RAISE EXCEPTION 'Trop de demandes' USING ERRCODE='P0001'; END IF;

  -- Partenaire : seulement un partenaire actif de ce chauffeur ; sinon la demande part sans partenaire.
  IF p->>'partnerCode' IS NOT NULL THEN
    SELECT pa.id, pa.name INTO pid, pname FROM app.partners pa
     WHERE pa.code = lower(p->>'partnerCode') AND pa.owner_driver_id = d.id AND pa.active;
  END IF;

  IF cid IS NULL THEN
    INSERT INTO app.clients (owner_driver_id, full_name, phone, email)
    VALUES (d.id, p->>'clientName', v_phone, NULLIF(p->>'email', '')) RETURNING id INTO cid;
  END IF;

  INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, pickup_point, dropoff_address, dropoff_point,
                            pickup_at, passengers, luggage, vehicle_category, client_message, partner_id, channel)
  VALUES (bid, d.id, cid, 'own', 'draft',
          p->>'pickupLabel', public.ST_SetSRID(public.ST_MakePoint((p->>'pickupLon')::float8, (p->>'pickupLat')::float8), 4326)::public.geography,
          p->>'dropoffLabel', public.ST_SetSRID(public.ST_MakePoint((p->>'dropoffLon')::float8, (p->>'dropoffLat')::float8), 4326)::public.geography,
          pickup, (p->>'passengers')::smallint, (p->>'luggage')::smallint, COALESCE((p->>'vehicleCategory')::app.vehicle_cat, 'berline'),
          NULLIF(p->>'message', ''), pid, v_channel);
  INSERT INTO app.booking_passengers (booking_id, full_name, phone) VALUES (bid, p->>'clientName', v_phone);
  INSERT INTO app.booking_options (booking_id, kind, quantity)
  SELECT bid, key::app.option_kind, value::int FROM jsonb_each_text(COALESCE(p->'options', '{}'::jsonb));
  -- Prix calculé par le serveur avec la grille du chauffeur : il en est l'auteur.
  INSERT INTO app.price_versions (id, booking_id, total_cents, distance_m, duration_s, breakdown, created_by)
  VALUES (pvid, bid, (p->>'totalCents')::bigint, (p->>'distanceM')::int, (p->>'durationS')::int, COALESCE(p->'breakdown', '{}'::jsonb), d.id);
  UPDATE app.bookings SET price_version_id = pvid WHERE id = bid RETURNING bookings.reference INTO ref;

  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  VALUES (d.id, 'booking_request', 'Nouvelle demande de réservation',
          (p->>'clientName') || ' · ' || app.fmt_paris(pickup) || ' · ' || app.fmt_euros((p->>'totalCents')::bigint)
            || COALESCE(' · via ' || pname, ''),
          '/espace/courses/' || bid);
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (NULL, 'booking.requested', 'bookings', bid, jsonb_build_object('slug', d.slug, 'partner_id', pid, 'channel', v_channel, 'account_linked', linked_account IS NOT NULL));

  booking_id := bid;
  reference := ref;
  RETURN NEXT;
END $$;

REVOKE ALL ON FUNCTION app.public_booking_request(jsonb) FROM PUBLIC,app_user;
COMMIT;
