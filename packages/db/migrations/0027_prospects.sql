-- Relais VTC — migration 0027 : fichier de prospects et relances (module du Kit Business VTC Pro).
-- Le chauffeur suit les établissements qu'il démarche (hôtels, conciergeries, entreprises, agences…).
-- Après le premier contact, l'appli propose une relance à J+5 puis à J+14 (comptés depuis le premier contact),
-- et plus rien ensuite. Un « non » (statut refus) ou un partenariat arrête les relances. Contacts professionnels
-- seulement ; le chauffeur peut supprimer un prospect à tout moment (droit d'opposition).

BEGIN;

CREATE TYPE app.prospect_kind AS ENUM ('hotel', 'conciergerie', 'entreprise', 'agence', 'restaurant', 'autre');
CREATE TYPE app.prospect_status AS ENUM ('a_contacter', 'contacte', 'interesse', 'partenaire', 'refus');

CREATE TABLE app.prospects (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id        uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  name             text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  kind             app.prospect_kind NOT NULL DEFAULT 'hotel',
  contact_name     text CHECK (contact_name IS NULL OR char_length(contact_name) <= 120),
  phone            text CHECK (phone IS NULL OR char_length(phone) <= 30),
  email            text CHECK (email IS NULL OR char_length(email) <= 200),
  notes            text CHECK (notes IS NULL OR char_length(notes) <= 1000),
  status           app.prospect_status NOT NULL DEFAULT 'a_contacter',
  first_contact_at timestamptz,
  last_contact_at  timestamptz,
  followups_done   smallint NOT NULL DEFAULT 0 CHECK (followups_done BETWEEN 0 AND 2),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON app.prospects (driver_id, status);
CREATE TRIGGER prospects_touch BEFORE UPDATE ON app.prospects FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

ALTER TABLE app.prospects ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON app.prospects FOR ALL TO app_user
  USING (driver_id = app.current_user_id()) WITH CHECK (driver_id = app.current_user_id());
GRANT SELECT, INSERT, DELETE ON app.prospects TO app_user;
GRANT UPDATE (name, kind, contact_name, phone, email, notes, status) ON app.prospects TO app_user;

-- Prochaine relance : J+5 puis J+14 après le premier contact, tant que le prospect n'a pas dit non ni signé.
CREATE OR REPLACE FUNCTION app.prospect_next_followup(p app.prospects) RETURNS timestamptz
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN p.status NOT IN ('contacte', 'interesse') OR p.first_contact_at IS NULL THEN NULL
    WHEN p.followups_done = 0 THEN p.first_contact_at + interval '5 days'
    WHEN p.followups_done = 1 THEN p.first_contact_at + interval '14 days'
    ELSE NULL END
$$;

-- Mes prospects, avec la date de la prochaine relance (RLS : les miens seulement).
CREATE OR REPLACE FUNCTION app.prospect_list()
RETURNS TABLE (id uuid, name text, kind app.prospect_kind, contact_name text, phone text, email text, notes text,
               status app.prospect_status, first_contact_at timestamptz, last_contact_at timestamptz,
               followups_done smallint, next_followup_at timestamptz, created_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = app, pg_temp AS $$
  SELECT p.id, p.name, p.kind, p.contact_name, p.phone, p.email, p.notes, p.status, p.first_contact_at, p.last_contact_at,
         p.followups_done, app.prospect_next_followup(p), p.created_at
  FROM app.prospects p
  WHERE p.driver_id = app.current_user_id()
$$;

-- « J'ai contacté » : premier contact, puis relance 1, puis relance 2. Refusé après un non, un partenariat ou 2 relances.
CREATE OR REPLACE FUNCTION app.prospect_contacted(p_id uuid)
RETURNS TABLE (status app.prospect_status, followups_done smallint, next_followup_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  p app.prospects;
BEGIN
  SELECT * INTO p FROM app.prospects WHERE id = p_id AND driver_id = app.current_user_id() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Prospect introuvable' USING ERRCODE = 'P0002'; END IF;
  IF p.status IN ('refus', 'partenaire') THEN
    RAISE EXCEPTION 'Ce prospect n''est plus à relancer' USING ERRCODE = 'P0001';
  END IF;
  IF p.first_contact_at IS NULL THEN
    UPDATE app.prospects SET status = 'contacte', first_contact_at = now(), last_contact_at = now() WHERE id = p.id RETURNING * INTO p;
  ELSIF p.followups_done < 2 THEN
    UPDATE app.prospects x SET followups_done = x.followups_done + 1, last_contact_at = now() WHERE x.id = p.id RETURNING * INTO p;
  ELSE
    RAISE EXCEPTION 'Les deux relances sont faites' USING ERRCODE = 'P0001';
  END IF;
  RETURN QUERY SELECT p.status, p.followups_done, app.prospect_next_followup(p);
END $$;

REVOKE ALL ON FUNCTION app.prospect_contacted(uuid), app.prospect_list() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.prospect_contacted(uuid), app.prospect_list(), app.prospect_next_followup(app.prospects) TO app_user;

COMMIT;
