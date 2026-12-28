-- D'où viennent les visites et les demandes : des compteurs par jour, rien sur la personne.
-- Ni adresse IP, ni identifiant, ni cookie, ni adresse complète, ni nom : seulement une famille de source et une page publique du site.
BEGIN;

CREATE FUNCTION app.visit_source_ok(s text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT s IN ('google', 'bing', 'autre_moteur', 'chatgpt', 'perplexity', 'claude', 'copilot', 'gemini', 'reseaux', 'autre_site', 'direct', 'inconnu') $$;
CREATE FUNCTION app.visit_page_ok(p text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT char_length(p) <= 100 AND p ~ '^/[a-z0-9/-]*$' $$;

CREATE TABLE app.visit_days (
  day      date NOT NULL,
  source   text NOT NULL CHECK (app.visit_source_ok(source)),
  page     text NOT NULL CHECK (app.visit_page_ok(page)),
  arrivals int  NOT NULL DEFAULT 0 CHECK (arrivals >= 0),
  PRIMARY KEY (day, source, page)
);
-- La demande garde la source de l'arrivée, pas celle du passager. Elle disparaît avec la course.
CREATE TABLE app.booking_visits (
  booking_id uuid PRIMARY KEY REFERENCES app.bookings(id) ON DELETE CASCADE,
  source     text NOT NULL CHECK (app.visit_source_ok(source)),
  page       text NOT NULL CHECK (app.visit_page_ok(page)),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON app.booking_visits (created_at);
ALTER TABLE app.visit_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.booking_visits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.visit_days, app.booking_visits FROM PUBLIC, app_user;

-- Serveur seulement. Au plus 400 lignes par jour : un robot ne remplit pas la base.
CREATE FUNCTION app.count_visit(p_source text, p_page text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE d date := (now() AT TIME ZONE 'Europe/Paris')::date;
BEGIN
  IF p_source IS NULL OR p_page IS NULL OR NOT app.visit_source_ok(p_source) OR NOT app.visit_page_ok(p_page) THEN RAISE EXCEPTION 'Visite illisible' USING ERRCODE = '22023'; END IF;
  UPDATE app.visit_days SET arrivals = arrivals + 1 WHERE day = d AND source = p_source AND page = p_page;
  IF NOT FOUND AND (SELECT count(*) FROM app.visit_days WHERE day = d) < 400 THEN
    INSERT INTO app.visit_days (day, source, page, arrivals) VALUES (d, p_source, p_page, 1)
    ON CONFLICT (day, source, page) DO UPDATE SET arrivals = app.visit_days.arrivals + 1;
  END IF;
END $$;

-- Serveur seulement : la première note d'une demande reste.
CREATE FUNCTION app.note_booking_visit(p_reference text, p_source text, p_page text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$
  INSERT INTO app.booking_visits (booking_id, source, page) SELECT b.id, p_source, p_page FROM app.bookings b WHERE b.reference = p_reference
  ON CONFLICT (booking_id) DO NOTHING;
$$;

-- Totaux seulement. « Confirmée » : acceptée par un chauffeur et non annulée depuis.
CREATE FUNCTION app.admin_acquisition(p_days int) RETURNS TABLE (source text, page text, arrivals bigint, requests bigint, confirmed bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE since date;
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  IF p_days IS NULL OR p_days NOT BETWEEN 1 AND 366 THEN RAISE EXCEPTION 'Période à revoir' USING ERRCODE = '22023'; END IF;
  since := (now() AT TIME ZONE 'Europe/Paris')::date - (p_days - 1);
  RETURN QUERY SELECT x.s, x.p, sum(x.a)::bigint, sum(x.r)::bigint, sum(x.c)::bigint FROM (
    SELECT v.source AS s, v.page AS p, v.arrivals AS a, 0 AS r, 0 AS c FROM app.visit_days v WHERE v.day >= since
    UNION ALL
    SELECT bv.source, bv.page, 0, 1, CASE WHEN b.status IN ('confirmed', 'accepted', 'en_route', 'arrived', 'on_board', 'completed') THEN 1 ELSE 0 END
      FROM app.booking_visits bv JOIN app.bookings b ON b.id = bv.booking_id WHERE (bv.created_at AT TIME ZONE 'Europe/Paris')::date >= since
  ) x GROUP BY x.s, x.p ORDER BY 3 DESC, 1, 2;
END $$;

REVOKE ALL ON FUNCTION app.count_visit(text, text), app.note_booking_visit(text, text, text), app.admin_acquisition(int), app.visit_source_ok(text), app.visit_page_ok(text) FROM PUBLIC, app_user;
GRANT EXECUTE ON FUNCTION app.admin_acquisition(int) TO app_user;

-- « /guides » et « /trajets » deviennent des pages du site : aucun chauffeur ne peut prendre ces adresses.
ALTER TABLE app.drivers DROP CONSTRAINT drivers_slug_not_reserved;
ALTER TABLE app.drivers ADD CONSTRAINT drivers_slug_not_reserved CHECK (slug NOT IN ('espace', 'admin', 'devis', 'api', 'connexion', 'inscription', 'bienvenue', 'simulateur', 'auth', 'compte', 'aide', 'contact', 'mentions-legales', 'confidentialite', 'cgu', 'cgv', 'chauffeurs', 'chauffeur', 'reserver', 'reservation', 'partenaires', 'entreprises', 'plateformes', 'assistance', 'tarifs', 'blog', 'suivi', 'partenaire', 'passager', 'document', 'documents', 'vtc-entreprise', 'guides', 'trajets')) NOT VALID;

COMMIT;
