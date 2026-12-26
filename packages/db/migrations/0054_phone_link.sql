-- Le rattachement exige un contact vérifié par la session Auth (e-mail ou téléphone).
BEGIN;
ALTER TABLE app.client_account_invites ADD COLUMN identity_kind text NOT NULL DEFAULT 'email' CHECK (identity_kind IN ('email','phone'));
ALTER TABLE app.client_account_links ADD COLUMN identity_kind text NOT NULL DEFAULT 'email' CHECK (identity_kind IN ('email','phone'));

CREATE FUNCTION app.client_phone_e164(p text)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = app, pg_temp AS $$
DECLARE n text:=regexp_replace(p,'[[:space:].()-]','','g');
BEGIN
  IF n LIKE '00%' THEN n:='+'||substr(n,3);
  ELSIF n~'^0[0-9]{9}$' THEN n:='+33'||substr(n,2); END IF;
  IF n~'^\+[0-9]{8,15}$' THEN RETURN n; END IF;
  RETURN NULL;
END $$;
CREATE FUNCTION app.invite_client_account_v2(p_client uuid,p_hash text,p_kind text)
RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE c app.clients; expiry timestamptz:=now()+interval '24 hours';
BEGIN
  SELECT * INTO c FROM app.clients WHERE id=p_client AND owner_driver_id=app.current_user_id() FOR UPDATE;
  IF NOT FOUND OR NOT app.is_verified_driver(app.current_user_id()) THEN RAISE EXCEPTION 'Accès interdit' USING ERRCODE='42501'; END IF;
  IF p_kind IS NULL OR p_kind NOT IN ('email','phone') OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Code invalide' USING ERRCODE='22023'; END IF;
  IF (p_kind='email' AND nullif(trim(c.email),'') IS NULL) OR (p_kind='phone' AND app.client_phone_e164(c.phone) IS NULL)
    OR EXISTS(SELECT 1 FROM app.client_account_links WHERE client_id=c.id) THEN RAISE EXCEPTION 'Rattachement non disponible' USING ERRCODE='P0001'; END IF;
  INSERT INTO app.client_account_invites(client_id,token_hash,expires_at,identity_kind) VALUES(c.id,p_hash,expiry,p_kind)
  ON CONFLICT(client_id) DO UPDATE SET token_hash=excluded.token_hash,expires_at=excluded.expires_at,identity_kind=excluded.identity_kind;
  RETURN expiry;
END $$;
CREATE OR REPLACE FUNCTION app.invite_client_account(p_client uuid,p_hash text)
RETURNS timestamptz LANGUAGE sql SECURITY DEFINER SET search_path=app,pg_temp AS $$
  SELECT app.invite_client_account_v2(p_client,p_hash,'email')
$$;
CREATE OR REPLACE FUNCTION app.driver_client_link_state(p_client uuid)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE c app.clients;
BEGIN
  SELECT * INTO c FROM app.clients WHERE id=p_client AND owner_driver_id=app.current_user_id();
  IF NOT FOUND THEN RAISE EXCEPTION 'Accès interdit' USING ERRCODE='42501'; END IF;
  IF EXISTS(SELECT 1 FROM app.client_account_links WHERE client_id=c.id) THEN RETURN 'linked'; END IF;
  IF EXISTS(SELECT 1 FROM app.client_account_invites WHERE client_id=c.id AND expires_at>now()) THEN RETURN 'invited'; END IF;
  IF nullif(trim(c.email),'') IS NULL AND app.client_phone_e164(c.phone) IS NULL THEN RETURN 'no_contact'; END IF;
  RETURN 'unlinked';
