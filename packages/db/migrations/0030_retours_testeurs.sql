-- Relais VTC — migration 0030 : retours des testeurs (bogues, idées) depuis l'appli.
-- Un chauffeur connecté envoie un retour (page concernée, type, message) ; il ne voit que les siens. Chaque
-- administrateur est prévenu ; XCELL lit tous les retours et les marque traités avec une réponse courte.

BEGIN;

CREATE TABLE app.feedback (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id   uuid NOT NULL REFERENCES app.profiles(id) ON DELETE CASCADE,
  kind        text NOT NULL DEFAULT 'bug' CHECK (kind IN ('bug', 'idee', 'question')),
  page        text CHECK (page IS NULL OR (char_length(page) <= 200 AND page LIKE '/%')),
  message     text NOT NULL CHECK (char_length(message) BETWEEN 5 AND 2000),
  status      text NOT NULL DEFAULT 'nouveau' CHECK (status IN ('nouveau', 'traite')),
  answer      text CHECK (answer IS NULL OR char_length(answer) <= 500),
  created_at  timestamptz NOT NULL DEFAULT now(),
  handled_at  timestamptz
);
CREATE INDEX ON app.feedback (status, created_at DESC);
ALTER TABLE app.feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_read ON app.feedback FOR SELECT TO app_user USING (author_id = app.current_user_id() OR app.is_admin());
CREATE POLICY own_insert ON app.feedback FOR INSERT TO app_user
  WITH CHECK (author_id = app.current_user_id() AND status = 'nouveau' AND answer IS NULL AND handled_at IS NULL);
GRANT SELECT ON app.feedback TO app_user;
GRANT INSERT (author_id, kind, page, message) ON app.feedback TO app_user;

-- Chaque administrateur est prévenu d'un nouveau retour.
CREATE OR REPLACE FUNCTION app.feedback_notify() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  who text;
BEGIN
  SELECT coalesce(d.company_name, p.display_name) INTO who
    FROM app.profiles p LEFT JOIN app.drivers d ON d.id = p.id WHERE p.id = NEW.author_id;
  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  SELECT a.id, 'account_update',
         CASE NEW.kind WHEN 'bug' THEN 'Retour testeur : problème' WHEN 'idee' THEN 'Retour testeur : idée' ELSE 'Retour testeur : question' END,
         coalesce(who, 'Un testeur') || ' · ' || left(NEW.message, 120) || CASE WHEN char_length(NEW.message) > 120 THEN '…' ELSE '' END,
         '/admin/retours'
  FROM app.profiles a WHERE a.role = 'admin' AND a.id <> NEW.author_id;
  RETURN NEW;
END $$;
CREATE TRIGGER feedback_notify AFTER INSERT ON app.feedback FOR EACH ROW EXECUTE FUNCTION app.feedback_notify();

-- XCELL marque un retour traité, avec une réponse courte que l'auteur voit.
CREATE OR REPLACE FUNCTION app.admin_handle_feedback(p_id uuid, p_answer text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  f app.feedback;
  ans text := nullif(btrim(coalesce(p_answer, '')), '');
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  IF ans IS NOT NULL AND char_length(ans) > 500 THEN RAISE EXCEPTION 'Réponse : 500 caractères au plus' USING ERRCODE = '22023'; END IF;
  UPDATE app.feedback SET status = 'traite', answer = ans, handled_at = now() WHERE id = p_id RETURNING * INTO f;
  IF NOT FOUND THEN RAISE EXCEPTION 'Retour introuvable' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  VALUES (f.author_id, 'account_update', 'Ton retour a été traité', coalesce(ans, 'Merci pour ton retour.'), '/espace/retour');
END $$;

REVOKE ALL ON FUNCTION app.admin_handle_feedback(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_handle_feedback(uuid, text) TO app_user;

COMMIT;
