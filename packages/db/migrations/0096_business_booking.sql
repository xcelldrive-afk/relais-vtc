-- Comptes entreprises : du devis accepté à la vraie course, avec le voyageur et un suivi dans l'espace de la société.
BEGIN;

-- Le voyageur : nom et téléphone seulement. Jamais de donnée de santé.
ALTER TABLE app.business_ride_drafts
  ADD COLUMN traveller_name text CHECK (traveller_name IS NULL OR char_length(btrim(traveller_name)) BETWEEN 2 AND 120),
  ADD COLUMN traveller_phone text CHECK (traveller_phone IS NULL OR char_length(traveller_phone) BETWEEN 6 AND 20);

-- Une demande donne une seule course. Aucune lecture directe : tout passe par les fonctions ci-dessous.
CREATE TABLE app.business_bookings (
  org_id uuid NOT NULL,
  ride_id uuid NOT NULL,
  booking_id uuid NOT NULL UNIQUE REFERENCES app.bookings(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, ride_id),
  FOREIGN KEY (org_id, ride_id) REFERENCES app.business_ride_drafts(org_id, id) ON DELETE CASCADE
);
ALTER TABLE app.business_bookings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.business_bookings FROM PUBLIC, app_user;

-- Le voyageur se renseigne ou se corrige jusqu'au départ du chauffeur, même après la validation : on le connaît souvent tard.
CREATE FUNCTION app.business_set_traveller(p_org uuid, p_id uuid, p_name text, p_phone text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  who uuid := app.current_user_id();
  b app.bookings;
  v_name text := NULLIF(btrim(p_name), '');
  v_phone text := NULLIF(btrim(p_phone), '');
BEGIN
  PERFORM 1 FROM app.business_ride_drafts d JOIN app.business_members m ON m.org_id = d.org_id AND m.user_id = who
    WHERE d.org_id = p_org AND d.id = p_id AND (m.role = 'manager' OR d.created_by = who) FOR UPDATE OF d;
  IF NOT FOUND THEN RAISE EXCEPTION 'Déplacement introuvable' USING ERRCODE = 'P0002'; END IF;
  IF v_name IS NULL OR char_length(v_name) NOT BETWEEN 2 AND 120 OR (v_phone IS NOT NULL AND v_phone !~ '^\+[0-9]{6,15}$') THEN
    RAISE EXCEPTION 'Voyageur invalide' USING ERRCODE = '22023';
  END IF;
  SELECT x.* INTO b FROM app.business_bookings l JOIN app.bookings x ON x.id = l.booking_id WHERE l.org_id = p_org AND l.ride_id = p_id FOR UPDATE OF x;
  IF FOUND THEN
    IF b.status NOT IN ('confirmed', 'accepted') THEN RAISE EXCEPTION 'Course déjà commencée ou terminée' USING ERRCODE = '55000'; END IF;
    UPDATE app.booking_passengers p SET full_name = v_name, phone = v_phone
      WHERE p.booking_id = b.id AND (p.full_name, p.phone) IS DISTINCT FROM (v_name, v_phone);
    IF FOUND THEN
      INSERT INTO app.notifications (recipient_id, kind, title, body, link)
      VALUES (COALESCE(b.assigned_driver_id, b.owner_driver_id), 'ride_status', 'Voyageur modifié', 'Course du ' || app.fmt_paris(b.pickup_at) || ' · ouvre la fiche pour voir le nom', '/espace/courses/' || b.id);
    END IF;
  END IF;
  UPDATE app.business_ride_drafts SET traveller_name = v_name, traveller_phone = v_phone, updated_at = now() WHERE org_id = p_org AND id = p_id;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data) VALUES (who, 'business.traveller_set', 'business_ride_drafts', p_id, jsonb_build_object('org_id', p_org));
END $$;

