-- Aller-retour créé par le chauffeur : les deux courses sont reliées, et un seul devis vaut pour les deux.
-- Chaque trajet garde son prix figé, sa référence, ses bons et sa facture. Aucune donnée existante modifiée.
BEGIN;

-- Le détenteur relie son aller et son retour. Relier deux fois ne change rien.
CREATE FUNCTION app.link_round_trip(p_out uuid, p_back uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid := app.current_user_id(); a app.bookings; b app.bookings;
BEGIN
  SELECT * INTO a FROM app.bookings WHERE id = p_out; SELECT * INTO b FROM app.bookings WHERE id = p_back;
  IF me IS NULL OR a.owner_driver_id IS DISTINCT FROM me OR b.owner_driver_id IS DISTINCT FROM me THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = '42501'; END IF;
  IF a.id = b.id OR a.client_id IS DISTINCT FROM b.client_id OR b.pickup_at <= a.pickup_at THEN RAISE EXCEPTION 'Aller-retour à revoir' USING ERRCODE = '22023'; END IF;
  INSERT INTO app.round_trips (outbound_token, return_token) VALUES (a.tracking_token, b.tracking_token) ON CONFLICT DO NOTHING;
END $$;

-- L'autre trajet d'une course, pour son détenteur seulement.
CREATE FUNCTION app.my_other_leg(p_booking uuid) RETURNS TABLE (id uuid, is_return boolean, pickup_at timestamptz, status text, total_cents bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT o.id, r.outbound_token = b.tracking_token, o.pickup_at, o.status::text, pv.total_cents
  FROM app.bookings b
  JOIN app.round_trips r ON b.tracking_token IN (r.outbound_token, r.return_token)
  JOIN app.bookings o ON o.tracking_token = CASE WHEN r.outbound_token = b.tracking_token THEN r.return_token ELSE r.outbound_token END
  LEFT JOIN app.price_versions pv ON pv.id = o.price_version_id
  WHERE b.id = p_booking AND b.owner_driver_id = app.current_user_id() AND o.owner_driver_id = b.owner_driver_id LIMIT 1
$$;

-- L'autre trajet vu depuis un devis (serveur seulement) : encore à accepter, ou accepté avec lui.
CREATE FUNCTION app.quote_other_leg(p_token text)
RETURNS TABLE (is_return boolean, pickup_address text, dropoff_address text, pickup_at timestamptz, total_cents bigint, accepted boolean, reservation_number text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT r.outbound_token = b.tracking_token, o.pickup_address, o.dropoff_address, o.pickup_at, pv.total_cents, q.accepted_at IS NOT NULL,
    CASE WHEN q.accepted_at IS NOT NULL THEN (SELECT d.number FROM app.documents d WHERE d.booking_id = o.id AND d.kind = 'bon_reservation' ORDER BY d.issued_at DESC LIMIT 1) END
  FROM app.quotes q
  JOIN app.bookings b ON b.id = q.booking_id
  JOIN app.round_trips r ON b.tracking_token IN (r.outbound_token, r.return_token)
  JOIN app.bookings o ON o.tracking_token = CASE WHEN r.outbound_token = b.tracking_token THEN r.return_token ELSE r.outbound_token END AND o.owner_driver_id = b.owner_driver_id
  JOIN app.price_versions pv ON pv.id = o.price_version_id
  WHERE q.token_hash = public.digest(p_token, 'sha256')
    AND CASE WHEN q.accepted_at IS NULL THEN b.status = 'quoted' AND o.status = 'quoted' AND o.pickup_at > now()
             ELSE EXISTS (SELECT 1 FROM app.quotes x WHERE x.booking_id = o.id AND x.accepted_at = q.accepted_at) END
  LIMIT 1
$$;

-- Le client accepte les deux trajets d'un coup (serveur seulement). p_total : prix affiché ; s'il a changé, rien n'est accepté.
CREATE FUNCTION app.accept_round_trip_quote(p_token text, p_total bigint)
RETURNS TABLE (booking_id uuid, order_number text, reservation_number text, accepted_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
#variable_conflict use_column
DECLARE q app.quotes; b app.bookings; o app.bookings; tok text; total bigint;
BEGIN
  SELECT * INTO q FROM app.quotes x WHERE x.token_hash = public.digest(p_token, 'sha256');
  IF NOT FOUND THEN RAISE EXCEPTION 'Devis introuvable' USING ERRCODE = 'P0002'; END IF;
  SELECT * INTO b FROM app.bookings x WHERE x.id = q.booking_id;
  SELECT x.* INTO o FROM app.round_trips r JOIN app.bookings x ON x.tracking_token = CASE WHEN r.outbound_token = b.tracking_token THEN r.return_token ELSE r.outbound_token END
    WHERE b.tracking_token IN (r.outbound_token, r.return_token) AND x.owner_driver_id = b.owner_driver_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Devis plus valable' USING ERRCODE = 'P0001'; END IF;
  -- Toujours dans le même ordre : deux acceptations en même temps s'attendent au lieu de se bloquer.
  PERFORM 1 FROM app.bookings x WHERE x.id IN (b.id, o.id) ORDER BY x.id FOR UPDATE;
  SELECT * INTO q FROM app.quotes x WHERE x.id = q.id;
  IF q.accepted_at IS NULL THEN
    SELECT * INTO b FROM app.bookings x WHERE x.id = b.id; SELECT * INTO o FROM app.bookings x WHERE x.id = o.id;
    SELECT sum(pv.total_cents) INTO total FROM app.price_versions pv WHERE pv.id IN (b.price_version_id, o.price_version_id);
    IF b.status <> 'quoted' OR o.status <> 'quoted' OR o.pickup_at <= now() OR total IS DISTINCT FROM p_total THEN RAISE EXCEPTION 'Devis plus valable' USING ERRCODE = 'P0001'; END IF;
    UPDATE app.quotes x SET revoked_at = now() WHERE x.booking_id = o.id AND x.accepted_at IS NULL AND x.revoked_at IS NULL;
    tok := translate(encode(public.gen_random_bytes(24), 'base64'), '+/', '-_');
    INSERT INTO app.quotes (booking_id, token_hash, expires_at, created_by) VALUES (o.id, public.digest(tok, 'sha256'), q.expires_at, q.created_by);
    -- L'aller porte le premier numéro de bon.
    IF b.pickup_at < o.pickup_at THEN PERFORM app.accept_quote(p_token); END IF;
    PERFORM app.accept_quote(tok);
  END IF;
  RETURN QUERY SELECT a.booking_id, a.order_number, a.reservation_number, a.accepted_at FROM app.accept_quote(p_token) a;
END $$;

REVOKE ALL ON FUNCTION app.link_round_trip(uuid, uuid), app.my_other_leg(uuid), app.quote_other_leg(text), app.accept_round_trip_quote(text, bigint) FROM PUBLIC, app_user;
GRANT EXECUTE ON FUNCTION app.link_round_trip(uuid, uuid), app.my_other_leg(uuid) TO app_user;

COMMIT;
