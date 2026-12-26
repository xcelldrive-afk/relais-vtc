-- Dépenses du chauffeur (carburant, péages, assurance…), notées par lui et pour lui : ce qui lui reste après ses frais.
-- Carnet privé, pas une comptabilité : ni l'administrateur ni les collègues n'y ont accès, et rien n'entre dans le registre.
BEGIN;

CREATE TABLE app.driver_expenses (
  id           uuid PRIMARY KEY,
  driver_id    uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  spent_on     date NOT NULL CHECK (spent_on BETWEEN DATE '2020-01-01' AND DATE '2100-12-31'),
  category     text NOT NULL CHECK (category IN ('carburant', 'peage', 'stationnement', 'entretien', 'lavage', 'assurance', 'vehicule', 'telephone', 'cotisations', 'repas', 'autre')),
  amount_cents integer NOT NULL CHECK (amount_cents BETWEEN 1 AND 10000000),
  note         text CHECK (note IS NULL OR char_length(note) BETWEEN 1 AND 120),
  -- Même montant chaque mois, jusqu'au mois de ends_on compris ; NULL : toujours en cours.
  monthly      boolean NOT NULL DEFAULT false,
  ends_on      date CHECK (ends_on IS NULL OR (monthly AND ends_on >= spent_on)),
  created_at   timestamptz NOT NULL DEFAULT now()
);
COMMENT ON COLUMN app.driver_expenses.id IS 'Choisi par le formulaire : un double envoi ne crée pas deux dépenses.';
CREATE INDEX ON app.driver_expenses (driver_id, spent_on DESC);
ALTER TABLE app.driver_expenses ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON app.driver_expenses TO app_user USING (driver_id = app.current_user_id()) WITH CHECK (driver_id = app.current_user_id());
GRANT SELECT, INSERT, DELETE ON app.driver_expenses TO app_user;
GRANT UPDATE (ends_on) ON app.driver_expenses TO app_user;

-- Frais déjà notés dans le carnet d'entretien, par mois : comptés sans double saisie. Une intervention annulée ne compte pas.
CREATE FUNCTION app.my_maintenance_costs(p_from date, p_to date) RETURNS TABLE (month text, cents bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT to_char(e.performed_on, 'YYYY-MM'), sum(e.cost_cents)::bigint FROM app.vehicle_maintenance_events e
  WHERE e.driver_id = app.current_user_id() AND e.cost_cents > 0 AND e.performed_on >= p_from AND e.performed_on < p_to
    AND NOT EXISTS (SELECT 1 FROM app.vehicle_maintenance_cancellations c WHERE c.event_id = e.id)
  GROUP BY 1 ORDER BY 1
$$;
REVOKE ALL ON FUNCTION app.my_maintenance_costs(date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.my_maintenance_costs(date, date) TO app_user;

COMMIT;
