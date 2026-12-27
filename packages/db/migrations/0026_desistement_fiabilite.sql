-- Relais VTC — migration 0026 : désistement d'un collègue et fiabilité des chauffeurs.
-- Un collègue qui a pris une course partagée peut la rendre tant qu'il n'est pas parti (statut « acceptée ») et que
-- l'heure n'est pas passée. La course revient au détenteur (confirmée, sans chauffeur), qui est prévenu ; à moins de
-- 24 h, le désistement est « tardif » et la notification est urgente. Aucune pénalité d'argent (pas de paiement réel).
-- La fiabilité d'un chauffeur, sur 12 mois, ne donne que des faits : courses prises pour des collègues, faites,
-- rendues (dont tardives) et arrivées plus de 10 min après l'heure. Lisible par les chauffeurs vérifiés.

BEGIN;

ALTER TABLE app.shares
  ADD COLUMN withdrawn_at    timestamptz,
  ADD COLUMN withdrawn_late  boolean,
  ADD COLUMN withdraw_reason text CHECK (withdraw_reason IS NULL OR char_length(withdraw_reason) <= 200),
  ADD CONSTRAINT shares_withdrawn_cancelled CHECK (withdrawn_at IS NULL OR (status = 'cancelled' AND withdrawn_late IS NOT NULL));

CREATE OR REPLACE FUNCTION app.withdraw_share(p_booking_id uuid, p_reason text)
RETURNS TABLE (late boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  me uuid := app.current_user_id();
  b app.bookings;
  s app.shares;
  reason text := nullif(btrim(coalesce(p_reason, '')), '');
  is_late boolean;
  taker text;
BEGIN
  IF reason IS NOT NULL AND char_length(reason) > 200 THEN
    RAISE EXCEPTION 'Motif : 200 caractères au plus' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO s FROM app.shares WHERE booking_id = p_booking_id AND status = 'accepted' AND accepted_by = me FOR UPDATE;
  IF NOT FOUND OR me IS NULL THEN
    RAISE EXCEPTION 'Course introuvable' USING ERRCODE = 'P0002';
  END IF;
  SELECT * INTO b FROM app.bookings WHERE id = p_booking_id FOR UPDATE;
  IF b.status <> 'accepted' OR b.assigned_driver_id IS DISTINCT FROM me OR b.pickup_at <= now() THEN
    RAISE EXCEPTION 'Cette course ne peut plus être rendue' USING ERRCODE = 'P0001';
  END IF;
  is_late := b.pickup_at - now() < interval '24 hours';

  UPDATE app.shares SET status = 'cancelled', withdrawn_at = now(), withdrawn_late = is_late, withdraw_reason = reason
  WHERE id = s.id;
  UPDATE app.bookings SET assigned_driver_id = NULL, status = 'confirmed' WHERE id = b.id;

  SELECT company_name INTO taker FROM app.drivers WHERE id = me;
  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  VALUES (b.owner_driver_id, 'ride_status',
          CASE WHEN is_late THEN 'Urgent : course rendue par ' ELSE 'Course rendue par ' END || taker,
          app.fmt_paris(b.pickup_at) || ' · ' || b.pickup_address || ' → ' || b.dropoff_address
            || coalesce(' · « ' || reason || ' »', '') || ' · À refaire ou à repartager.',
          '/espace/courses/' || b.id);
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (me, 'share.withdrawn', 'shares', s.id, jsonb_build_object('booking_id', b.id, 'late', is_late, 'reason', reason));
  RETURN QUERY SELECT is_late;
END $$;

CREATE OR REPLACE FUNCTION app.driver_reliability(p_driver uuid)
RETURNS TABLE (taken bigint, completed bigint, withdrawn bigint, late_withdrawn bigint, late_arrivals bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  WITH taken AS (
    SELECT s.*, bk.status AS booking_status
    FROM app.shares s JOIN app.bookings bk ON bk.id = s.booking_id
    WHERE s.accepted_by = p_driver AND s.responded_at > now() - interval '12 months'
      AND (s.status = 'accepted' OR s.withdrawn_at IS NOT NULL)
  )
  SELECT
    (SELECT count(*) FROM taken),
    (SELECT count(*) FROM taken WHERE status = 'accepted' AND booking_status = 'completed'),
    (SELECT count(*) FROM taken WHERE withdrawn_at IS NOT NULL),
    (SELECT count(*) FROM taken WHERE withdrawn_late),
    (SELECT count(*) FROM taken t
      WHERE t.status = 'accepted'
        AND EXISTS (SELECT 1 FROM app.booking_status_events e JOIN app.bookings bk ON bk.id = e.booking_id
                    WHERE e.booking_id = t.booking_id AND e.to_status = 'arrived' AND e.at > bk.pickup_at + interval '10 minutes'))
  WHERE app.is_verified_driver(app.current_user_id())
$$;

REVOKE ALL ON FUNCTION app.withdraw_share(uuid, text), app.driver_reliability(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.withdraw_share(uuid, text), app.driver_reliability(uuid) TO app_user;

COMMIT;