-- XCELL crée la course, au prix exact du devis que la société a demandé de poursuivre. Rappeler la fonction rend la même course.
CREATE FUNCTION app.admin_book_business_ride(p_org uuid, p_id uuid, p jsonb) RETURNS TABLE (booking_id uuid, reference text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
#variable_conflict use_column
DECLARE
  me uuid := app.current_user_id();
  d app.business_ride_drafts;
  q app.business_quote_drafts;
  company text;
  center text;
  customer uuid;
  bid uuid := gen_random_uuid();
  pvid uuid := gen_random_uuid();
  pickup timestamptz;
BEGIN
  IF NOT app.is_admin() OR NOT app.is_verified_driver(me) THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  SELECT * INTO d FROM app.business_ride_drafts x WHERE x.org_id = p_org AND x.id = p_id AND x.ops_sent_at IS NOT NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Demande introuvable' USING ERRCODE = 'P0002'; END IF;
  RETURN QUERY SELECT b.id, b.reference FROM app.business_bookings l JOIN app.bookings b ON b.id = l.booking_id WHERE l.org_id = p_org AND l.ride_id = p_id;
  IF FOUND THEN RETURN; END IF;
  SELECT x.* INTO q FROM app.business_quote_drafts x JOIN app.business_quote_responses r ON r.org_id = x.org_id AND r.ride_id = x.ride_id
    WHERE x.org_id = p_org AND x.ride_id = p_id AND x.published_at IS NOT NULL AND r.response = 'proceed';
  IF NOT FOUND THEN RAISE EXCEPTION 'La société n''a pas accepté ce devis' USING ERRCODE = '55000'; END IF;
  pickup := d.pickup_at_paris AT TIME ZONE 'Europe/Paris';
  IF pickup <= clock_timestamp() THEN RAISE EXCEPTION 'Départ passé' USING ERRCODE = '22023'; END IF;
  IF d.traveller_name IS NULL THEN RAISE EXCEPTION 'Voyageur à renseigner' USING ERRCODE = '22023', DETAIL = 'traveller'; END IF;
  IF COALESCE(btrim(p->>'pickupLabel'), '') = '' OR COALESCE(btrim(p->>'dropoffLabel'), '') = '' OR (p->>'pickupLon') IS NULL OR (p->>'pickupLat') IS NULL
     OR (p->>'dropoffLon') IS NULL OR (p->>'dropoffLat') IS NULL THEN RAISE EXCEPTION 'Adresses à choisir' USING ERRCODE = '22023'; END IF;
  SELECT o.name INTO company FROM app.business_orgs o WHERE o.id = p_org;
  SELECT c.code INTO center FROM app.business_cost_centers c WHERE c.org_id = p_org AND c.id = d.center_id;

  -- La société est un client du compte XCELL : on reprend sa fiche si une course l'a déjà créée.
  SELECT b.client_id INTO customer FROM app.business_bookings l JOIN app.bookings b ON b.id = l.booking_id
    WHERE l.org_id = p_org AND b.owner_driver_id = me AND b.client_id IS NOT NULL ORDER BY l.created_at DESC LIMIT 1;
  IF customer IS NULL THEN
    INSERT INTO app.clients (owner_driver_id, full_name, company) VALUES (me, company, company) RETURNING id INTO customer;
  END IF;

  INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, pickup_point, dropoff_address, dropoff_point,
                            pickup_at, passengers, luggage, vehicle_category, driver_notes)
  VALUES (bid, me, customer, 'own', 'draft',
          btrim(p->>'pickupLabel'), public.ST_SetSRID(public.ST_MakePoint((p->>'pickupLon')::float8, (p->>'pickupLat')::float8), 4326)::public.geography,
          btrim(p->>'dropoffLabel'), public.ST_SetSRID(public.ST_MakePoint((p->>'dropoffLon')::float8, (p->>'dropoffLat')::float8), 4326)::public.geography,
          pickup, d.passengers, COALESCE((p->>'luggage')::smallint, 0), COALESCE(NULLIF(p->>'vehicleCategory', ''), 'berline')::app.vehicle_cat, NULLIF(btrim(p->>'notes'), ''));
  INSERT INTO app.booking_passengers (booking_id, full_name, phone) VALUES (bid, d.traveller_name, d.traveller_phone);
  INSERT INTO app.price_versions (id, booking_id, total_cents, distance_m, duration_s, breakdown, created_by)
  VALUES (pvid, bid, q.amount_cents, (p->>'distanceM')::int, (p->>'durationS')::int, jsonb_build_object('source', 'business', 'company', company, 'center', center), me);
  UPDATE app.bookings b SET price_version_id = pvid WHERE b.id = bid;
  PERFORM app.set_booking_status(bid, 'confirmed'::app.booking_status);
  INSERT INTO app.business_bookings (org_id, ride_id, booking_id) VALUES (p_org, p_id, bid);
  UPDATE app.business_ride_drafts x SET ops_seen_at = COALESCE(x.ops_seen_at, clock_timestamp()) WHERE x.org_id = p_org AND x.id = p_id;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data) VALUES (me, 'business.ride_booked', 'bookings', bid, jsonb_build_object('org_id', p_org, 'ride_id', p_id));
  RETURN QUERY SELECT b.id, b.reference FROM app.bookings b WHERE b.id = bid;
