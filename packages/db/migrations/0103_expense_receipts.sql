-- Photo du ticket d'une dépense. Réduite dans le navigateur (JPEG, 300 Ko au plus) et gardée dans la base, privée comme la dépense.
-- Avant l'ouverture à beaucoup de chauffeurs : déplacer ces images vers le stockage de fichiers.
BEGIN;

ALTER TABLE app.driver_expenses ADD CONSTRAINT driver_expenses_owner UNIQUE (id, driver_id);
CREATE TABLE app.expense_receipts (
  expense_id uuid PRIMARY KEY,
  driver_id  uuid NOT NULL,
  image      bytea NOT NULL CHECK (octet_length(image) BETWEEN 100 AND 300000 AND substring(image FROM 1 FOR 3) = '\xffd8ff'::bytea),
  added_at   timestamptz NOT NULL DEFAULT now(),
  -- Supprimer la dépense supprime son ticket ; un ticket ne peut pas être accroché à la dépense d'un autre.
  FOREIGN KEY (expense_id, driver_id) REFERENCES app.driver_expenses (id, driver_id) ON DELETE CASCADE
);
CREATE INDEX ON app.expense_receipts (driver_id);
ALTER TABLE app.expense_receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON app.expense_receipts TO app_user USING (driver_id = app.current_user_id()) WITH CHECK (driver_id = app.current_user_id());
REVOKE ALL ON app.expense_receipts FROM PUBLIC, app_user;
GRANT SELECT, DELETE ON app.expense_receipts TO app_user;

-- Ajoute ou remplace. 2 000 tickets au plus par chauffeur.
CREATE FUNCTION app.attach_expense_receipt(p_expense uuid, p_image bytea) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid := app.current_user_id();
BEGIN
  PERFORM 1 FROM app.drivers d WHERE d.id = me FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM app.driver_expenses e WHERE e.id = p_expense AND e.driver_id = me) THEN RAISE EXCEPTION 'Dépense introuvable' USING ERRCODE = 'P0002'; END IF;
  IF (SELECT count(*) FROM app.expense_receipts r WHERE r.driver_id = me AND r.expense_id <> p_expense) >= 2000 THEN RAISE EXCEPTION 'Trop de tickets' USING ERRCODE = 'P0103'; END IF;
  INSERT INTO app.expense_receipts (expense_id, driver_id, image) VALUES (p_expense, me, p_image)
  ON CONFLICT (expense_id) DO UPDATE SET image = EXCLUDED.image, added_at = now();
END $$;
REVOKE ALL ON FUNCTION app.attach_expense_receipt(uuid, bytea) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.attach_expense_receipt(uuid, bytea) TO app_user;

COMMIT;
