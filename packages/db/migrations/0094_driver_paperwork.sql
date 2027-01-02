-- Devis, factures et avoirs établis librement par le chauffeur, à l'en-tête de sa société.
-- Un brouillon se modifie ; un document émis est figé (numéro, client, lignes, coordonnées de la société). Une erreur se corrige par un avoir.
BEGIN;

ALTER TYPE app.document_kind ADD VALUE IF NOT EXISTS 'avoir';

-- Tant que l'avocat et le comptable n'ont pas validé, tout document porte « MODE TEST ». Réglage du propriétaire de la base seulement.
CREATE TABLE app.billing_settings (singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton), live boolean NOT NULL DEFAULT false);
INSERT INTO app.billing_settings DEFAULT VALUES;
ALTER TABLE app.billing_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.billing_settings FROM PUBLIC, app_user;

-- En-tête : ce qui s'ajoute aux informations de facturation déjà connues (nom, adresse, SIRET, TVA, registre VTC).
CREATE TABLE app.driver_letterheads (
  driver_id  uuid PRIMARY KEY REFERENCES app.drivers(id) ON DELETE CASCADE,
  legal_form text CHECK (legal_form IN ('EI', 'EURL', 'SARL', 'SASU', 'SAS')),
  owner_name text CHECK (length(owner_name) BETWEEN 2 AND 120),
  capital    text CHECK (length(capital) BETWEEN 1 AND 40),
  rcs        text CHECK (length(rcs) BETWEEN 3 AND 80),
  phone      text CHECK (length(phone) BETWEEN 6 AND 30),
  email      text CHECK (email LIKE '%_@_%._%' AND length(email) <= 120),
  website    text CHECK (length(website) BETWEEN 4 AND 120),
  iban       text CHECK (iban ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$'),
  footer     text CHECK (length(footer) BETWEEN 1 AND 300),
  logo       bytea CHECK (octet_length(logo) <= 200000),
  logo_type  text CHECK (logo_type IN ('image/png', 'image/jpeg')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((logo IS NULL) = (logo_type IS NULL))
);
ALTER TABLE app.driver_letterheads ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_letterhead ON app.driver_letterheads TO app_user USING (driver_id = app.current_user_id()) WITH CHECK (driver_id = app.current_user_id());
REVOKE ALL ON app.driver_letterheads FROM PUBLIC, app_user;
GRANT SELECT, INSERT, UPDATE ON app.driver_letterheads TO app_user;

-- Coordonnées de la société telles qu'imprimées ; copiées dans le document à l'émission.
CREATE FUNCTION app.seller_card(p_driver uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT jsonb_build_object('name', d.company_name, 'address', d.billing_address, 'siret', d.siret, 'vatRegime', d.vat_regime, 'vatNumber', d.vat_number,
    'vtcRegistry', d.vtc_registry, 'legalForm', l.legal_form, 'ownerName', l.owner_name, 'capital', l.capital, 'rcs', l.rcs, 'phone', l.phone, 'email', l.email,
    'website', l.website, 'iban', l.iban, 'footer', l.footer)
  FROM app.drivers d LEFT JOIN app.driver_letterheads l ON l.driver_id = d.id WHERE d.id = p_driver
$$;

CREATE TABLE app.free_documents (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id      uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  kind           text NOT NULL CHECK (kind IN ('devis', 'facture', 'avoir')),
  number         text,
  client_id      uuid REFERENCES app.clients(id) ON DELETE SET NULL,
  booking_id     uuid REFERENCES app.bookings(id) ON DELETE SET NULL,
  source_id      uuid REFERENCES app.free_documents(id),
  client_name    text NOT NULL CHECK (length(client_name) BETWEEN 2 AND 160),
  client_address text CHECK (length(client_address) BETWEEN 5 AND 300),
  client_pro     boolean NOT NULL DEFAULT false,
  client_siret   text CHECK (client_siret ~ '^([0-9]{9}|[0-9]{14})$'),
  client_vat     text CHECK (client_vat ~ '^[A-Z]{2}[A-Z0-9]{2,13}$'),
  order_ref      text CHECK (length(order_ref) BETWEEN 1 AND 60),
  service_on     date,
  lines          jsonb NOT NULL,
  valid_days     int NOT NULL DEFAULT 30 CHECK (valid_days BETWEEN 1 AND 180),
  due_days       int NOT NULL DEFAULT 0 CHECK (due_days BETWEEN 0 AND 60),
  note           text CHECK (length(note) BETWEEN 1 AND 1000),
  ht_cents       bigint NOT NULL,
  vat_cents      bigint NOT NULL,
  ttc_cents      bigint NOT NULL,
  seller         jsonb,
  test_mode      boolean NOT NULL DEFAULT true,
  share_token    text UNIQUE,
  issued_at      timestamptz,
  paid_on        date,
  accepted_at    timestamptz,
  accepted_name  text CHECK (length(accepted_name) BETWEEN 2 AND 120),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (driver_id, kind, number),
  CHECK ((number IS NULL) = (issued_at IS NULL) AND (number IS NULL) = (seller IS NULL) AND (number IS NULL) = (share_token IS NULL)),
  CHECK (ttc_cents = ht_cents + vat_cents)
);
CREATE INDEX ON app.free_documents (driver_id, created_at DESC);
-- Un devis donne une seule facture, une facture un seul avoir.
CREATE UNIQUE INDEX free_documents_source ON app.free_documents (source_id, kind) WHERE source_id IS NOT NULL;
ALTER TABLE app.free_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_documents ON app.free_documents FOR SELECT TO app_user USING (driver_id = app.current_user_id());
REVOKE ALL ON app.free_documents FROM PUBLIC, app_user;
GRANT SELECT ON app.free_documents TO app_user;

-- Un document émis ne change plus : seuls le règlement et l'accord du client s'ajoutent.
CREATE FUNCTION app.free_document_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = app, pg_temp AS $$
DECLARE
  open_fields text[] := ARRAY['paid_on', 'accepted_at', 'accepted_name', 'updated_at', 'client_id', 'booking_id'];
BEGIN
  IF OLD.number IS NULL THEN RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END; END IF;
  -- Suppression du compte entier : la ligne du chauffeur a déjà disparu.
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM app.drivers WHERE id = OLD.driver_id) THEN RETURN OLD; END IF;
  IF TG_OP = 'DELETE' OR (to_jsonb(NEW) - open_fields) IS DISTINCT FROM (to_jsonb(OLD) - open_fields) THEN
    RAISE EXCEPTION 'Document émis : il ne se modifie plus' USING ERRCODE = 'P0094';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER free_document_guard BEFORE UPDATE OR DELETE ON app.free_documents FOR EACH ROW EXECUTE FUNCTION app.free_document_guard();

-- Totaux : prix saisis TTC, regroupés par taux, HT arrondi une seule fois par taux.
CREATE FUNCTION app.free_document_totals(p_lines jsonb) RETURNS TABLE (ht bigint, vat bigint, ttc bigint)
LANGUAGE sql IMMUTABLE SET search_path = app, pg_temp AS $$
  WITH r AS (
    SELECT (l->>'vat')::int AS bp, sum(round((l->>'qty')::numeric * (l->>'unit')::numeric / 100))::bigint AS t FROM jsonb_array_elements(p_lines) l GROUP BY 1
  ), s AS (SELECT t, round(t * 10000.0 / (10000 + bp))::bigint AS h FROM r)
  SELECT COALESCE(sum(h), 0)::bigint, COALESCE(sum(t - h), 0)::bigint, COALESCE(sum(t), 0)::bigint FROM s
$$;

-- Lignes contrôlées : désignation, quantité en centièmes, prix unitaire TTC en centimes, taux. Une remise est une ligne négative.
CREATE FUNCTION app.free_document_lines(p_lines jsonb, p_regime text) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path = app, pg_temp AS $$
DECLARE
  l jsonb;
  res jsonb := '[]';
BEGIN
  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) NOT BETWEEN 1 AND 30 THEN
    RAISE EXCEPTION 'Lignes' USING ERRCODE = '22023';
  END IF;
  FOR l IN SELECT * FROM jsonb_array_elements(p_lines) LOOP
    IF length(btrim(COALESCE(l->>'label', ''))) NOT BETWEEN 2 AND 300 OR COALESCE(l->>'qty', '') !~ '^[0-9]{1,7}$' OR (l->>'qty')::int < 1
       OR COALESCE(l->>'unit', '') !~ '^-?[0-9]{1,8}$' OR COALESCE(l->>'vat', '') !~ '^(0|1000|2000)$' THEN
      RAISE EXCEPTION 'Lignes' USING ERRCODE = '22023';
    END IF;
    res := res || jsonb_build_object('label', btrim(l->>'label'), 'qty', (l->>'qty')::int, 'unit', (l->>'unit')::int,
      'vat', CASE WHEN p_regime = 'franchise' THEN 0 ELSE (l->>'vat')::int END);
  END LOOP;
  RETURN res;
END $$;

CREATE FUNCTION app.save_free_document(p_id uuid, p jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  me uuid := app.current_user_id();
  d app.free_documents;
  regime text;
  clean jsonb;
  t record;
  did uuid := COALESCE(p_id, gen_random_uuid());
  cid uuid := NULLIF(p->>'clientId', '')::uuid;
  bid uuid := NULLIF(p->>'bookingId', '')::uuid;
BEGIN
  SELECT vat_regime INTO regime FROM app.drivers WHERE id = me;
  IF NOT FOUND THEN RAISE EXCEPTION 'Réservé aux chauffeurs' USING ERRCODE = '42501'; END IF;
  IF p->>'kind' IS NULL OR p->>'kind' NOT IN ('devis', 'facture') THEN RAISE EXCEPTION 'Type' USING ERRCODE = '22023'; END IF;
  IF cid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM app.clients WHERE id = cid AND owner_driver_id = me) THEN RAISE EXCEPTION 'Client introuvable' USING ERRCODE = 'P0002'; END IF;
  IF bid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM app.bookings WHERE id = bid AND owner_driver_id = me) THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = 'P0002'; END IF;
  clean := app.free_document_lines(p->'lines', regime);
  SELECT * INTO t FROM app.free_document_totals(clean);
  IF p_id IS NOT NULL THEN
    SELECT * INTO d FROM app.free_documents WHERE id = p_id AND driver_id = me FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Document introuvable' USING ERRCODE = 'P0002'; END IF;
    IF d.number IS NOT NULL THEN RAISE EXCEPTION 'Document émis' USING ERRCODE = 'P0094'; END IF;
    UPDATE app.free_documents SET client_id = cid, booking_id = bid, client_name = btrim(p->>'clientName'), client_address = NULLIF(btrim(p->>'clientAddress'), ''),
      client_pro = COALESCE((p->>'clientPro')::boolean, false), client_siret = NULLIF(p->>'clientSiret', ''), client_vat = NULLIF(p->>'clientVat', ''),
      order_ref = NULLIF(btrim(p->>'orderRef'), ''), service_on = NULLIF(p->>'serviceOn', '')::date, lines = clean, valid_days = COALESCE((p->>'validDays')::int, 30),
      due_days = COALESCE((p->>'dueDays')::int, 0), note = NULLIF(btrim(p->>'note'), ''), ht_cents = t.ht, vat_cents = t.vat, ttc_cents = t.ttc, updated_at = now()
    WHERE id = p_id;
    RETURN p_id;
  END IF;
  IF (SELECT count(*) FROM app.free_documents WHERE driver_id = me AND number IS NULL) >= 100 THEN RAISE EXCEPTION 'Trop de brouillons' USING ERRCODE = 'P0001'; END IF;
  INSERT INTO app.free_documents (id, driver_id, kind, client_id, booking_id, client_name, client_address, client_pro, client_siret, client_vat, order_ref, service_on, lines,
    valid_days, due_days, note, ht_cents, vat_cents, ttc_cents)
  VALUES (did, me, p->>'kind', cid, bid, btrim(p->>'clientName'), NULLIF(btrim(p->>'clientAddress'), ''), COALESCE((p->>'clientPro')::boolean, false), NULLIF(p->>'clientSiret', ''),
    NULLIF(p->>'clientVat', ''), NULLIF(btrim(p->>'orderRef'), ''), NULLIF(p->>'serviceOn', '')::date, clean, COALESCE((p->>'validDays')::int, 30), COALESCE((p->>'dueDays')::int, 0),
    NULLIF(btrim(p->>'note'), ''), t.ht, t.vat, t.ttc);
  RETURN did;
