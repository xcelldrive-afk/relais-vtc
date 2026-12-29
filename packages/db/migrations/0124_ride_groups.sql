-- Groupe : une même demande répartie sur plusieurs véhicules (2 à 10), à l'aller et, si besoin, au retour.
-- Chaque véhicule reste une course entière : prix figé, partage, bons, suivi, facture. Aucune donnée existante modifiée.
BEGIN;

CREATE TABLE app.ride_groups (
  id              uuid PRIMARY KEY,
  owner_driver_id uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON app.ride_groups (owner_driver_id);
CREATE TABLE app.ride_group_members (
  booking_id uuid PRIMARY KEY REFERENCES app.bookings(id) ON DELETE CASCADE,
  group_id   uuid NOT NULL REFERENCES app.ride_groups(id) ON DELETE CASCADE,
  is_return  boolean NOT NULL,
  position   smallint NOT NULL CHECK (position BETWEEN 1 AND 10),
  UNIQUE (group_id, is_return, position)
);
ALTER TABLE app.ride_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.ride_group_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.ride_groups, app.ride_group_members FROM PUBLIC, app_user;
COMMENT ON TABLE app.ride_groups IS 'Groupe de courses du même client, faites en même temps par plusieurs véhicules (0124). Lecture et écriture par fonctions seulement.';

-- Le détenteur réunit ses courses. Le même envoi, répété, ne change rien.
CREATE FUNCTION app.link_ride_group(p_group uuid, p_out uuid[], p_back uuid[] DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid := app.current_user_id(); n int := cardinality(p_out); all_ids uuid[] := p_out || coalesce(p_back, '{}');
BEGIN
  IF me IS NULL OR (SELECT count(*) FROM app.bookings WHERE id = ANY (all_ids) AND owner_driver_id = me) <> cardinality(all_ids) THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = '42501'; END IF;
  IF p_group IS NULL OR n NOT BETWEEN 2 AND 10 OR (p_back IS NOT NULL AND cardinality(p_back) <> n)
     OR (SELECT count(DISTINCT client_id) <> 1 OR count(client_id) <> cardinality(all_ids) FROM app.bookings WHERE id = ANY (all_ids))
     OR (SELECT count(DISTINCT (pickup_at, pickup_address, dropoff_address)) FROM app.bookings WHERE id = ANY (p_out)) <> 1
     OR (p_back IS NOT NULL AND ((SELECT count(DISTINCT (pickup_at, pickup_address, dropoff_address)) FROM app.bookings WHERE id = ANY (p_back)) <> 1
       OR (SELECT min(pickup_at) FROM app.bookings WHERE id = ANY (p_back)) <= (SELECT max(pickup_at) FROM app.bookings WHERE id = ANY (p_out)))) THEN
    RAISE EXCEPTION 'Groupe à revoir' USING ERRCODE = '22023'; END IF;
  INSERT INTO app.ride_groups (id, owner_driver_id) VALUES (p_group, me) ON CONFLICT (id) DO NOTHING;
  IF NOT EXISTS (SELECT 1 FROM app.ride_groups WHERE id = p_group AND owner_driver_id = me) THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = '42501'; END IF;
  INSERT INTO app.ride_group_members (booking_id, group_id, is_return, position)
    SELECT u.id, p_group, false, u.k FROM unnest(p_out) WITH ORDINALITY u(id, k)
    UNION ALL SELECT u.id, p_group, true, u.k FROM unnest(p_back) WITH ORDINALITY u(id, k)
  ON CONFLICT (booking_id) DO NOTHING;
  IF (SELECT count(*) FROM app.ride_group_members WHERE group_id = p_group AND booking_id = ANY (all_ids)) <> cardinality(all_ids) THEN RAISE EXCEPTION 'Groupe à revoir' USING ERRCODE = '22023'; END IF;
END $$;

-- Tous les véhicules, pour le détenteur seulement. Le collègue lit la place du sien dans les notes de sa course.
CREATE FUNCTION app.my_ride_group(p_booking uuid)
RETURNS TABLE (id uuid, is_return boolean, "position" int, vehicles int, people int, pickup_at timestamptz, status text, passengers int, total_cents bigint, taker text, offered boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT b.id, m.is_return, m.position::int, (count(*) OVER leg)::int, (sum(b.passengers) OVER leg)::int, b.pickup_at, b.status::text, b.passengers::int, pv.total_cents,
    CASE WHEN b.assigned_driver_id <> b.owner_driver_id THEN d.company_name END,
    EXISTS (SELECT 1 FROM app.shares s WHERE s.booking_id = b.id AND s.status = 'offered')
  FROM app.ride_group_members h JOIN app.ride_groups g ON g.id = h.group_id AND g.owner_driver_id = app.current_user_id()
  JOIN app.ride_group_members m ON m.group_id = g.id JOIN app.bookings b ON b.id = m.booking_id AND b.owner_driver_id = g.owner_driver_id
  LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id LEFT JOIN app.drivers d ON d.id = b.assigned_driver_id
  WHERE h.booking_id = p_booking
  WINDOW leg AS (PARTITION BY m.is_return)
  ORDER BY m.is_return, m.position
$$;

-- Proposer d'un coup tous les autres véhicules au réseau. Le chauffeur garde celui de la course affichée (même place au retour).
-- Un seul message par collègue, avec le nombre de courses, au lieu d'un par véhicule.
CREATE FUNCTION app.share_ride_group(p_booking uuid, p_commission int) RETURNS uuid[]
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid := app.current_user_id(); g uuid; k int; one record; sid uuid; made uuid[] := '{}';
BEGIN
  SELECT m.group_id, m.position INTO g, k FROM app.ride_group_members m JOIN app.bookings b ON b.id = m.booking_id WHERE m.booking_id = p_booking AND b.owner_driver_id = me;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = '42501'; END IF;
  IF NOT app.is_verified_driver(me) THEN RAISE EXCEPTION 'Réservé aux chauffeurs vérifiés' USING ERRCODE = '42501'; END IF;
  IF p_commission IS NULL OR (p_commission <> 0 AND p_commission NOT BETWEEN 500 AND 2000) THEN RAISE EXCEPTION 'Commission hors plage' USING ERRCODE = '22023'; END IF;
  PERFORM 1 FROM app.ride_groups WHERE id = g FOR UPDATE;
  FOR one IN SELECT b.id, b.pickup_at FROM app.ride_group_members m JOIN app.bookings b ON b.id = m.booking_id
             WHERE m.group_id = g AND m.position <> k AND b.status = 'confirmed' AND b.pickup_at > now() + interval '1 hour'
               AND NOT EXISTS (SELECT 1 FROM app.shares s WHERE s.booking_id = b.id AND s.status IN ('offered', 'accepted'))
             ORDER BY m.is_return, m.position LOOP
    INSERT INTO app.shares (booking_id, from_driver_id, commission_bp, expires_at)
      VALUES (one.id, me, p_commission, least(now() + interval '24 hours', one.pickup_at - interval '1 hour')) RETURNING id INTO sid;
    made := made || sid;
  END LOOP;
  IF cardinality(made) > 1 THEN
    WITH per AS (SELECT recipient_id, min(id) AS keep, count(*) AS n FROM app.notifications WHERE share_id = ANY (made) AND kind = 'new_offer' GROUP BY recipient_id),
      gone AS (DELETE FROM app.notifications x USING per WHERE x.recipient_id = per.recipient_id AND x.share_id = ANY (made) AND x.kind = 'new_offer' AND x.id <> per.keep)
    UPDATE app.notifications x SET title = 'Groupe : ' || per.n || ' courses disponibles' FROM per WHERE x.id = per.keep AND per.n > 1;
  END IF;
  RETURN made;
END $$;

-- Un collègue ne prend qu'un véhicule par trajet du groupe : il ne peut pas en conduire deux à la fois.
CREATE FUNCTION app.ride_group_one_each() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE g uuid;
BEGIN
  IF NEW.assigned_driver_id IS NULL OR NEW.assigned_driver_id = NEW.owner_driver_id OR NEW.assigned_driver_id IS NOT DISTINCT FROM OLD.assigned_driver_id THEN RETURN NEW; END IF;
  SELECT group_id INTO g FROM app.ride_group_members WHERE booking_id = NEW.id;
  IF g IS NULL THEN RETURN NEW; END IF;
  -- Deux acceptations en même temps passent l'une après l'autre.
  PERFORM 1 FROM app.ride_groups WHERE id = g FOR UPDATE;
  IF EXISTS (SELECT 1 FROM app.ride_group_members a JOIN app.ride_group_members o ON o.group_id = a.group_id AND o.is_return = a.is_return AND o.booking_id <> a.booking_id
             JOIN app.bookings b ON b.id = o.booking_id WHERE a.booking_id = NEW.id AND b.assigned_driver_id = NEW.assigned_driver_id AND b.status <> 'cancelled') THEN
    RAISE EXCEPTION 'Véhicule du même groupe déjà pris' USING ERRCODE = 'P0001'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER ride_group_one_each BEFORE UPDATE OF assigned_driver_id ON app.bookings FOR EACH ROW EXECUTE FUNCTION app.ride_group_one_each();

-- Les véhicules couverts par un devis (serveur seulement) : encore à accepter, ou acceptés avec lui. Rien si un seul reste.
CREATE FUNCTION app.quote_ride_group(p_token text)
RETURNS TABLE (is_return boolean, "position" int, pickup_address text, dropoff_address text, pickup_at timestamptz, passengers int, luggage int, options jsonb, total_cents bigint, accepted boolean, reservation_number text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  WITH q AS (
    SELECT q.booking_id, q.accepted_at, m.group_id FROM app.quotes q JOIN app.ride_group_members m ON m.booking_id = q.booking_id JOIN app.bookings b ON b.id = q.booking_id
    WHERE q.token_hash = public.digest(p_token, 'sha256') AND (q.accepted_at IS NOT NULL OR b.status = 'quoted')
  ), legs AS (
    SELECT m.is_return, m.position::int AS k, b.pickup_address, b.dropoff_address, b.pickup_at, b.passengers::int AS p, b.luggage::int AS l,
      (SELECT coalesce(jsonb_object_agg(o.kind, o.quantity), '{}'::jsonb) FROM app.booking_options o WHERE o.booking_id = b.id) AS opts,
      pv.total_cents, q.accepted_at IS NOT NULL AS ok,
      CASE WHEN q.accepted_at IS NOT NULL THEN (SELECT d.number FROM app.documents d WHERE d.booking_id = b.id AND d.kind = 'bon_reservation' ORDER BY d.issued_at DESC LIMIT 1) END AS num,
      count(*) OVER () AS n
    FROM q JOIN app.ride_group_members m ON m.group_id = q.group_id JOIN app.bookings b ON b.id = m.booking_id JOIN app.price_versions pv ON pv.id = b.price_version_id
    WHERE CASE WHEN q.accepted_at IS NULL THEN b.status = 'quoted' AND b.pickup_at > now()
               ELSE EXISTS (SELECT 1 FROM app.quotes x WHERE x.booking_id = b.id AND x.accepted_at = q.accepted_at) END
  )
  SELECT r.is_return, r.k, r.pickup_address, r.dropoff_address, r.pickup_at, r.p, r.l, r.opts, r.total_cents, r.ok, r.num FROM legs r WHERE r.n > 1 ORDER BY r.is_return, r.k
$$;

-- Le client accepte tout le groupe d'un coup (serveur seulement). p_total : prix affiché ; s'il a changé, rien n'est accepté.
CREATE FUNCTION app.accept_group_quote(p_token text, p_total bigint)
RETURNS TABLE (booking_id uuid, order_number text, reservation_number text, accepted_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
#variable_conflict use_column
DECLARE q app.quotes; g uuid; ids uuid[]; one uuid; tok text; total bigint; client text;
BEGIN
  SELECT * INTO q FROM app.quotes x WHERE x.token_hash = public.digest(p_token, 'sha256');
  IF NOT FOUND THEN RAISE EXCEPTION 'Devis introuvable' USING ERRCODE = 'P0002'; END IF;
  SELECT m.group_id INTO g FROM app.ride_group_members m WHERE m.booking_id = q.booking_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Devis plus valable' USING ERRCODE = 'P0001'; END IF;
  -- Toujours dans le même ordre : deux acceptations en même temps s'attendent au lieu de se bloquer.
  PERFORM 1 FROM app.bookings x WHERE x.id IN (SELECT m.booking_id FROM app.ride_group_members m WHERE m.group_id = g) ORDER BY x.id FOR UPDATE;
  SELECT * INTO q FROM app.quotes x WHERE x.id = q.id;
  IF q.accepted_at IS NULL THEN
    SELECT array_agg(b.id ORDER BY m.is_return, m.position), sum(pv.total_cents) INTO ids, total
      FROM app.ride_group_members m JOIN app.bookings b ON b.id = m.booking_id JOIN app.price_versions pv ON pv.id = b.price_version_id
      WHERE m.group_id = g AND b.status = 'quoted' AND b.pickup_at > now();
    IF ids IS NULL OR NOT q.booking_id = ANY (ids) OR cardinality(ids) < 2 OR total IS DISTINCT FROM p_total THEN RAISE EXCEPTION 'Devis plus valable' USING ERRCODE = 'P0001'; END IF;
    UPDATE app.quotes x SET revoked_at = now() WHERE x.booking_id = ANY (ids) AND x.id <> q.id AND x.accepted_at IS NULL AND x.revoked_at IS NULL;
    FOREACH one IN ARRAY ids LOOP
      IF one = q.booking_id THEN PERFORM app.accept_quote(p_token); CONTINUE; END IF;
      tok := translate(encode(public.gen_random_bytes(24), 'base64'), '+/', '-_');
      INSERT INTO app.quotes (booking_id, token_hash, expires_at, created_by) VALUES (one, public.digest(tok, 'sha256'), q.expires_at, q.created_by);
      PERFORM app.accept_quote(tok);
    END LOOP;
    -- Un seul message au chauffeur, au lieu d'un par véhicule.
    SELECT c.full_name INTO client FROM app.bookings b JOIN app.clients c ON c.id = b.client_id WHERE b.id = q.booking_id;
    DELETE FROM app.notifications n WHERE n.kind = 'quote_accepted' AND n.created_at = now() AND n.link IN (SELECT '/espace/courses/' || i FROM unnest(ids) i WHERE i <> q.booking_id);
    UPDATE app.notifications n SET body = client || ' a accepté le devis du groupe · ' || cardinality(ids) || ' courses · ' || app.fmt_euros(total)
      WHERE n.kind = 'quote_accepted' AND n.created_at = now() AND n.link = '/espace/courses/' || q.booking_id;
  END IF;
  RETURN QUERY SELECT a.booking_id, a.order_number, a.reservation_number, a.accepted_at FROM app.accept_quote(p_token) a;
END $$;

-- Les autres véhicules, depuis la page de suivi (serveur seulement). Le jeton présenté vaut autorisation.
CREATE FUNCTION app.public_ride_group(p_token text) RETURNS TABLE (token text, is_return boolean, "position" int, pickup_at timestamptz, status text, here boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT o.tracking_token, m.is_return, m.position::int, o.pickup_at, o.status::text, o.id = b.id
  FROM app.bookings b JOIN app.ride_group_members h ON h.booking_id = b.id JOIN app.ride_group_members m ON m.group_id = h.group_id JOIN app.bookings o ON o.id = m.booking_id
  WHERE b.tracking_token = p_token ORDER BY m.is_return, m.position
$$;

REVOKE ALL ON FUNCTION app.link_ride_group(uuid, uuid[], uuid[]), app.my_ride_group(uuid), app.share_ride_group(uuid, int), app.ride_group_one_each(), app.quote_ride_group(text), app.accept_group_quote(text, bigint), app.public_ride_group(text) FROM PUBLIC, app_user;
GRANT EXECUTE ON FUNCTION app.link_ride_group(uuid, uuid[], uuid[]), app.my_ride_group(uuid), app.share_ride_group(uuid, int) TO app_user;

COMMIT;
