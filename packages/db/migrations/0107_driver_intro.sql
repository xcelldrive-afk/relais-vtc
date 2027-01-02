-- Présentation écrite par le chauffeur pour sa page publique, publiée seulement après relecture par XCELL.
-- Le texte publié reste visible tant que le nouveau n'est pas validé. Jamais de coordonnées dans le texte.
BEGIN;

CREATE TABLE app.driver_intros (
  driver_id    uuid PRIMARY KEY REFERENCES app.drivers(id) ON DELETE CASCADE,
  -- Texte envoyé : à relire si `reason` est vide, à corriger sinon.
  draft        text CHECK (length(draft) BETWEEN 40 AND 500),
  reason       text CHECK (length(reason) BETWEEN 3 AND 300),
  published    text CHECK (length(published) BETWEEN 40 AND 500),
  submitted_at timestamptz,
  decided_at   timestamptz,
  CHECK (reason IS NULL OR draft IS NOT NULL)
);
CREATE INDEX ON app.driver_intros (submitted_at) WHERE draft IS NOT NULL AND reason IS NULL;
ALTER TABLE app.driver_intros ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON app.driver_intros FOR SELECT TO app_user USING (driver_id = app.current_user_id());
REVOKE ALL ON app.driver_intros FROM PUBLIC, app_user;
GRANT SELECT ON app.driver_intros TO app_user;

-- Texte vide : le chauffeur retire sa présentation, tout de suite et sans relecture.
CREATE FUNCTION app.submit_driver_intro(p_text text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  me uuid := app.current_user_id();
  t text := btrim(regexp_replace(COALESCE(p_text, ''), '\s+', ' ', 'g'));
  waiting boolean;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app.drivers WHERE id = me) THEN RAISE EXCEPTION 'Réservé aux chauffeurs' USING ERRCODE = '42501'; END IF;
  IF t = '' THEN DELETE FROM app.driver_intros WHERE driver_id = me; RETURN; END IF;
  IF length(t) NOT BETWEEN 40 AND 500 THEN RAISE EXCEPTION 'Entre 40 et 500 caractères' USING ERRCODE = '22023'; END IF;
  IF t ~ '@' OR t ~* '(https?:|www\.|\.(fr|com|net|org|eu)\y)' OR regexp_replace(t, '[\s.()/-]', '', 'g') ~ '[0-9]{8}' THEN
    RAISE EXCEPTION 'Pas de coordonnées' USING ERRCODE = '22023', HINT = 'contact'; END IF;
  SELECT i.draft IS NOT NULL AND i.reason IS NULL INTO waiting FROM app.driver_intros i WHERE i.driver_id = me FOR UPDATE;
  IF EXISTS (SELECT 1 FROM app.driver_intros i WHERE i.driver_id = me AND i.published = t) THEN
    UPDATE app.driver_intros SET draft = NULL, reason = NULL WHERE driver_id = me; RETURN; END IF;
  INSERT INTO app.driver_intros (driver_id, draft, submitted_at) VALUES (me, t, now())
  ON CONFLICT (driver_id) DO UPDATE SET draft = EXCLUDED.draft, reason = NULL, submitted_at = now();
  -- Une seule alerte tant que la précédente version n'est pas relue.
  IF NOT COALESCE(waiting, false) THEN
    INSERT INTO app.notifications (recipient_id, kind, title, body, link)
    SELECT p.id, 'account_update', 'Présentation à relire', d.company_name, '/admin/presentations' FROM app.profiles p CROSS JOIN app.drivers d WHERE p.role = 'admin' AND d.id = me;
  END IF;
END $$;

CREATE FUNCTION app.admin_driver_intros() RETURNS TABLE (driver_id uuid, company text, slug text, draft text, published text, submitted_at timestamptz, waiting boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  RETURN QUERY SELECT i.driver_id, d.company_name, d.slug, CASE WHEN i.reason IS NULL THEN i.draft END, i.published, i.submitted_at, i.draft IS NOT NULL AND i.reason IS NULL
    FROM app.driver_intros i JOIN app.drivers d ON d.id = i.driver_id
    WHERE i.published IS NOT NULL OR (i.draft IS NOT NULL AND i.reason IS NULL)
    ORDER BY i.draft IS NOT NULL AND i.reason IS NULL DESC, i.submitted_at LIMIT 300;
END $$;

-- p_text : le texte lu à l'écran. S'il a changé entre-temps, rien n'est décidé. Sans motif : publié. Avec motif : renvoyé, ou retiré s'il était en ligne.
CREATE FUNCTION app.admin_decide_intro(p_driver uuid, p_text text, p_reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE i app.driver_intros; r text := NULLIF(btrim(p_reason), '');
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  IF length(r) NOT BETWEEN 3 AND 300 THEN RAISE EXCEPTION 'Motif à préciser' USING ERRCODE = '22023'; END IF;
  SELECT * INTO i FROM app.driver_intros WHERE driver_id = p_driver FOR UPDATE;
  IF i.draft = p_text AND i.reason IS NULL THEN
    IF r IS NULL THEN UPDATE app.driver_intros SET published = i.draft, draft = NULL, decided_at = now() WHERE driver_id = p_driver;
    ELSE UPDATE app.driver_intros SET reason = r, decided_at = now() WHERE driver_id = p_driver; END IF;
  ELSIF i.published = p_text AND i.draft IS NULL AND r IS NOT NULL THEN
    UPDATE app.driver_intros SET draft = i.published, published = NULL, reason = r, decided_at = now() WHERE driver_id = p_driver;
  ELSE RAISE EXCEPTION 'Ce texte a changé' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id) VALUES (app.current_user_id(), CASE WHEN r IS NULL THEN 'intro.published' ELSE 'intro.returned' END, 'driver_intros', p_driver);
  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  VALUES (p_driver, 'account_update', CASE WHEN r IS NULL THEN 'Ta présentation est en ligne' ELSE 'Ta présentation est à corriger' END, COALESCE(r, 'Les clients la lisent sur ta page.'), '/espace/profil/fiche');
END $$;

CREATE FUNCTION app.public_driver_intro(p_slug text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT i.published FROM app.driver_intros i JOIN app.drivers d ON d.id = i.driver_id WHERE d.slug = lower(p_slug) AND d.status = 'verified'
$$;

REVOKE ALL ON FUNCTION app.submit_driver_intro(text), app.admin_driver_intros(), app.admin_decide_intro(uuid, text, text), app.public_driver_intro(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.submit_driver_intro(text), app.admin_driver_intros(), app.admin_decide_intro(uuid, text, text) TO app_user;

COMMIT;
