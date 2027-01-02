-- Comptes entreprises : la société demande son accès en ligne, XCELL vérifie puis accepte ou refuse. Plus de référence à recopier.
BEGIN;

-- « /vtc-entreprise » devient une page du site : aucun chauffeur ne peut prendre cette adresse.
ALTER TABLE app.drivers DROP CONSTRAINT drivers_slug_not_reserved;
ALTER TABLE app.drivers ADD CONSTRAINT drivers_slug_not_reserved CHECK (slug NOT IN ('espace', 'admin', 'devis', 'api', 'connexion', 'inscription', 'bienvenue', 'simulateur', 'auth', 'compte', 'aide', 'contact', 'mentions-legales', 'confidentialite', 'cgu', 'cgv', 'chauffeurs', 'chauffeur', 'reserver', 'reservation', 'partenaires', 'entreprises', 'plateformes', 'assistance', 'tarifs', 'blog', 'suivi', 'partenaire', 'passager', 'document', 'documents', 'vtc-entreprise')) NOT VALID;

ALTER TABLE app.business_orgs ADD COLUMN siret text CHECK (siret ~ '^[0-9]{14}$');

-- Une demande par compte. Aucune lecture directe : tout passe par les fonctions ci-dessous.
CREATE TABLE app.business_access_requests (
  user_id uuid PRIMARY KEY REFERENCES app.business_accounts(user_id) ON DELETE CASCADE,
  company text NOT NULL CHECK (char_length(btrim(company)) BETWEEN 2 AND 100),
  siret text NOT NULL CHECK (siret ~ '^[0-9]{14}$'),
  contact_name text NOT NULL CHECK (char_length(btrim(contact_name)) BETWEEN 2 AND 120),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 254),
  phone text NOT NULL CHECK (phone ~ '^\+[0-9]{6,15}$'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined')),
  note text CHECK (note IS NULL OR char_length(note) BETWEEN 3 AND 300),
  version uuid NOT NULL DEFAULT gen_random_uuid(),
  requested_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  decided_by uuid
);
ALTER TABLE app.business_access_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.business_access_requests FROM PUBLIC, app_user;

