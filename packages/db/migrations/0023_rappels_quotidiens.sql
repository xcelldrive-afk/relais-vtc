-- Relais VTC — migration 0023 : rappels quotidiens dans l'appli (tâche planifiée du soir).
-- 1. « Demain : N courses » au chauffeur qui roule (courses confirmées ou acceptées du lendemain, heure de Paris).
-- 2. Pièces validées qui expirent : un rappel à 30 jours, un à 7 jours, un le jour où elles expirent.
-- Chaque rappel n'est envoyé qu'une fois (app.reminders_sent). Appelée par le serveur seulement (rôle propriétaire).

BEGIN;

CREATE TABLE app.reminders_sent (
  key     text PRIMARY KEY,
  sent_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE app.reminders_sent ENABLE ROW LEVEL SECURITY;  -- aucune politique : invisible pour app_user

CREATE OR REPLACE FUNCTION app.send_daily_reminders(p_now timestamptz DEFAULT now())
RETURNS TABLE (rides_reminders int, document_reminders int)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  today date := (p_now AT TIME ZONE 'Europe/Paris')::date;
  tomorrow date := today + 1;
  r record;
  n_rides int := 0;
  n_docs int := 0;
  stage text;
  label text;
BEGIN
  -- 1. Courses de demain
  FOR r IN
    SELECT COALESCE(b.assigned_driver_id, b.owner_driver_id) AS driver, count(*) AS n, min(b.pickup_at) AS first_at
    FROM app.bookings b
    WHERE b.status IN ('confirmed', 'accepted') AND (b.pickup_at AT TIME ZONE 'Europe/Paris')::date = tomorrow
    GROUP BY 1
  LOOP
    INSERT INTO app.reminders_sent (key) VALUES ('rides:' || r.driver || ':' || tomorrow) ON CONFLICT DO NOTHING;
    IF FOUND THEN
      INSERT INTO app.notifications (recipient_id, kind, title, body, link)
      VALUES (r.driver, 'ride_status',
              'Demain : ' || r.n || CASE WHEN r.n > 1 THEN ' courses' ELSE ' course' END,
              'Première prise en charge à ' || to_char(r.first_at AT TIME ZONE 'Europe/Paris', 'HH24:MI'),
              '/espace/agenda');
      n_rides := n_rides + 1;
    END IF;
  END LOOP;

  -- 2. Pièces validées qui expirent (dernière version de chaque type)
  FOR r IN
    SELECT DISTINCT ON (d.driver_id, d.kind) d.id, d.driver_id, d.kind, d.expires_on, d.status
    FROM app.driver_documents d
    ORDER BY d.driver_id, d.kind, d.uploaded_at DESC
  LOOP
    CONTINUE WHEN r.status <> 'approved' OR r.expires_on IS NULL;
    stage := CASE WHEN r.expires_on <= today THEN 'expired'
                  WHEN r.expires_on <= today + 7 THEN '7'
                  WHEN r.expires_on <= today + 30 THEN '30' END;
    CONTINUE WHEN stage IS NULL;
    INSERT INTO app.reminders_sent (key) VALUES ('doc:' || r.id || ':' || stage) ON CONFLICT DO NOTHING;
    CONTINUE WHEN NOT FOUND;
    label := CASE r.kind
      WHEN 'carte_vtc' THEN 'Carte professionnelle VTC' WHEN 'permis' THEN 'Permis de conduire'
      WHEN 'registre_vtc' THEN 'Inscription au registre VTC' WHEN 'assurance_rc' THEN 'Assurance RC professionnelle'
      WHEN 'kbis' THEN 'Kbis ou avis de situation' WHEN 'carte_grise' THEN 'Carte grise' ELSE 'Contrôle technique' END;
    INSERT INTO app.notifications (recipient_id, kind, title, body, link)
    VALUES (r.driver_id, 'account_update',
            CASE WHEN stage = 'expired' THEN 'Pièce expirée' ELSE 'Pièce à renouveler' END,
            label || CASE WHEN stage = 'expired' THEN ' a expiré le ' ELSE ' expire le ' END || to_char(r.expires_on, 'DD/MM/YYYY'),
            '/espace/pieces');
    n_docs := n_docs + 1;
  END LOOP;

  RETURN QUERY SELECT n_rides, n_docs;
END $$;

REVOKE ALL ON FUNCTION app.send_daily_reminders(timestamptz) FROM PUBLIC;

COMMIT;
