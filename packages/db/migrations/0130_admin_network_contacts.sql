-- Répertoire privé de prospection et d'intégration. Aucune identité Auth, course ou notification créée.
BEGIN;
CREATE TABLE app.admin_network_contacts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 kind text NOT NULL CHECK (kind IN ('driver','operator','referrer','assistance','business','other')),
 name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120 AND name=btrim(name)),
 contact_name text CHECK (char_length(contact_name) BETWEEN 1 AND 120),
 email text CHECK (char_length(email)<=254 AND email=lower(btrim(email)) AND email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
 phone text CHECK (phone ~ '^[+][1-9][0-9]{6,14}$'),
 city text NOT NULL CHECK (char_length(city) BETWEEN 2 AND 100 AND city=btrim(city)),
 notes text CHECK (char_length(notes)<=1000),
 state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft','archived')),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 created_by uuid NOT NULL REFERENCES app.profiles(id),
 UNIQUE (id,kind)
);
CREATE UNIQUE INDEX admin_network_identity ON app.admin_network_contacts(kind,lower(name),lower(city));
CREATE INDEX admin_network_list ON app.admin_network_contacts(state,kind,created_at DESC,id);
ALTER TABLE app.admin_network_contacts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.admin_network_contacts FROM PUBLIC,app_user;
GRANT SELECT ON app.admin_network_contacts TO app_user;
CREATE POLICY admin_network_read ON app.admin_network_contacts FOR SELECT TO app_user USING (app.is_admin());

CREATE FUNCTION app.admin_add_network_contact(p_kind text,p_name text,p_contact text,p_email text,p_phone text,p_city text,p_notes text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE new_id uuid;
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs' USING ERRCODE='42501'; END IF;
 INSERT INTO app.admin_network_contacts(kind,name,contact_name,email,phone,city,notes,created_by)
 VALUES(p_kind,regexp_replace(btrim(p_name),'[[:space:]]+',' ','g'),
 NULLIF(btrim(p_contact),''),NULLIF(lower(btrim(p_email)),''),NULLIF(btrim(p_phone),''),
 regexp_replace(btrim(p_city),'[[:space:]]+',' ','g'),NULLIF(btrim(p_notes),''),app.current_user_id())
 RETURNING id INTO new_id;
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id) VALUES(app.current_user_id(),'network.created','admin_network_contacts',new_id);
 RETURN new_id;
END $$;
CREATE FUNCTION app.admin_archive_network_contact(p_id uuid,p_archive boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE desired text;
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs' USING ERRCODE='42501'; END IF;
 IF p_archive IS NULL THEN RAISE EXCEPTION 'Statut invalide' USING ERRCODE='22023'; END IF;
 desired:=CASE WHEN p_archive THEN 'archived' ELSE 'draft' END;
 UPDATE app.admin_network_contacts SET state=desired,updated_at=now() WHERE id=p_id AND state<>desired;
 IF FOUND THEN
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id) VALUES(app.current_user_id(),CASE WHEN p_archive THEN 'network.archived' ELSE 'network.restored' END,'admin_network_contacts',p_id);
 ELSIF NOT EXISTS(SELECT 1 FROM app.admin_network_contacts WHERE id=p_id) THEN RAISE EXCEPTION 'Fiche introuvable' USING ERRCODE='P0002';
 END IF;
END $$;
REVOKE ALL ON FUNCTION app.admin_add_network_contact(text,text,text,text,text,text,text),app.admin_archive_network_contact(uuid,boolean) FROM PUBLIC,app_user;
GRANT EXECUTE ON FUNCTION app.admin_add_network_contact(text,text,text,text,text,text,text),app.admin_archive_network_contact(uuid,boolean) TO app_user;
COMMIT;