END $$;

-- Émission : numéro de la même série que les factures de course, coordonnées figées. Émettre deux fois rend le même numéro.
CREATE FUNCTION app.issue_free_document(p_id uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  me uuid := app.current_user_id();
  d app.free_documents;
  s jsonb := app.seller_card(me);
  clean jsonb;
  t record;
  num text;
BEGIN
  SELECT * INTO d FROM app.free_documents WHERE id = p_id AND driver_id = me FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Document introuvable' USING ERRCODE = 'P0002'; END IF;
  IF d.number IS NOT NULL THEN RETURN d.number; END IF;
  IF s->>'address' IS NULL OR s->>'siret' IS NULL OR s->>'vatRegime' IS NULL OR (s->>'vatRegime' = 'assujetti' AND s->>'vatNumber' IS NULL)
     OR s->>'legalForm' IS NULL OR (s->>'legalForm' = 'EI' AND s->>'ownerName' IS NULL) OR (s->>'legalForm' <> 'EI' AND s->>'capital' IS NULL) THEN
    RAISE EXCEPTION 'Informations de la société incomplètes' USING ERRCODE = 'P0095';
  END IF;
  -- Le régime de TVA a pu changer depuis le brouillon.
  clean := app.free_document_lines(d.lines, s->>'vatRegime');
  SELECT * INTO t FROM app.free_document_totals(clean);
  IF t.ttc <= 0 THEN RAISE EXCEPTION 'Total nul' USING ERRCODE = 'P0096'; END IF;
  IF d.kind = 'facture' AND (d.client_address IS NULL OR d.service_on IS NULL) THEN RAISE EXCEPTION 'Adresse ou date manquante' USING ERRCODE = 'P0097'; END IF;
  num := app.next_document_number(me, d.kind::app.document_kind);
  UPDATE app.free_documents SET number = num, issued_at = now(), seller = s, lines = clean, ht_cents = t.ht, vat_cents = t.vat, ttc_cents = t.ttc,
    test_mode = NOT (SELECT live FROM app.billing_settings), share_token = translate(encode(public.gen_random_bytes(24), 'base64'), '+/', '-_'), updated_at = now() WHERE id = d.id;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data) VALUES (me, 'document.issued', 'free_documents', d.id, jsonb_build_object('kind', d.kind, 'number', num));
  RETURN num;
