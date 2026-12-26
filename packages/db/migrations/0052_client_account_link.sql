-- Rattachement volontaire d'un compte passager vérifié à une fiche client.
BEGIN;
CREATE TABLE app.client_account_links (
  client_id uuid PRIMARY KEY REFERENCES app.clients(id) ON DELETE CASCADE,
  passenger_user_id uuid NOT NULL UNIQUE,
  linked_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE app.client_account_invites (
  client_id uuid PRIMARY KEY REFERENCES app.clients(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz NOT NULL
);
ALTER TABLE app.client_account_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.client_account_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.client_account_links, app.client_account_invites FROM PUBLIC, app_user;

CREATE FUNCTION app.invite_client_account(p_client uuid, p_hash text)
RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE c app.clients; expiry timestamptz := now() + interval '24 hours';
BEGIN
  SELECT * INTO c FROM app.clients WHERE id=p_client AND owner_driver_id=app.current_user_id() FOR UPDATE;
  IF NOT FOUND OR NOT app.is_verified_driver(app.current_user_id()) THEN RAISE EXCEPTION 'Accès interdit' USING ERRCODE='42501'; END IF;
  IF c.email IS NULL OR length(trim(c.email))=0 OR EXISTS(SELECT 1 FROM app.client_account_links WHERE client_id=c.id) THEN
    RAISE EXCEPTION 'Rattachement non disponible' USING ERRCODE='P0001';
  END IF;
  IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Code invalide' USING ERRCODE='22023'; END IF;
  INSERT INTO app.client_account_invites(client_id,token_hash,expires_at) VALUES(c.id,p_hash,expiry)
  ON CONFLICT(client_id) DO UPDATE SET token_hash=excluded.token_hash,expires_at=excluded.expires_at;
  RETURN expiry;
END $$;

CREATE FUNCTION app.driver_client_link_state(p_client uuid)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE c app.clients;
BEGIN
  SELECT * INTO c FROM app.clients WHERE id=p_client AND owner_driver_id=app.current_user_id();
  IF NOT FOUND THEN RAISE EXCEPTION 'Accès interdit' USING ERRCODE='42501'; END IF;
  IF EXISTS(SELECT 1 FROM app.client_account_links WHERE client_id=c.id) THEN RETURN 'linked'; END IF;
  IF EXISTS(SELECT 1 FROM app.client_account_invites WHERE client_id=c.id AND expires_at>now()) THEN RETURN 'invited'; END IF;
  IF c.email IS NULL OR length(trim(c.email))=0 THEN RETURN 'no_email'; END IF;
  RETURN 'unlinked';
END $$;

-- L'e-mail est fourni uniquement par le serveur après vérification de la session Neon Auth.
-- Un hash seul ne donne pas accès à la fiche, et ne suffit pas pour l'accepter.
CREATE FUNCTION app.preview_client_invite(p_hash text,p_email text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT d.company_name FROM app.client_account_invites i JOIN app.clients c ON c.id=i.client_id JOIN app.drivers d ON d.id=c.owner_driver_id
  WHERE app.current_user_id() IS NOT NULL AND app.current_user_id()<>d.id AND i.token_hash=p_hash AND i.expires_at>now()
    AND lower(trim(c.email))=lower(trim(p_email)) AND d.status='verified'
$$;

CREATE FUNCTION app.claim_client_invite(p_hash text,p_email text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE cid uuid; c app.clients; inserted uuid;
BEGIN
  IF app.current_user_id() IS NULL OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN RETURN 'invalid'; END IF;
  SELECT client_id INTO cid FROM app.client_account_invites WHERE token_hash=p_hash;
  IF NOT FOUND THEN RETURN 'invalid'; END IF;
  SELECT * INTO c FROM app.clients WHERE id=cid FOR UPDATE;
  IF NOT FOUND OR c.owner_driver_id=app.current_user_id() OR NOT app.is_verified_driver(c.owner_driver_id) OR
     c.email IS NULL OR p_email IS NULL OR lower(trim(c.email))<>lower(trim(p_email)) THEN RETURN 'invalid'; END IF;
  PERFORM 1 FROM app.client_account_invites WHERE client_id=cid AND token_hash=p_hash AND expires_at>now() FOR UPDATE;
  IF NOT FOUND THEN RETURN 'invalid'; END IF;
  IF EXISTS (SELECT 1 FROM app.client_account_links WHERE passenger_user_id=app.current_user_id()) THEN RETURN 'already_linked'; END IF;
  INSERT INTO app.client_account_links(client_id,passenger_user_id) VALUES(cid,app.current_user_id()) ON CONFLICT DO NOTHING RETURNING client_id INTO inserted;
  IF inserted IS NULL THEN RETURN 'already_linked'; END IF;
  DELETE FROM app.client_account_invites WHERE client_id=cid;
  RETURN 'linked';
END $$;

CREATE FUNCTION app.passenger_client_link()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT jsonb_build_object('company',d.company_name,'linked_at',l.linked_at)
  FROM app.client_account_links l JOIN app.clients c ON c.id=l.client_id JOIN app.drivers d ON d.id=c.owner_driver_id
  WHERE l.passenger_user_id=app.current_user_id()
$$;

CREATE FUNCTION app.unlink_passenger_client()
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$
  DELETE FROM app.client_account_links WHERE passenger_user_id=app.current_user_id()
$$;
CREATE FUNCTION app.revoke_client_link(p_client uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  PERFORM 1 FROM app.clients WHERE id=p_client AND owner_driver_id=app.current_user_id() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Accès interdit' USING ERRCODE='42501'; END IF;
  DELETE FROM app.client_account_invites WHERE client_id=p_client;
  DELETE FROM app.client_account_links WHERE client_id=p_client;
END $$;

-- Un changement d'adresse CRM ou l'effacement supprime l'invitation et le rattachement, pas les factures.
CREATE FUNCTION app.client_link_email_changed()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF lower(trim(NEW.email)) IS DISTINCT FROM lower(trim(OLD.email)) THEN
    DELETE FROM app.client_account_invites WHERE client_id=OLD.id;
    DELETE FROM app.client_account_links WHERE client_id=OLD.id;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER client_link_email_changed AFTER UPDATE OF email ON app.clients FOR EACH ROW EXECUTE FUNCTION app.client_link_email_changed();

REVOKE ALL ON FUNCTION app.invite_client_account(uuid,text),app.driver_client_link_state(uuid),app.preview_client_invite(text,text),
  app.claim_client_invite(text,text),app.passenger_client_link(),app.unlink_passenger_client(),app.revoke_client_link(uuid),app.client_link_email_changed() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.invite_client_account(uuid,text),app.driver_client_link_state(uuid),app.preview_client_invite(text,text),
  app.claim_client_invite(text,text),app.passenger_client_link(),app.unlink_passenger_client(),app.revoke_client_link(uuid) TO app_user;
COMMIT;
