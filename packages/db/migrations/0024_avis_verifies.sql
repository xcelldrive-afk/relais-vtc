-- Relais VTC — migration 0024 : avis vérifiés des clients.
-- Seul un client qui a fait la course peut donner un avis, depuis son lien de suivi, dans les 30 jours après la course,
-- une seule fois. L'avis va au chauffeur qui a roulé. Le chauffeur ne peut ni modifier ni supprimer un avis ;
-- seul XCELL peut masquer un avis illicite (motif journalisé). Publication sur la page du chauffeur seulement s'il
-- l'active (show_reviews) — et tous ses avis visibles sont publiés, positifs comme négatifs.

BEGIN;

ALTER TABLE app.drivers ADD COLUMN show_reviews boolean NOT NULL DEFAULT false;
GRANT UPDATE (show_reviews) ON app.drivers TO app_user;

CREATE TABLE app.reviews (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id      uuid NOT NULL UNIQUE REFERENCES app.bookings(id) ON DELETE CASCADE,
  driver_id       uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  owner_driver_id uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  rating          smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment         text CHECK (comment IS NULL OR length(comment) BETWEEN 1 AND 500),
  display_name    text CHECK (display_name IS NULL OR length(display_name) BETWEEN 1 AND 40),
  created_at      timestamptz NOT NULL DEFAULT now(),
  hidden_at       timestamptz,
  hidden_reason   text CHECK (hidden_reason IS NULL OR length(hidden_reason) <= 200)
);
CREATE INDEX ON app.reviews (driver_id, created_at DESC);

ALTER TABLE app.reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY read_mine_or_admin ON app.reviews FOR SELECT TO app_user
  USING (driver_id = app.current_user_id() OR owner_driver_id = app.current_user_id() OR app.is_admin());
GRANT SELECT ON app.reviews TO app_user;

-- Le lien de suivi dit si un avis est possible ou déjà donné.
DROP FUNCTION app.public_tracking(text);
CREATE FUNCTION app.public_tracking(p_token text)
RETURNS TABLE (reference text, status app.booking_status, pickup_at timestamptz, pickup_address text, dropoff_address text,
               total_cents bigint, owner_company text, driver_company text, driver_phone text, vehicle_label text, plate text,
               can_cancel boolean, can_review boolean, reviewed boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT b.reference, b.status, b.pickup_at, b.pickup_address, b.dropoff_address, pv.total_cents,
         o.company_name, dd.company_name, dp.phone,
         v.make || ' ' || v.model,
         CASE WHEN b.status IN ('accepted', 'en_route', 'arrived', 'on_board') THEN v.plate END,
         b.status IN ('draft', 'quoted', 'confirmed', 'accepted') AND b.pickup_at > now() + interval '2 hours',
         b.status = 'completed' AND b.pickup_at > now() - interval '30 days' AND rv.id IS NULL,
         rv.id IS NOT NULL
  FROM app.bookings b
  JOIN app.drivers o ON o.id = b.owner_driver_id
  JOIN app.drivers dd ON dd.id = COALESCE(b.assigned_driver_id, b.owner_driver_id)
  JOIN app.profiles dp ON dp.id = dd.id
  LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
  LEFT JOIN app.reviews rv ON rv.booking_id = b.id
  LEFT JOIN LATERAL (SELECT make, model, plate FROM app.vehicles WHERE driver_id = dd.id AND is_active ORDER BY created_at LIMIT 1) v ON true
  WHERE b.tracking_token = p_token
$$;

CREATE OR REPLACE FUNCTION app.public_submit_review(p_token text, p_rating int, p_comment text, p_name text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE b app.bookings; driver uuid;
BEGIN
  SELECT * INTO b FROM app.bookings WHERE tracking_token = p_token FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = 'P0002'; END IF;
  IF b.status <> 'completed' OR b.pickup_at <= now() - interval '30 days' THEN
    RAISE EXCEPTION 'Avis impossible pour cette course' USING ERRCODE = 'P0001';
  END IF;
  IF p_rating NOT BETWEEN 1 AND 5 THEN RAISE EXCEPTION 'Note de 1 à 5' USING ERRCODE = '22023'; END IF;
  driver := COALESCE(b.assigned_driver_id, b.owner_driver_id);
  INSERT INTO app.reviews (booking_id, driver_id, owner_driver_id, rating, comment, display_name)
  VALUES (b.id, driver, b.owner_driver_id, p_rating, NULLIF(btrim(p_comment), ''), NULLIF(btrim(p_name), ''));
  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  VALUES (driver, 'account_update', 'Nouvel avis : ' || p_rating || '/5', 'Course ' || b.reference, '/espace/avis');
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'Avis déjà donné' USING ERRCODE = '23505';
END $$;

-- Page publique du chauffeur : avis visibles, si le chauffeur a choisi de les montrer.
CREATE OR REPLACE FUNCTION app.public_driver_reviews(p_slug text)
RETURNS TABLE (rating smallint, comment text, display_name text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT r.rating, r.comment, r.display_name, r.created_at
  FROM app.reviews r JOIN app.drivers d ON d.id = r.driver_id
  WHERE d.slug = lower(p_slug) AND d.status = 'verified' AND d.show_reviews AND r.hidden_at IS NULL
  ORDER BY r.created_at DESC
  LIMIT 50
$$;

CREATE OR REPLACE FUNCTION app.admin_hide_review(p_id uuid, p_reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  IF p_reason IS NULL OR length(btrim(p_reason)) = 0 THEN RAISE EXCEPTION 'Motif obligatoire' USING ERRCODE = '22023'; END IF;
  UPDATE app.reviews SET hidden_at = now(), hidden_reason = btrim(p_reason) WHERE id = p_id AND hidden_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Avis introuvable' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id) VALUES (app.current_user_id(), 'review.hidden', 'reviews', p_id);
END $$;

REVOKE ALL ON FUNCTION app.public_tracking(text), app.public_submit_review(text, int, text, text),
  app.public_driver_reviews(text), app.admin_hide_review(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_hide_review(uuid, text) TO app_user;

COMMIT;