-- p_email vient de la session vérifiée par le serveur, jamais du formulaire. Corriger une demande en attente ne sonne pas une deuxième fois.
CREATE FUNCTION app.business_request_access(p_company text, p_siret text, p_contact text, p_email text, p_phone text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  who uuid := app.current_user_id();
  old text;
BEGIN
  PERFORM app.business_register_account();
  IF char_length(COALESCE(btrim(p_company), '')) NOT BETWEEN 2 AND 100 OR COALESCE(p_siret, '') !~ '^[0-9]{14}$' OR char_length(COALESCE(btrim(p_contact), '')) NOT BETWEEN 2 AND 120
     OR COALESCE(p_phone, '') !~ '^\+[0-9]{6,15}$' OR COALESCE(p_email, '') NOT LIKE '%_@_%' THEN RAISE EXCEPTION 'Demande incomplète' USING ERRCODE = '22023'; END IF;
  SELECT r.status INTO old FROM app.business_access_requests r WHERE r.user_id = who FOR UPDATE;
  INSERT INTO app.business_access_requests (user_id, company, siret, contact_name, email, phone)
  VALUES (who, btrim(p_company), p_siret, btrim(p_contact), lower(btrim(p_email)), p_phone)
  ON CONFLICT (user_id) DO UPDATE SET company = EXCLUDED.company, siret = EXCLUDED.siret, contact_name = EXCLUDED.contact_name, email = EXCLUDED.email, phone = EXCLUDED.phone,
    status = 'pending', note = NULL, version = gen_random_uuid(), requested_at = now(), decided_at = NULL, decided_by = NULL;
  IF old IS DISTINCT FROM 'pending' THEN
    INSERT INTO app.notifications (recipient_id, kind, title, body, link)
    SELECT a.id, 'account_update', 'Entreprise : demande de compte', btrim(p_company) || ' · à vérifier', '/admin/entreprises' FROM app.profiles a WHERE a.role = 'admin';
  END IF;
END $$;

CREATE FUNCTION app.my_business_request() RETURNS TABLE (company text, siret text, contact_name text, phone text, status text, note text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT r.company, r.siret, r.contact_name, r.phone, r.status, r.note FROM app.business_access_requests r WHERE r.user_id = app.current_user_id()
$$;

-- same_org : une société déjà créée porte ce SIRET ou ce nom. On propose alors d'y rattacher la personne.
CREATE FUNCTION app.admin_business_requests() RETURNS TABLE (user_id uuid, version uuid, company text, siret text, contact_name text, email text, phone text, requested_at timestamptz, same_org uuid, same_org_name text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
#variable_conflict use_column
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  RETURN QUERY SELECT r.user_id, r.version, r.company, r.siret, r.contact_name, r.email, r.phone, r.requested_at, o.id, o.name
  FROM app.business_access_requests r
  LEFT JOIN LATERAL (SELECT x.id, x.name FROM app.business_orgs x WHERE x.siret = r.siret OR lower(btrim(x.name)) = lower(btrim(r.company)) ORDER BY (x.siret = r.siret) DESC NULLS LAST LIMIT 1) o ON true
  WHERE r.status = 'pending' ORDER BY r.requested_at LIMIT 50;
END $$;

-- p_version : la décision porte sur ce que l'administrateur a lu, pas sur une demande corrigée entre-temps.
CREATE FUNCTION app.admin_decide_business_request(p_user uuid, p_version uuid, p_approve boolean, p_org uuid, p_role text, p_note text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  r app.business_access_requests;
  ref uuid;
  org uuid := p_org;
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  SELECT * INTO r FROM app.business_access_requests x WHERE x.user_id = p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Demande introuvable' USING ERRCODE = 'P0002'; END IF;
  IF r.status <> 'pending' OR r.version <> p_version THEN RAISE EXCEPTION 'Demande modifiée' USING ERRCODE = '40001'; END IF;
  IF p_approve THEN
    SELECT a.join_ref INTO ref FROM app.business_accounts a WHERE a.user_id = p_user;
    IF org IS NULL THEN
      org := app.admin_create_business_org(r.company, ref);
      UPDATE app.business_orgs o SET siret = r.siret WHERE o.id = org;
    ELSE
      IF p_role NOT IN ('manager', 'booker') OR p_role IS NULL THEN RAISE EXCEPTION 'Accès à choisir' USING ERRCODE = '22023'; END IF;
      PERFORM app.admin_set_business_member(org, ref, p_role);
    END IF;
  ELSIF char_length(COALESCE(btrim(p_note), '')) NOT BETWEEN 3 AND 300 THEN RAISE EXCEPTION 'Motif à écrire' USING ERRCODE = '22023';
  END IF;
  UPDATE app.business_access_requests x SET status = CASE WHEN p_approve THEN 'approved' ELSE 'declined' END, note = CASE WHEN p_approve THEN NULL ELSE btrim(p_note) END,
    decided_at = now(), decided_by = app.current_user_id() WHERE x.user_id = p_user;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (app.current_user_id(), 'business.access_decided', 'business_access_requests', p_user, jsonb_build_object('approved', p_approve, 'org_id', org));
  RETURN org;
END $$;

CREATE FUNCTION app.admin_business_access_pending() RETURNS integer
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  RETURN (SELECT count(*) FROM app.business_access_requests WHERE status = 'pending');
END $$;

REVOKE ALL ON FUNCTION app.business_request_access(text, text, text, text, text), app.my_business_request(), app.admin_business_requests(),
  app.admin_decide_business_request(uuid, uuid, boolean, uuid, text, text), app.admin_business_access_pending() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.business_request_access(text, text, text, text, text), app.my_business_request(), app.admin_business_requests(),
  app.admin_decide_business_request(uuid, uuid, boolean, uuid, text, text), app.admin_business_access_pending() TO app_user;

COMMIT;