END $$;
-- NULL signifie que le facteur n'a pas été vérifié par le service Auth.
CREATE FUNCTION app.preview_client_invite_v2(p_hash text,p_email text,p_phone text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
  SELECT d.company_name FROM app.client_account_invites i JOIN app.clients c ON c.id=i.client_id JOIN app.drivers d ON d.id=c.owner_driver_id
  WHERE app.current_user_id() IS NOT NULL AND app.current_user_id()<>d.id AND i.token_hash=p_hash AND i.expires_at>now() AND d.status='verified'
    AND ((i.identity_kind='email' AND lower(trim(c.email))=lower(trim(p_email))) OR
         (i.identity_kind='phone' AND app.client_phone_e164(c.phone)=p_phone AND p_phone~'^\+[0-9]{8,15}$'))
$$;
CREATE FUNCTION app.claim_client_invite_v2(p_hash text,p_email text,p_phone text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE cid uuid; c app.clients; kind text; inserted uuid;
BEGIN
  IF app.current_user_id() IS NULL OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN RETURN 'invalid'; END IF;
  SELECT client_id INTO cid FROM app.client_account_invites WHERE token_hash=p_hash;
  IF NOT FOUND THEN RETURN 'invalid'; END IF;
  SELECT * INTO c FROM app.clients WHERE id=cid FOR UPDATE;
  IF NOT FOUND OR c.owner_driver_id=app.current_user_id() OR NOT app.is_verified_driver(c.owner_driver_id) THEN RETURN 'invalid'; END IF;
  SELECT identity_kind INTO kind FROM app.client_account_invites WHERE client_id=cid AND token_hash=p_hash AND expires_at>now() FOR UPDATE;
  IF NOT FOUND THEN RETURN 'invalid'; END IF;
  IF kind='email' AND (p_email IS NULL OR c.email IS NULL OR lower(trim(c.email))<>lower(trim(p_email))) THEN RETURN 'invalid'; END IF;
  IF kind='phone' AND (p_phone IS NULL OR p_phone !~ '^\+[0-9]{8,15}$' OR app.client_phone_e164(c.phone) IS DISTINCT FROM p_phone) THEN RETURN 'invalid'; END IF;
  IF EXISTS(SELECT 1 FROM app.client_account_links WHERE passenger_user_id=app.current_user_id()) THEN RETURN 'already_linked'; END IF;
  INSERT INTO app.client_account_links(client_id,passenger_user_id,identity_kind) VALUES(cid,app.current_user_id(),kind) ON CONFLICT DO NOTHING RETURNING client_id INTO inserted;
  IF inserted IS NULL THEN RETURN 'already_linked'; END IF;
  DELETE FROM app.client_account_invites WHERE client_id=cid;
  RETURN 'linked';
END $$;
CREATE OR REPLACE FUNCTION app.preview_client_invite(p_hash text,p_email text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
  SELECT app.preview_client_invite_v2(p_hash,p_email,NULL)
$$;
CREATE OR REPLACE FUNCTION app.claim_client_invite(p_hash text,p_email text)
RETURNS text LANGUAGE sql SECURITY DEFINER SET search_path=app,pg_temp AS $$
  SELECT app.claim_client_invite_v2(p_hash,p_email,NULL)
$$;
CREATE OR REPLACE FUNCTION app.client_link_email_changed()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
  IF lower(trim(NEW.email)) IS DISTINCT FROM lower(trim(OLD.email)) THEN
    DELETE FROM app.client_account_invites WHERE client_id=OLD.id AND identity_kind='email';
    DELETE FROM app.client_account_links WHERE client_id=OLD.id AND identity_kind='email';
  END IF;
  IF app.client_phone_e164(NEW.phone) IS DISTINCT FROM app.client_phone_e164(OLD.phone) THEN
    DELETE FROM app.client_account_invites WHERE client_id=OLD.id AND identity_kind='phone';
    DELETE FROM app.client_account_links WHERE client_id=OLD.id AND identity_kind='phone';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER client_link_email_changed ON app.clients;
CREATE TRIGGER client_link_email_changed AFTER UPDATE OF email,phone ON app.clients FOR EACH ROW EXECUTE FUNCTION app.client_link_email_changed();
REVOKE ALL ON FUNCTION app.client_phone_e164(text),app.invite_client_account_v2(uuid,text,text),app.preview_client_invite_v2(text,text,text),app.claim_client_invite_v2(text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.client_phone_e164(text),app.invite_client_account_v2(uuid,text,text),app.preview_client_invite_v2(text,text,text),app.claim_client_invite_v2(text,text,text) TO app_user;
COMMIT;
