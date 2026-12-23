-- Recherche exacte d'une réservation web, hors fenêtre de la liste.
BEGIN;
CREATE OR REPLACE FUNCTION app.admin_public_reservation_by_reference(p_reference text)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN
    RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501';
  END IF;
  IF p_reference IS NULL OR p_reference !~ '^RV-[0-9]{4}-[0-9]{6}$' THEN
    RAISE EXCEPTION 'Référence non valide' USING ERRCODE = '22023';
  END IF;
  RETURN (
    SELECT jsonb_build_object('reference', b.reference, 'pickup_at', b.pickup_at,
      'status', b.status, 'owner', owner.company_name, 'carrier', carrier.company_name)
    FROM app.bookings b
    JOIN app.drivers owner ON owner.id = b.owner_driver_id
    LEFT JOIN app.drivers carrier ON carrier.id = b.assigned_driver_id
    WHERE b.reference = p_reference AND b.channel IN ('page','qr')
  );
END $$;
REVOKE ALL ON FUNCTION app.admin_public_reservation_by_reference(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_public_reservation_by_reference(text) TO app_user;
COMMIT;
