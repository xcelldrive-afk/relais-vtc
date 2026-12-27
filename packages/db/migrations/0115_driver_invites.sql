-- Liens d'invitation pour les chauffeurs pendant l'essai privé : créés, limités et coupés par l'administrateur.
-- Un lien permet seulement de créer un compte. La fiche du chauffeur reste à vérifier avant toute course.
BEGIN;

CREATE TABLE app.driver_invites (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token      text NOT NULL UNIQUE DEFAULT translate(encode(public.gen_random_bytes(18), 'base64'), '+/', '-_') CHECK (token ~ '^[A-Za-z0-9_-]{24}$'),
  label      text CHECK (char_length(label) BETWEEN 2 AND 60),
  max_uses   int NOT NULL CHECK (max_uses BETWEEN 1 AND 100),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at > created_at)
);
-- Une adresse e-mail prend une seule place.
CREATE TABLE app.driver_invite_claims (
  email      text PRIMARY KEY CHECK (email = lower(btrim(email)) AND email ~ '^[^[:space:]@]+@[^[:space:]@]+$' AND char_length(email) <= 254),
  invite_id  uuid NOT NULL REFERENCES app.driver_invites(id) ON DELETE CASCADE,
  claimed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON app.driver_invite_claims (invite_id);
ALTER TABLE app.driver_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.driver_invite_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.driver_invites, app.driver_invite_claims FROM PUBLIC, app_user;

CREATE FUNCTION app.admin_create_driver_invite(p_label text, p_max_uses int, p_days int) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE i app.driver_invites;
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  IF p_max_uses IS NULL OR p_max_uses NOT BETWEEN 1 AND 100 OR p_days IS NULL OR p_days NOT BETWEEN 1 AND 90 THEN
    RAISE EXCEPTION 'Places ou durée à revoir' USING ERRCODE = '22023'; END IF;
  INSERT INTO app.driver_invites (label, max_uses, expires_at, created_by)
  VALUES (NULLIF(btrim(p_label), ''), p_max_uses, now() + make_interval(days => p_days), app.current_user_id()) RETURNING * INTO i;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id) VALUES (app.current_user_id(), 'driver_invite.created', 'driver_invites', i.id);
  RETURN i.token;
END $$;

CREATE FUNCTION app.admin_driver_invites() RETURNS TABLE (id uuid, token text, label text, max_uses int, used int, expires_at timestamptz, revoked boolean, open boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  RETURN QUERY SELECT i.id, i.token, i.label, i.max_uses, n.used, i.expires_at, i.revoked_at IS NOT NULL, i.revoked_at IS NULL AND i.expires_at > now() AND n.used < i.max_uses
    FROM app.driver_invites i CROSS JOIN LATERAL (SELECT count(*)::int AS used FROM app.driver_invite_claims c WHERE c.invite_id = i.id) n
    ORDER BY i.created_at DESC LIMIT 50;
END $$;

-- Couper un lien n'enlève rien aux comptes déjà créés : un chauffeur se suspend depuis « Chauffeurs ».
CREATE FUNCTION app.admin_revoke_driver_invite(p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  UPDATE app.driver_invites SET revoked_at = now() WHERE id = p_id AND revoked_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Lien introuvable ou déjà coupé' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id) VALUES (app.current_user_id(), 'driver_invite.revoked', 'driver_invites', p_id);
END $$;

-- Serveur seulement, avant toute connexion.
CREATE FUNCTION app.driver_invite_open(p_token text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM app.driver_invites i WHERE i.token = p_token AND i.revoked_at IS NULL AND i.expires_at > now()
    AND (SELECT count(*) FROM app.driver_invite_claims c WHERE c.invite_id = i.id) < i.max_uses)
$$;

-- Prend une place pour cette adresse. Le verrou sur le lien empêche de dépasser le nombre de places.
CREATE FUNCTION app.claim_driver_invite(p_token text, p_email text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  i app.driver_invites;
  mail text := lower(btrim(p_email));
BEGIN
  IF EXISTS (SELECT 1 FROM app.driver_invite_claims WHERE email = mail) THEN RETURN true; END IF;
  SELECT * INTO i FROM app.driver_invites WHERE token = p_token AND revoked_at IS NULL AND expires_at > now() FOR UPDATE;
  IF NOT FOUND OR (SELECT count(*) FROM app.driver_invite_claims WHERE invite_id = i.id) >= i.max_uses THEN RETURN false; END IF;
  INSERT INTO app.driver_invite_claims (email, invite_id) VALUES (mail, i.id) ON CONFLICT (email) DO NOTHING;
  RETURN true;
END $$;

CREATE FUNCTION app.is_invited(p_email text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM app.driver_invite_claims WHERE email = lower(btrim(p_email)))
$$;

REVOKE ALL ON FUNCTION app.admin_create_driver_invite(text, int, int), app.admin_driver_invites(), app.admin_revoke_driver_invite(uuid),
  app.driver_invite_open(text), app.claim_driver_invite(text, text), app.is_invited(text) FROM PUBLIC, app_user;
GRANT EXECUTE ON FUNCTION app.admin_create_driver_invite(text, int, int), app.admin_driver_invites(), app.admin_revoke_driver_invite(uuid) TO app_user;

COMMIT;
