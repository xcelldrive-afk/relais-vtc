-- Reprise manuelle d'une offre créée par le dispatch du pilote, sans nouvelle offre automatique.
BEGIN;

CREATE INDEX IF NOT EXISTS audit_dispatch_offer_created_idx ON app.audit_logs(entity_id)
  WHERE entity = 'shares' AND action = 'dispatch.offer_created';

CREATE OR REPLACE FUNCTION app.admin_expired_dispatch_offer(p_reference text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  IF p_reference IS NULL OR p_reference !~ '^RV-[0-9]{4}-[0-9]{6}$' THEN RETURN NULL; END IF;
  RETURN (
    SELECT jsonb_build_object('offer_id', s.id, 'company', d.company_name, 'expires_at', s.expires_at)
    FROM app.bookings b
    JOIN app.shares s ON s.booking_id = b.id
    JOIN app.drivers d ON d.id = s.to_driver_id
    WHERE b.reference = p_reference AND b.channel IN ('page','qr') AND b.status = 'confirmed'
      AND b.pickup_at > statement_timestamp() AND (b.assigned_driver_id IS NULL OR b.assigned_driver_id = b.owner_driver_id)
      AND s.status = 'offered' AND s.expires_at <= statement_timestamp()
      AND EXISTS (SELECT 1 FROM app.audit_logs l WHERE l.entity = 'shares' AND l.action = 'dispatch.offer_created' AND l.entity_id = s.id)
  );
END $$;

CREATE OR REPLACE FUNCTION app.admin_release_expired_dispatch_offer(p_reference text, p_offer uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  observed_at timestamptz := clock_timestamp();
  booking_key uuid;
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  IF p_reference IS NULL OR p_reference !~ '^RV-[0-9]{4}-[0-9]{6}$' OR p_offer IS NULL THEN RETURN false; END IF;
  -- Écrit uniquement l'offre observée, avec état et échéance dans le WHERE :
  -- une acceptation acquise ne peut pas être écrasée ; aucun verrou de course ne précède celui de l'offre.
  UPDATE app.shares s SET status = 'expired', responded_at = observed_at
  FROM app.bookings b
  WHERE s.id = p_offer AND s.booking_id = b.id AND s.status = 'offered'
    AND s.expires_at <= observed_at AND s.to_driver_id IS NOT NULL
    AND b.reference = p_reference AND b.channel IN ('page','qr') AND b.status = 'confirmed'
    AND b.pickup_at > observed_at AND (b.assigned_driver_id IS NULL OR b.assigned_driver_id = b.owner_driver_id)
    AND EXISTS (SELECT 1 FROM app.audit_logs l WHERE l.entity = 'shares' AND l.action = 'dispatch.offer_created' AND l.entity_id = s.id)
  RETURNING s.booking_id INTO booking_key;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (app.current_user_id(), 'dispatch.offer_expired', 'shares', p_offer, jsonb_build_object('booking_id', booking_key));
  RETURN true;
END $$;

REVOKE ALL ON FUNCTION app.admin_expired_dispatch_offer(text), app.admin_release_expired_dispatch_offer(text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_expired_dispatch_offer(text), app.admin_release_expired_dispatch_offer(text,uuid) TO app_user;
COMMIT;
