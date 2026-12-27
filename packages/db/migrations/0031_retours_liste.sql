-- Relais VTC — migration 0031 : liste des retours pour XCELL avec le nom de l'auteur.
-- Les fiches des autres comptes ne sont pas lisibles sous RLS : la liste passe par une fonction réservée à XCELL.

BEGIN;

CREATE OR REPLACE FUNCTION app.admin_list_feedback()
RETURNS TABLE (id uuid, kind text, page text, message text, status text, answer text, created_at timestamptz, handled_at timestamptz, author text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
    SELECT f.id, f.kind, f.page, f.message, f.status, f.answer, f.created_at, f.handled_at, coalesce(d.company_name, p.display_name)
    FROM app.feedback f JOIN app.profiles p ON p.id = f.author_id LEFT JOIN app.drivers d ON d.id = f.author_id
    ORDER BY f.status = 'traite', f.created_at DESC
    LIMIT 200;
END $$;

REVOKE ALL ON FUNCTION app.admin_list_feedback() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_list_feedback() TO app_user;

COMMIT;
