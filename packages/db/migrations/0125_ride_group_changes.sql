-- Groupe : changer l'heure ou annuler tous les véhicules en une fois. Tout change, ou rien. Aucune donnée existante modifiée.
BEGIN;

-- Tous les véhicules du même trajet qui ne sont pas partis. Une proposition en cours est retirée : elle valait pour l'ancienne heure.
CREATE FUNCTION app.move_ride_group(p_booking uuid, p_at timestamptz) RETURNS TABLE (moved int, withdrawn int)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid := app.current_user_id(); g uuid; ret boolean; ids uuid[];
BEGIN
  SELECT m.group_id, m.is_return INTO g, ret FROM app.ride_group_members m JOIN app.bookings b ON b.id = m.booking_id WHERE m.booking_id = p_booking AND b.owner_driver_id = me;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = '42501'; END IF;
  -- Même ordre partout : le groupe, puis ses courses.
  PERFORM 1 FROM app.ride_groups x WHERE x.id = g FOR UPDATE;
  PERFORM 1 FROM app.bookings x WHERE x.id IN (SELECT m.booking_id FROM app.ride_group_members m WHERE m.group_id = g) ORDER BY x.id FOR UPDATE;
  IF p_at IS NULL OR p_at <= now() THEN RAISE EXCEPTION 'Nouvelle heure dans le passé' USING ERRCODE = '22023'; END IF;
  IF EXISTS (SELECT 1 FROM app.ride_group_members m JOIN app.bookings b ON b.id = m.booking_id WHERE m.group_id = g AND m.is_return <> ret AND b.status <> 'cancelled'
             AND CASE WHEN ret THEN b.pickup_at >= p_at ELSE b.pickup_at <= p_at END) THEN RAISE EXCEPTION 'Retour avant l''aller' USING ERRCODE = 'P0125'; END IF;
  SELECT array_agg(b.id) INTO ids FROM app.ride_group_members m JOIN app.bookings b ON b.id = m.booking_id
    WHERE m.group_id = g AND m.is_return = ret AND b.status IN ('draft', 'quoted', 'confirmed', 'accepted');
  IF ids IS NULL THEN RETURN QUERY SELECT 0, 0; RETURN; END IF;
  UPDATE app.shares s SET status = 'cancelled', responded_at = now() WHERE s.booking_id = ANY (ids) AND s.status = 'offered';
  GET DIAGNOSTICS withdrawn = ROW_COUNT;
  UPDATE app.bookings b SET pickup_at = p_at WHERE b.id = ANY (ids);
  moved := cardinality(ids);
  RETURN NEXT;
END $$;

-- Annule les véhicules du même trajet, ou tout le groupe. Un véhicule déjà parti n'est jamais annulé ici.
CREATE FUNCTION app.cancel_ride_group(p_booking uuid, p_all boolean) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid := app.current_user_id(); g uuid; ret boolean; one uuid; n int := 0;
BEGIN
  SELECT m.group_id, m.is_return INTO g, ret FROM app.ride_group_members m JOIN app.bookings b ON b.id = m.booking_id WHERE m.booking_id = p_booking AND b.owner_driver_id = me;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = '42501'; END IF;
  PERFORM 1 FROM app.ride_groups x WHERE x.id = g FOR UPDATE;
  PERFORM 1 FROM app.bookings x WHERE x.id IN (SELECT m.booking_id FROM app.ride_group_members m WHERE m.group_id = g) ORDER BY x.id FOR UPDATE;
  FOR one IN SELECT b.id FROM app.ride_group_members m JOIN app.bookings b ON b.id = m.booking_id
             WHERE m.group_id = g AND (coalesce(p_all, false) OR m.is_return = ret) AND b.status IN ('draft', 'quoted', 'confirmed', 'accepted') ORDER BY m.is_return, m.position LOOP
    UPDATE app.shares SET status = 'cancelled', responded_at = now() WHERE booking_id = one AND status = 'offered';
    PERFORM app.set_booking_status(one, 'cancelled');
    n := n + 1;
  END LOOP;
  RETURN n;
END $$;

REVOKE ALL ON FUNCTION app.move_ride_group(uuid, timestamptz), app.cancel_ride_group(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.move_ride_group(uuid, timestamptz), app.cancel_ride_group(uuid, boolean) TO app_user;

COMMIT;