END $$;

CREATE FUNCTION app.delete_free_draft(p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  DELETE FROM app.free_documents WHERE id = p_id AND driver_id = app.current_user_id() AND number IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Brouillon introuvable' USING ERRCODE = 'P0002'; END IF;
END $$;

-- Devis émis -> brouillon de facture. Une seule fois : ensuite, la même facture est rendue.
CREATE FUNCTION app.quote_to_invoice(p_id uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  d app.free_documents;
  nid uuid;
BEGIN
  SELECT * INTO d FROM app.free_documents WHERE id = p_id AND driver_id = app.current_user_id() AND kind = 'devis' AND number IS NOT NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Devis introuvable' USING ERRCODE = 'P0002'; END IF;
  SELECT id INTO nid FROM app.free_documents WHERE source_id = d.id AND kind = 'facture';
  IF nid IS NOT NULL THEN RETURN nid; END IF;
  INSERT INTO app.free_documents (driver_id, kind, client_id, booking_id, source_id, client_name, client_address, client_pro, client_siret, client_vat, order_ref, service_on, lines,
    due_days, note, ht_cents, vat_cents, ttc_cents)
  VALUES (d.driver_id, 'facture', d.client_id, d.booking_id, d.id, d.client_name, d.client_address, d.client_pro, d.client_siret, d.client_vat, d.order_ref, d.service_on, d.lines,
    d.due_days, d.note, d.ht_cents, d.vat_cents, d.ttc_cents) RETURNING id INTO nid;
  RETURN nid;
END $$;

-- Avoir total : seule façon d'annuler une facture émise. Une facture payée peut aussi être remboursée ainsi.
CREATE FUNCTION app.credit_free_invoice(p_id uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  me uuid := app.current_user_id();
  d app.free_documents;
  nid uuid;
  num text;
BEGIN
  SELECT * INTO d FROM app.free_documents WHERE id = p_id AND driver_id = me AND kind = 'facture' AND number IS NOT NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Facture introuvable' USING ERRCODE = 'P0002'; END IF;
  SELECT id INTO nid FROM app.free_documents WHERE source_id = d.id AND kind = 'avoir';
  IF nid IS NOT NULL THEN RETURN nid; END IF;
  num := app.next_document_number(me, 'avoir');
  INSERT INTO app.free_documents (driver_id, kind, number, client_id, booking_id, source_id, client_name, client_address, client_pro, client_siret, client_vat, order_ref, service_on, lines,
    note, ht_cents, vat_cents, ttc_cents, seller, test_mode, share_token, issued_at)
  VALUES (me, 'avoir', num, d.client_id, d.booking_id, d.id, d.client_name, d.client_address, d.client_pro, d.client_siret, d.client_vat, d.order_ref, d.service_on,
    (SELECT jsonb_agg(l || jsonb_build_object('unit', -(l->>'unit')::int)) FROM jsonb_array_elements(d.lines) l), 'Annule la facture ' || d.number || ' du ' || to_char(d.issued_at AT TIME ZONE 'Europe/Paris', 'DD/MM/YYYY') || '.',
    -d.ht_cents, -d.vat_cents, -d.ttc_cents, app.seller_card(me), d.test_mode, translate(encode(public.gen_random_bytes(24), 'base64'), '+/', '-_'), now()) RETURNING id INTO nid;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data) VALUES (me, 'document.credited', 'free_documents', d.id, jsonb_build_object('number', num));
  RETURN nid;
END $$;

CREATE FUNCTION app.set_free_invoice_paid(p_id uuid, p_on date) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  UPDATE app.free_documents SET paid_on = p_on, updated_at = now()
  WHERE id = p_id AND driver_id = app.current_user_id() AND kind = 'facture' AND number IS NOT NULL AND (p_on IS NULL OR p_on <= (now() AT TIME ZONE 'Europe/Paris')::date);
  IF NOT FOUND THEN RAISE EXCEPTION 'Facture introuvable' USING ERRCODE = 'P0002'; END IF;
END $$;

-- Lien privé envoyé au client (serveur seulement) : lecture du document, et accord sur un devis encore valable.
CREATE FUNCTION app.public_free_document(p_token text) RETURNS SETOF app.free_documents
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT * FROM app.free_documents WHERE share_token = p_token AND number IS NOT NULL
$$;
CREATE FUNCTION app.accept_free_quote(p_token text, p_name text) RETURNS timestamptz
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  d app.free_documents;
BEGIN
  SELECT * INTO d FROM app.free_documents WHERE share_token = p_token AND kind = 'devis' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Devis introuvable' USING ERRCODE = 'P0002'; END IF;
  IF d.accepted_at IS NOT NULL THEN RETURN d.accepted_at; END IF;
  IF now() > d.issued_at + make_interval(days => d.valid_days) THEN RAISE EXCEPTION 'Devis expiré' USING ERRCODE = 'P0001'; END IF;
  IF length(btrim(COALESCE(p_name, ''))) NOT BETWEEN 2 AND 120 THEN RAISE EXCEPTION 'Nom' USING ERRCODE = '22023'; END IF;
  UPDATE app.free_documents SET accepted_at = now(), accepted_name = btrim(p_name) WHERE id = d.id;
  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  VALUES (d.driver_id, 'quote_accepted', 'Devis accepté', d.client_name || ' · ' || d.number || ' · ' || app.fmt_euros(d.ttc_cents), '/espace/documents/libre/' || d.id);
  RETURN now();
END $$;

-- En-tête de l'émetteur d'un document de course, pour qui peut lire ce document (facture reçue d'un collègue comprise).
CREATE FUNCTION app.document_letterhead(p_document_id uuid) RETURNS TABLE (seller jsonb, logo text, logo_type text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT app.seller_card(d.issuer_driver_id), encode(l.logo, 'base64'), l.logo_type
  FROM app.documents d LEFT JOIN app.driver_letterheads l ON l.driver_id = d.issuer_driver_id
  WHERE d.id = p_document_id AND d.issuer_driver_id IS NOT NULL AND EXISTS (SELECT 1 FROM app.document_pdf_data(d.id))
$$;

CREATE OR REPLACE FUNCTION app.next_document_number(p_issuer uuid, p_kind app.document_kind) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  y int := extract(year FROM now() AT TIME ZONE 'Europe/Paris');
  n int;
BEGIN
  INSERT INTO app.document_counters AS c (issuer_driver_id, kind, year, last_number)
  VALUES (p_issuer, p_kind, y, 1)
  ON CONFLICT (issuer_driver_id, kind, year) DO UPDATE SET last_number = c.last_number + 1
  RETURNING last_number INTO n;
  RETURN CASE p_kind::text WHEN 'bon_commande' THEN 'BC' WHEN 'bon_reservation' THEN 'BR' WHEN 'devis' THEN 'DV' WHEN 'avoir' THEN 'AV' ELSE 'FA' END
         || '-' || y || '-' || lpad(n::text, 5, '0');
END $$;

REVOKE ALL ON FUNCTION app.seller_card(uuid), app.free_document_guard(), app.free_document_totals(jsonb), app.free_document_lines(jsonb, text), app.public_free_document(text),
  app.accept_free_quote(text, text), app.next_document_number(uuid, app.document_kind) FROM PUBLIC, app_user;
REVOKE ALL ON FUNCTION app.save_free_document(uuid, jsonb), app.issue_free_document(uuid), app.delete_free_draft(uuid), app.quote_to_invoice(uuid), app.credit_free_invoice(uuid),
  app.set_free_invoice_paid(uuid, date), app.document_letterhead(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.save_free_document(uuid, jsonb), app.issue_free_document(uuid), app.delete_free_draft(uuid), app.quote_to_invoice(uuid), app.credit_free_invoice(uuid),
  app.set_free_invoice_paid(uuid, date), app.document_letterhead(uuid) TO app_user;
COMMIT;
