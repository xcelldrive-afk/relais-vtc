-- Relais VTC — migration 0001 : socle du premier parcours
-- Un chauffeur crée une course, le prix est figé, il la partage à un collègue,
-- le collègue accepte, l'argent est réparti dans le registre, les statuts sont tracés.
--
-- Principes :
-- * Montants en centimes (bigint). Pourcentages en points de base (500 = 5 %).
-- * RLS activée sur toutes les tables. Les requêtes de l'appli passent par le rôle app_user ;
--   le serveur fixe app.user_id (identifiant Neon Auth vérifié) avec SET LOCAL avant chaque requête.
-- * Les changements sensibles (accepter un partage, changer un statut, écrire dans le registre)
--   passent par des fonctions qui vérifient les règles, jamais par un UPDATE direct.

BEGIN;

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS app;

DO $$ BEGIN
  CREATE ROLE app_user NOLOGIN;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
-- Le rôle propriétaire (serveur) peut faire SET LOCAL ROLE app_user.
GRANT app_user TO CURRENT_USER;

GRANT USAGE ON SCHEMA app TO app_user;

-- ─────────────────────────── Identité ───────────────────────────

CREATE OR REPLACE FUNCTION app.current_user_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.user_id', true), '')::uuid
$$;

-- ─────────────────────────── Types ───────────────────────────

CREATE TYPE app.profile_role   AS ENUM ('driver', 'partner', 'assistance', 'admin');
CREATE TYPE app.driver_status  AS ENUM ('pending', 'verified', 'suspended');
CREATE TYPE app.plan           AS ENUM ('essentiel', 'pro');
CREATE TYPE app.vehicle_cat    AS ENUM ('berline', 'van', 'premium', 'electrique');
CREATE TYPE app.option_kind    AS ENUM ('baby_seat', 'child_seat', 'booster', 'welcome_sign', 'waiting', 'luggage', 'pet');
CREATE TYPE app.booking_source AS ENUM ('own', 'share', 'partner', 'assistance', 'platform', 'public');
CREATE TYPE app.booking_status AS ENUM (
  'draft', 'quoted', 'confirmed', 'accepted', 'en_route', 'arrived', 'on_board', 'completed', 'cancelled', 'no_show'
);
CREATE TYPE app.share_status   AS ENUM ('offered', 'accepted', 'declined', 'expired', 'cancelled');
CREATE TYPE app.document_kind  AS ENUM ('bon_reservation', 'bon_commande', 'devis', 'facture');
CREATE TYPE app.account_kind   AS ENUM ('driver_earnings', 'sharer_commission', 'platform_revenue', 'stripe_fees', 'client_receivable');

-- ─────────────────────────── Comptes et chauffeurs ───────────────────────────