END $$;

-- Les courses créées pour la société. Le réservant ne voit que les siennes ; le lien de suivi (qui montre le prix) est réservé aux référents.
CREATE FUNCTION app.business_ride_bookings(p_org uuid) RETURNS TABLE (ride_id uuid, reference text, status text, driver_company text, tracking_token text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT l.ride_id, b.reference, b.status::text, a.company_name, CASE WHEN m.role = 'manager' THEN b.tracking_token END
  FROM app.business_bookings l
  JOIN app.business_ride_drafts d ON d.org_id = l.org_id AND d.id = l.ride_id
  JOIN app.business_members m ON m.org_id = l.org_id AND m.user_id = app.current_user_id() AND (m.role = 'manager' OR d.created_by = m.user_id)
  JOIN app.bookings b ON b.id = l.booking_id
  LEFT JOIN app.drivers a ON a.id = b.assigned_driver_id AND b.status NOT IN ('draft', 'quoted', 'confirmed')
  WHERE l.org_id = p_org
$$;

CREATE OR REPLACE FUNCTION app.admin_business_ops_queue()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE='42501'; END IF;
  RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id',d.id,'org',d.org_id,'company',o.name,'center',c.code,'pickup',d.pickup,'dropoff',d.dropoff,
    'date',to_char(d.pickup_at_paris,'YYYY-MM-DD"T"HH24:MI'),'passengers',d.passengers,'traveller',d.traveller_name,
    'past',d.pickup_at_paris <= (now() AT TIME ZONE 'Europe/Paris'),'seen',d.ops_seen_at IS NOT NULL,
    'quote',CASE WHEN q.version IS NOT NULL THEN jsonb_build_object('amount',q.amount_cents,
      'expires',to_char(q.expires_at_paris,'YYYY-MM-DD"T"HH24:MI'),'version',q.version,'published',q.published_at IS NOT NULL,'response',r.response) END,
    'booking',CASE WHEN b.id IS NOT NULL THEN jsonb_build_object('id',b.id,'reference',b.reference,'status',b.status) END
  ) ORDER BY d.ops_seen_at IS NOT NULL, d.pickup_at_paris <= (now() AT TIME ZONE 'Europe/Paris'), d.pickup_at_paris,d.ops_sent_at,d.id),'[]'::jsonb)
  FROM (
    SELECT id,org_id,center_id,pickup,dropoff,pickup_at_paris,passengers,traveller_name,ops_seen_at,ops_sent_at FROM app.business_ride_drafts
    WHERE ops_sent_at IS NOT NULL
    ORDER BY ops_seen_at IS NOT NULL, pickup_at_paris <= (now() AT TIME ZONE 'Europe/Paris'), pickup_at_paris,ops_sent_at,id LIMIT 51
  ) d JOIN app.business_orgs o ON o.id=d.org_id
    JOIN app.business_cost_centers c ON c.org_id=d.org_id AND c.id=d.center_id
    LEFT JOIN app.business_quote_drafts q ON q.org_id=d.org_id AND q.ride_id=d.id
    LEFT JOIN app.business_quote_responses r ON r.org_id=d.org_id AND r.ride_id=d.id
    LEFT JOIN app.business_bookings l ON l.org_id=d.org_id AND l.ride_id=d.id
    LEFT JOIN app.bookings b ON b.id=l.booking_id);
END $$;

REVOKE ALL ON FUNCTION app.business_set_traveller(uuid, uuid, text, text), app.admin_book_business_ride(uuid, uuid, jsonb), app.business_ride_bookings(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.business_set_traveller(uuid, uuid, text, text), app.admin_book_business_ride(uuid, uuid, jsonb), app.business_ride_bookings(uuid) TO app_user;

COMMIT;