CREATE TABLE app.profiles (
  id           uuid PRIMARY KEY,                      -- = neon_auth.user.id
  role         app.profile_role NOT NULL DEFAULT 'driver',
  display_name text NOT NULL CHECK (length(display_name) BETWEEN 2 AND 80),
  email        text,
  phone        text,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app.drivers (
  id                       uuid PRIMARY KEY REFERENCES app.profiles(id) ON DELETE CASCADE,
  slug                     text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  company_name             text NOT NULL,
  siret                    text CHECK (siret ~ '^[0-9]{14}$'),
  city                     text,
  home_base                geography(Point, 4326),
  status                   app.driver_status NOT NULL DEFAULT 'pending',
  plan                     app.plan NOT NULL DEFAULT 'essentiel',
  accepts_public           boolean NOT NULL DEFAULT false,
  default_share_commission_bp integer NOT NULL DEFAULT 1000 CHECK (default_share_commission_bp BETWEEN 500 AND 2000),
  gbp_url                  text,
  created_at               timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app.vehicles (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id  uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  make       text NOT NULL,
  model      text NOT NULL,
  category   app.vehicle_cat NOT NULL DEFAULT 'berline',
  seats      smallint NOT NULL DEFAULT 4 CHECK (seats BETWEEN 1 AND 8),
  photo_keys text[] NOT NULL DEFAULT '{}',              -- clés Neon Object Storage
  is_active  boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON app.vehicles (driver_id);

CREATE TABLE app.driver_tariffs (
  driver_id       uuid PRIMARY KEY REFERENCES app.drivers(id) ON DELETE CASCADE,
  base_cents      integer NOT NULL CHECK (base_cents >= 0),
  per_km_cents    integer NOT NULL CHECK (per_km_cents >= 0),
  per_min_cents   integer NOT NULL DEFAULT 0 CHECK (per_min_cents >= 0),
  minimum_cents   integer NOT NULL DEFAULT 0 CHECK (minimum_cents >= 0),
  hourly_cents    integer CHECK (hourly_cents >= 0),  -- mise à disposition
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app.driver_options (
  driver_id   uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  kind        app.option_kind NOT NULL,
  price_cents integer NOT NULL DEFAULT 0 CHECK (price_cents >= 0),  -- 0 = offert
  available   boolean NOT NULL DEFAULT true,
  PRIMARY KEY (driver_id, kind)
);

-- Clients propres à chaque chauffeur : jamais visibles des collègues.
CREATE TABLE app.clients (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_driver_id uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  full_name       text NOT NULL,
  phone           text,
  email           text,
  company         text,
  notes           text,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON app.clients (owner_driver_id);

-- ─────────────────────────── Courses ───────────────────────────

CREATE SEQUENCE app.booking_number_seq;

CREATE TABLE app.bookings (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference          text NOT NULL UNIQUE
                     DEFAULT ('RV-' || to_char(now(), 'YYMM') || '-' || lpad(nextval('app.booking_number_seq')::text, 6, '0')),
  owner_driver_id    uuid NOT NULL REFERENCES app.drivers(id),   -- détient le client, facture le client
  assigned_driver_id uuid REFERENCES app.drivers(id),            -- roule (lui-même ou un collègue)
  client_id          uuid REFERENCES app.clients(id),
  source             app.booking_source NOT NULL DEFAULT 'own',
  status             app.booking_status NOT NULL DEFAULT 'draft',
  pickup_address     text NOT NULL,
  pickup_point       geography(Point, 4326),
  dropoff_address    text NOT NULL,
  dropoff_point      geography(Point, 4326),
  pickup_at          timestamptz NOT NULL,
  passengers         smallint NOT NULL DEFAULT 1 CHECK (passengers BETWEEN 1 AND 8),
  luggage            smallint NOT NULL DEFAULT 0 CHECK (luggage BETWEEN 0 AND 12),
  vehicle_category   app.vehicle_cat NOT NULL DEFAULT 'berline',
  driver_notes       text,                                        -- visibles du chauffeur qui roule
  price_version_id   uuid,                                        -- prix figé (FK ajoutée plus bas)
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CHECK (client_id IS NOT NULL OR source <> 'own' OR status = 'draft')
);
CREATE INDEX ON app.bookings (owner_driver_id, pickup_at);
CREATE INDEX ON app.bookings (assigned_driver_id, pickup_at);
CREATE INDEX ON app.bookings USING gist (pickup_point);

CREATE TABLE app.booking_options (
  booking_id       uuid NOT NULL REFERENCES app.bookings(id) ON DELETE CASCADE,
  kind             app.option_kind NOT NULL,
  quantity         smallint NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 4),
  PRIMARY KEY (booking_id, kind)
);

-- Prix figés : une ligne par devis, jamais modifiée ni supprimée.
CREATE TABLE app.price_versions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id  uuid NOT NULL REFERENCES app.bookings(id) ON DELETE CASCADE,
  total_cents bigint NOT NULL CHECK (total_cents > 0),
  distance_m  integer CHECK (distance_m >= 0),
  duration_s  integer CHECK (duration_s >= 0),
  breakdown   jsonb NOT NULL DEFAULT '{}'::jsonb,   -- base, km, minutes, options, majorations
  created_by  uuid NOT NULL DEFAULT app.current_user_id(),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON app.price_versions (booking_id);

ALTER TABLE app.bookings
  ADD CONSTRAINT bookings_price_version_fk FOREIGN KEY (price_version_id) REFERENCES app.price_versions(id);

-- Coordonnées du passager, séparées de la course : le collègue ne les lit qu'après acceptation,
-- via app.booking_passenger().
CREATE TABLE app.booking_passengers (
  booking_id uuid PRIMARY KEY REFERENCES app.bookings(id) ON DELETE CASCADE,
  full_name  text NOT NULL,
  phone      text
);

CREATE TABLE app.booking_status_events (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id  uuid NOT NULL REFERENCES app.bookings(id) ON DELETE CASCADE,
  from_status app.booking_status,
  to_status   app.booking_status NOT NULL,
  actor_id    uuid,
  at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON app.booking_status_events (booking_id, at);

-- ─────────────────────────── Partages ───────────────────────────

CREATE TABLE app.shares (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id      uuid NOT NULL REFERENCES app.bookings(id) ON DELETE CASCADE,
  from_driver_id  uuid NOT NULL REFERENCES app.drivers(id),
  to_driver_id    uuid REFERENCES app.drivers(id),   -- NULL = tout le réseau, premier qui accepte
  commission_bp   integer NOT NULL CHECK (commission_bp BETWEEN 500 AND 2000),
  status          app.share_status NOT NULL DEFAULT 'offered',
  offered_at      timestamptz NOT NULL DEFAULT now(),
  expires_at      timestamptz NOT NULL DEFAULT now() + interval '30 minutes',
  responded_at    timestamptz,
  accepted_by     uuid REFERENCES app.drivers(id),
  CHECK (to_driver_id IS NULL OR to_driver_id <> from_driver_id)
);
-- Une seule offre ouverte ou acceptée par course.
CREATE UNIQUE INDEX shares_one_live_per_booking ON app.shares (booking_id) WHERE status IN ('offered', 'accepted');
CREATE INDEX ON app.shares (to_driver_id) WHERE status = 'offered';

-- ─────────────────────────── Registre financier (double écriture) ───────────────────────────

CREATE TABLE app.ledger_accounts (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind       app.account_kind NOT NULL,
  owner_id   uuid REFERENCES app.drivers(id),   -- NULL pour les comptes de la plateforme
  UNIQUE NULLS NOT DISTINCT (kind, owner_id)
);

CREATE TABLE app.ledger_transactions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key text NOT NULL UNIQUE,
  booking_id      uuid REFERENCES app.bookings(id),
  label           text NOT NULL,
  test_mode       boolean NOT NULL DEFAULT true,   -- aucun paiement réel avant validation juridique
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app.ledger_entries (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  transaction_id uuid NOT NULL REFERENCES app.ledger_transactions(id),
  account_id     uuid NOT NULL REFERENCES app.ledger_accounts(id),
  amount_cents   bigint NOT NULL CHECK (amount_cents <> 0)   -- débit > 0, crédit < 0
);
CREATE INDEX ON app.ledger_entries (account_id);
CREATE INDEX ON app.ledger_entries (transaction_id);

-- ─────────────────────────── Documents et journal ───────────────────────────

CREATE TABLE app.documents (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id       uuid NOT NULL REFERENCES app.bookings(id),
  kind             app.document_kind NOT NULL,
  issuer_driver_id uuid REFERENCES app.drivers(id),   -- NULL = émis par XCELL
  recipient_label  text NOT NULL,
  number           text NOT NULL,
  storage_key      text,
  issued_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE NULLS NOT DISTINCT (issuer_driver_id, kind, number)
);

CREATE TABLE app.audit_logs (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id  uuid,
  action    text NOT NULL,
  entity    text NOT NULL,
  entity_id uuid,
  data      jsonb NOT NULL DEFAULT '{}'::jsonb,
  at        timestamptz NOT NULL DEFAULT now()
);

-- ─────────────────────────── Règles automatiques ───────────────────────────

CREATE OR REPLACE FUNCTION app.touch_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;
CREATE TRIGGER bookings_touch BEFORE UPDATE ON app.bookings FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();

-- Prix figés : interdiction de modifier ou supprimer une version de prix.
CREATE OR REPLACE FUNCTION app.forbid_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION '% est en lecture seule', TG_TABLE_NAME USING ERRCODE = 'P0001'; END $$;
CREATE TRIGGER price_versions_frozen BEFORE UPDATE OR DELETE ON app.price_versions
  FOR EACH ROW EXECUTE FUNCTION app.forbid_change();
CREATE TRIGGER ledger_entries_frozen BEFORE UPDATE OR DELETE ON app.ledger_entries
  FOR EACH ROW EXECUTE FUNCTION app.forbid_change();
CREATE TRIGGER audit_logs_frozen BEFORE UPDATE OR DELETE ON app.audit_logs
  FOR EACH ROW EXECUTE FUNCTION app.forbid_change();

-- Machine à états des courses.
CREATE OR REPLACE FUNCTION app.status_transition_allowed(f app.booking_status, t app.booking_status)
RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT (f, t) IN (
    ('draft','quoted'), ('draft','confirmed'), ('quoted','confirmed'), ('quoted','draft'),
    ('confirmed','accepted'), ('accepted','confirmed'),
    ('accepted','en_route'), ('en_route','arrived'), ('arrived','on_board'), ('on_board','completed'),
    ('arrived','no_show'),
    ('draft','cancelled'), ('quoted','cancelled'), ('confirmed','cancelled'),
    ('accepted','cancelled'), ('en_route','cancelled')
  )
$$;

CREATE OR REPLACE FUNCTION app.bookings_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF NOT app.status_transition_allowed(OLD.status, NEW.status) THEN
        RAISE EXCEPTION 'Passage de statut interdit : % -> %', OLD.status, NEW.status USING ERRCODE = 'P0001';
      END IF;
      INSERT INTO app.booking_status_events (booking_id, from_status, to_status, actor_id)
      VALUES (NEW.id, OLD.status, NEW.status, app.current_user_id());
    END IF;
    -- Le prix ne change plus une fois la course confirmée.
    IF NEW.price_version_id IS DISTINCT FROM OLD.price_version_id AND OLD.status NOT IN ('draft', 'quoted') THEN
      RAISE EXCEPTION 'Prix figé : la course est déjà confirmée' USING ERRCODE = 'P0001';
    END IF;
    IF NEW.owner_driver_id <> OLD.owner_driver_id OR NEW.source <> OLD.source THEN
      RAISE EXCEPTION 'Le détenteur et l''origine d''une course ne changent pas' USING ERRCODE = 'P0001';
    END IF;
  ELSE
    INSERT INTO app.booking_status_events (booking_id, from_status, to_status, actor_id)
    VALUES (NEW.id, NULL, NEW.status, app.current_user_id());
  END IF;
  IF NEW.price_version_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM app.price_versions p WHERE p.id = NEW.price_version_id AND p.booking_id = NEW.id
  ) THEN
    RAISE EXCEPTION 'Version de prix d''une autre course' USING ERRCODE = 'P0001';
  END IF;
  IF NEW.status NOT IN ('draft', 'quoted', 'cancelled') AND NEW.price_version_id IS NULL THEN
    RAISE EXCEPTION 'Une course confirmée doit avoir un prix figé' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
-- AFTER pour l'insertion (la ligne doit exister pour le journal des statuts), BEFORE pour la mise à jour.
CREATE TRIGGER bookings_guard_upd BEFORE UPDATE ON app.bookings FOR EACH ROW EXECUTE FUNCTION app.bookings_guard();
CREATE TRIGGER bookings_guard_ins AFTER INSERT ON app.bookings FOR EACH ROW EXECUTE FUNCTION app.bookings_guard();

-- Pas de repartage : une course reçue d'un collègue ne peut pas être partagée à nouveau,
-- et seul le détenteur de la course partage.
CREATE OR REPLACE FUNCTION app.shares_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE b app.bookings;
BEGIN
  SELECT * INTO b FROM app.bookings WHERE id = NEW.booking_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = 'P0002'; END IF;
  IF b.source = 'share' THEN
    RAISE EXCEPTION 'Une course déjà partagée ne peut pas être repartagée' USING ERRCODE = 'P0001';
  END IF;
  IF NEW.from_driver_id <> b.owner_driver_id THEN
    RAISE EXCEPTION 'Seul le détenteur de la course peut la partager' USING ERRCODE = 'P0001';
  END IF;
  IF b.status <> 'confirmed' OR b.assigned_driver_id IS NOT NULL AND b.assigned_driver_id <> b.owner_driver_id THEN
    RAISE EXCEPTION 'Seule une course confirmée et non attribuée à un collègue se partage' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER shares_guard BEFORE INSERT ON app.shares FOR EACH ROW EXECUTE FUNCTION app.shares_guard();

-- Équilibre du registre : chaque transaction somme à zéro (vérifié en fin de transaction SQL).
CREATE OR REPLACE FUNCTION app.ledger_balanced() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (SELECT coalesce(sum(amount_cents), 0) FROM app.ledger_entries WHERE transaction_id = NEW.transaction_id) <> 0 THEN
    RAISE EXCEPTION 'Transaction % déséquilibrée', NEW.transaction_id USING ERRCODE = 'P0001';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER ledger_entries_balanced AFTER INSERT ON app.ledger_entries
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION app.ledger_balanced();

-- ─────────────────────────── Fonctions métier ───────────────────────────

-- Même formule que packages/shared/src/money.ts (computeSplit).
CREATE OR REPLACE FUNCTION app.compute_split(
  total_cents bigint, platform_fee_bp integer, sharer_bp integer DEFAULT 0,
  stripe_bp integer DEFAULT 150, stripe_fixed_cents integer DEFAULT 25,
  OUT stripe_cents bigint, OUT platform_cents bigint, OUT sharer_cents bigint, OUT driver_cents bigint)
LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE net bigint;
BEGIN
  IF total_cents <= 0 THEN RAISE EXCEPTION 'Montant invalide'; END IF;
  IF sharer_bp <> 0 AND sharer_bp NOT BETWEEN 500 AND 2000 THEN RAISE EXCEPTION 'Commission hors plage 5 à 20 %%'; END IF;
  stripe_cents   := round(total_cents * stripe_bp / 10000.0) + stripe_fixed_cents;
  net            := total_cents - stripe_cents;
  platform_cents := round(net * platform_fee_bp / 10000.0);
  sharer_cents   := round(net * sharer_bp / 10000.0);
  driver_cents   := total_cents - stripe_cents - platform_cents - sharer_cents;
  IF net <= 0 OR driver_cents < 0 THEN RAISE EXCEPTION 'Montant trop faible'; END IF;
END $$;

CREATE OR REPLACE FUNCTION app.is_verified_driver(uid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM app.drivers WHERE id = uid AND status = 'verified')
$$;

-- Accepter un partage : verrouille l'offre, vérifie les règles, attribue la course.
CREATE OR REPLACE FUNCTION app.accept_share(p_share_id uuid) RETURNS app.shares
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  me uuid := app.current_user_id();
  s  app.shares;
BEGIN
  IF me IS NULL OR NOT app.is_verified_driver(me) THEN
    RAISE EXCEPTION 'Réservé aux chauffeurs vérifiés' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO s FROM app.shares WHERE id = p_share_id FOR UPDATE;
  IF NOT FOUND OR s.status <> 'offered' THEN
    RAISE EXCEPTION 'Offre indisponible' USING ERRCODE = 'P0001';
  END IF;
  IF s.expires_at < now() THEN
    RAISE EXCEPTION 'Offre expirée' USING ERRCODE = 'P0001';  -- passage à « expired » par la tâche planifiée
  END IF;
  IF s.from_driver_id = me OR (s.to_driver_id IS NOT NULL AND s.to_driver_id <> me) THEN
    RAISE EXCEPTION 'Cette offre ne vous est pas destinée' USING ERRCODE = '42501';
  END IF;

  UPDATE app.shares SET status = 'accepted', responded_at = now(), accepted_by = me
  WHERE id = s.id RETURNING * INTO s;
  UPDATE app.bookings SET assigned_driver_id = me, status = 'accepted' WHERE id = s.booking_id;

  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (me, 'share.accepted', 'shares', s.id, jsonb_build_object('booking_id', s.booking_id, 'commission_bp', s.commission_bp));
  RETURN s;
END $$;

-- Changer le statut d'une course (chauffeur qui roule, ou détenteur pour confirmer/annuler).
CREATE OR REPLACE FUNCTION app.set_booking_status(p_booking_id uuid, p_status app.booking_status) RETURNS app.bookings
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  me uuid := app.current_user_id();
  b  app.bookings;
BEGIN
  SELECT * INTO b FROM app.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = 'P0002'; END IF;
  IF p_status IN ('en_route', 'arrived', 'on_board', 'completed', 'no_show') THEN
    IF me IS DISTINCT FROM b.assigned_driver_id THEN
      RAISE EXCEPTION 'Seul le chauffeur qui roule change ce statut' USING ERRCODE = '42501';
    END IF;
  ELSIF me IS DISTINCT FROM b.owner_driver_id THEN
    RAISE EXCEPTION 'Seul le détenteur de la course change ce statut' USING ERRCODE = '42501';
  END IF;
  -- Le détenteur qui roule lui-même passe directement à « acceptée ».
  UPDATE app.bookings
     SET status = p_status,
         assigned_driver_id = CASE WHEN p_status = 'accepted' AND assigned_driver_id IS NULL THEN me ELSE assigned_driver_id END
   WHERE id = b.id RETURNING * INTO b;
  RETURN b;
END $$;

-- Coordonnées du passager : détenteur, ou chauffeur qui roule une fois la course acceptée.
CREATE OR REPLACE FUNCTION app.booking_passenger(p_booking_id uuid)
RETURNS TABLE (full_name text, phone text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT p.full_name, p.phone
  FROM app.booking_passengers p JOIN app.bookings b ON b.id = p.booking_id
  WHERE p.booking_id = p_booking_id
    AND (b.owner_driver_id = app.current_user_id()
         OR (b.assigned_driver_id = app.current_user_id()
             AND b.status IN ('accepted', 'en_route', 'arrived', 'on_board')))
$$;

-- Écrire la répartition d'une course terminée dans le registre (mode test).
-- Appelée par le serveur après le webhook Stripe ; idempotente grâce à la clé.
CREATE OR REPLACE FUNCTION app.record_booking_settlement(p_booking_id uuid, p_idempotency_key text, p_test_mode boolean DEFAULT true)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  b   app.bookings;
  pv  app.price_versions;
  sh  app.shares;
  sp  record;
  tx  uuid;
  pf_bp integer;
BEGIN
  SELECT id INTO tx FROM app.ledger_transactions WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN RETURN tx; END IF;
  IF NOT p_test_mode THEN
    RAISE EXCEPTION 'Paiements réels désactivés tant que la validation juridique n''est pas faite' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO b FROM app.bookings WHERE id = p_booking_id;
  IF b.status <> 'completed' THEN RAISE EXCEPTION 'Course non terminée' USING ERRCODE = 'P0001'; END IF;
  SELECT * INTO pv FROM app.price_versions WHERE id = b.price_version_id;
  SELECT * INTO sh FROM app.shares WHERE booking_id = b.id AND status = 'accepted';

  pf_bp := CASE WHEN b.source = 'public' THEN 1500 WHEN sh.id IS NOT NULL THEN 500 ELSE 0 END;
  SELECT * INTO sp FROM app.compute_split(pv.total_cents, pf_bp, coalesce(sh.commission_bp, 0));

  INSERT INTO app.ledger_accounts (kind, owner_id) VALUES
    ('client_receivable', NULL), ('stripe_fees', NULL), ('platform_revenue', NULL),
    ('driver_earnings', b.assigned_driver_id)
  ON CONFLICT DO NOTHING;
  IF sh.id IS NOT NULL THEN
    INSERT INTO app.ledger_accounts (kind, owner_id) VALUES ('sharer_commission', sh.from_driver_id) ON CONFLICT DO NOTHING;
  END IF;

  INSERT INTO app.ledger_transactions (idempotency_key, booking_id, label, test_mode)
  VALUES (p_idempotency_key, b.id, 'Règlement course ' || b.reference, p_test_mode) RETURNING id INTO tx;

  INSERT INTO app.ledger_entries (transaction_id, account_id, amount_cents)
  SELECT tx, a.id, e.amount FROM (VALUES
      ('client_receivable'::app.account_kind, NULL::uuid, pv.total_cents),
      ('stripe_fees',       NULL,                 -sp.stripe_cents),
      ('platform_revenue',  NULL,                 -sp.platform_cents),
      ('sharer_commission', sh.from_driver_id,    -sp.sharer_cents),
      ('driver_earnings',   b.assigned_driver_id, -sp.driver_cents)
    ) AS e(kind, owner, amount)
  JOIN app.ledger_accounts a ON a.kind = e.kind AND a.owner_id IS NOT DISTINCT FROM e.owner
  WHERE e.amount <> 0;

  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (app.current_user_id(), 'ledger.settlement', 'bookings', b.id, to_jsonb(sp));
  RETURN tx;
END $$;

-- Annuaire public des chauffeurs (colonnes limitées, sans coordonnées personnelles).
CREATE VIEW app.driver_directory AS
  SELECT d.slug, p.display_name, d.company_name, d.city, d.plan, d.gbp_url
  FROM app.drivers d JOIN app.profiles p ON p.id = d.id
  WHERE d.status = 'verified';

-- ─────────────────────────── Sécurité : RLS ───────────────────────────

ALTER TABLE app.profiles              ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.drivers               ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.vehicles              ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.driver_tariffs        ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.driver_options        ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.clients               ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.bookings              ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.booking_options       ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.price_versions        ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.booking_passengers    ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.booking_status_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.shares                ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.ledger_accounts       ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.ledger_transactions   ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.ledger_entries        ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.documents             ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.audit_logs            ENABLE ROW LEVEL SECURITY;

-- Visibilité d'une course : détenteur, chauffeur qui roule, ou destinataire d'une offre ouverte.
CREATE OR REPLACE FUNCTION app.has_open_offer(p_booking_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM app.shares s
    WHERE s.booking_id = p_booking_id AND s.status = 'offered' AND s.expires_at > now()
      AND s.from_driver_id <> app.current_user_id()
      AND (s.to_driver_id = app.current_user_id()
           OR (s.to_driver_id IS NULL AND app.is_verified_driver(app.current_user_id())))
  )
$$;

CREATE OR REPLACE FUNCTION app.can_see_booking(p_booking_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM app.bookings b
    WHERE b.id = p_booking_id
      AND (b.owner_driver_id = app.current_user_id() OR b.assigned_driver_id = app.current_user_id())
  ) OR EXISTS (
    SELECT 1 FROM app.shares s
    WHERE s.booking_id = p_booking_id AND s.status = 'offered' AND s.expires_at > now()
      AND s.from_driver_id <> app.current_user_id()
      AND (s.to_driver_id = app.current_user_id()
           OR (s.to_driver_id IS NULL AND app.is_verified_driver(app.current_user_id())))
  )
$$;

CREATE OR REPLACE FUNCTION app.owns_booking(p_booking_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM app.bookings WHERE id = p_booking_id AND owner_driver_id = app.current_user_id())
$$;

CREATE POLICY self ON app.profiles FOR ALL TO app_user
  USING (id = app.current_user_id()) WITH CHECK (id = app.current_user_id());

-- Un chauffeur lit et modifie sa fiche, mais ne change ni son statut de vérification ni sa formule.
CREATE POLICY self_read   ON app.drivers FOR SELECT TO app_user USING (id = app.current_user_id());
CREATE POLICY self_insert ON app.drivers FOR INSERT TO app_user
  WITH CHECK (id = app.current_user_id() AND status = 'pending' AND plan = 'essentiel');
CREATE POLICY self_update ON app.drivers FOR UPDATE TO app_user
  USING (id = app.current_user_id()) WITH CHECK (id = app.current_user_id());

CREATE POLICY own ON app.vehicles       FOR ALL TO app_user USING (driver_id = app.current_user_id()) WITH CHECK (driver_id = app.current_user_id());
CREATE POLICY own ON app.driver_tariffs FOR ALL TO app_user USING (driver_id = app.current_user_id()) WITH CHECK (driver_id = app.current_user_id());
CREATE POLICY own ON app.driver_options FOR ALL TO app_user USING (driver_id = app.current_user_id()) WITH CHECK (driver_id = app.current_user_id());
CREATE POLICY own ON app.clients        FOR ALL TO app_user USING (owner_driver_id = app.current_user_id()) WITH CHECK (owner_driver_id = app.current_user_id());

-- Colonnes testées directement (pas via une fonction) pour que INSERT ... RETURNING voie la nouvelle ligne.
CREATE POLICY read_visible ON app.bookings FOR SELECT TO app_user
  USING (owner_driver_id = app.current_user_id() OR assigned_driver_id = app.current_user_id() OR app.has_open_offer(id));
CREATE POLICY owner_insert ON app.bookings FOR INSERT TO app_user
  WITH CHECK (owner_driver_id = app.current_user_id() AND source = 'own'
              AND (assigned_driver_id IS NULL OR assigned_driver_id = app.current_user_id())
              AND status IN ('draft', 'quoted'));
CREATE POLICY owner_update ON app.bookings FOR UPDATE TO app_user
  USING (owner_driver_id = app.current_user_id()) WITH CHECK (owner_driver_id = app.current_user_id());

CREATE POLICY read_visible ON app.booking_options FOR SELECT TO app_user USING (app.can_see_booking(booking_id));
CREATE POLICY owner_write  ON app.booking_options FOR ALL TO app_user USING (app.owns_booking(booking_id)) WITH CHECK (app.owns_booking(booking_id));

CREATE POLICY read_visible ON app.price_versions FOR SELECT TO app_user USING (app.can_see_booking(booking_id));
CREATE POLICY owner_insert ON app.price_versions FOR INSERT TO app_user WITH CHECK (app.owns_booking(booking_id));

CREATE POLICY owner_only ON app.booking_passengers FOR ALL TO app_user USING (app.owns_booking(booking_id)) WITH CHECK (app.owns_booking(booking_id));

CREATE POLICY read_visible ON app.booking_status_events FOR SELECT TO app_user USING (app.can_see_booking(booking_id));

CREATE POLICY read_mine ON app.shares FOR SELECT TO app_user USING (
  from_driver_id = app.current_user_id() OR accepted_by = app.current_user_id()
  OR (status = 'offered' AND expires_at > now()
      AND (to_driver_id = app.current_user_id()
           OR (to_driver_id IS NULL AND from_driver_id <> app.current_user_id() AND app.is_verified_driver(app.current_user_id()))))
);
CREATE POLICY owner_offer ON app.shares FOR INSERT TO app_user
  WITH CHECK (from_driver_id = app.current_user_id() AND status = 'offered' AND app.is_verified_driver(app.current_user_id()));
CREATE POLICY owner_cancel ON app.shares FOR UPDATE TO app_user
  USING (from_driver_id = app.current_user_id() AND status = 'offered')
  WITH CHECK (from_driver_id = app.current_user_id() AND status = 'cancelled');

CREATE POLICY read_mine ON app.ledger_accounts FOR SELECT TO app_user USING (owner_id = app.current_user_id());
CREATE POLICY read_mine ON app.ledger_entries  FOR SELECT TO app_user
  USING (account_id IN (SELECT id FROM app.ledger_accounts WHERE owner_id = app.current_user_id()));
CREATE POLICY read_mine ON app.ledger_transactions FOR SELECT TO app_user
  USING (id IN (SELECT e.transaction_id FROM app.ledger_entries e JOIN app.ledger_accounts a ON a.id = e.account_id
                WHERE a.owner_id = app.current_user_id()));

CREATE POLICY read_related ON app.documents FOR SELECT TO app_user
  USING (issuer_driver_id = app.current_user_id() OR app.owns_booking(booking_id)
         OR EXISTS (SELECT 1 FROM app.bookings b WHERE b.id = booking_id AND b.assigned_driver_id = app.current_user_id()));
-- audit_logs : aucune politique pour app_user = aucun accès.

-- ─────────────────────────── Droits du rôle app_user ───────────────────────────

GRANT SELECT, INSERT, UPDATE         ON app.profiles, app.drivers, app.bookings TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON app.vehicles, app.driver_tariffs, app.driver_options, app.clients,
                                        app.booking_options, app.booking_passengers TO app_user;
GRANT SELECT, INSERT                 ON app.price_versions TO app_user;
GRANT SELECT, INSERT, UPDATE         ON app.shares TO app_user;
GRANT SELECT ON app.booking_status_events, app.ledger_accounts, app.ledger_transactions, app.ledger_entries,
                app.documents, app.driver_directory TO app_user;
GRANT USAGE ON SEQUENCE app.booking_number_seq TO app_user;
-- Course : le détenteur modifie les détails, jamais directement le statut ni le chauffeur attribué
-- (fonctions app.set_booking_status et app.accept_share).
REVOKE UPDATE ON app.bookings FROM app_user;
GRANT UPDATE (client_id, pickup_address, pickup_point, dropoff_address, dropoff_point, pickup_at,
              passengers, luggage, vehicle_category, driver_notes, price_version_id)
  ON app.bookings TO app_user;
-- Colonnes protégées : un chauffeur ne change pas lui-même sa vérification ni sa formule.
REVOKE UPDATE ON app.drivers FROM app_user;
GRANT UPDATE (company_name, siret, city, home_base, accepts_public, default_share_commission_bp, gbp_url, slug)
  ON app.drivers TO app_user;

REVOKE ALL ON FUNCTION app.record_booking_settlement(uuid, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.current_user_id(), app.accept_share(uuid), app.set_booking_status(uuid, app.booking_status),
  app.booking_passenger(uuid), app.compute_split(bigint, integer, integer, integer, integer),
  app.can_see_booking(uuid), app.has_open_offer(uuid), app.owns_booking(uuid), app.is_verified_driver(uuid) TO app_user;

COMMIT;
