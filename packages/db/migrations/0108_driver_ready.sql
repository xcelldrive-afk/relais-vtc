-- Être réservable : ce qui est fait sur la fiche d'un chauffeur. Lecture seule, aucun contenu, seulement des étapes.
BEGIN;

CREATE FUNCTION app.ready_steps(p_driver uuid) RETURNS text[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT array_remove(ARRAY[
    CASE WHEN d.status = 'verified' THEN 'verified' END,
    CASE WHEN EXISTS (SELECT 1 FROM app.driver_tariffs t WHERE t.driver_id = d.id) THEN 'tariff' END,
    CASE WHEN EXISTS (SELECT 1 FROM app.vehicles v WHERE v.driver_id = d.id AND v.is_active AND v.plate IS NOT NULL) THEN 'vehicle' END,
    CASE WHEN d.listed AND NULLIF(btrim(d.city), '') IS NOT NULL THEN 'listed' END,
    CASE WHEN EXISTS (SELECT 1 FROM app.push_subscriptions p WHERE p.driver_id = d.id) THEN 'alerts' END,
    CASE WHEN d.billing_address IS NOT NULL AND d.siret IS NOT NULL AND d.vat_regime IS NOT NULL AND d.vtc_registry IS NOT NULL AND (d.vat_regime = 'franchise' OR d.vat_number IS NOT NULL) THEN 'billing' END,
    CASE WHEN EXISTS (SELECT 1 FROM app.driver_showcases s WHERE s.driver_id = d.id AND cardinality(s.facts) > 0) THEN 'facts' END,
    CASE WHEN EXISTS (SELECT 1 FROM app.driver_intros i WHERE i.driver_id = d.id AND i.published IS NOT NULL) THEN 'intro'
         WHEN EXISTS (SELECT 1 FROM app.driver_intros i WHERE i.driver_id = d.id AND i.draft IS NOT NULL AND i.reason IS NULL) THEN 'intro-review' END,
    CASE WHEN EXISTS (SELECT 1 FROM app.vehicles v WHERE v.driver_id = d.id AND v.is_active AND cardinality(v.photo_keys) > 0) THEN 'photo' END,
    CASE WHEN EXISTS (SELECT 1 FROM app.calendar_feeds f WHERE f.driver_id = d.id) OR EXISTS (SELECT 1 FROM app.calendar_imports c WHERE c.driver_id = d.id) THEN 'calendar' END
  ], NULL) FROM app.drivers d WHERE d.id = p_driver
$$;

CREATE FUNCTION app.my_ready_steps() RETURNS text[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$ SELECT app.ready_steps(app.current_user_id()) $$;

-- L'agenda est un choix personnel : l'administrateur ne le voit pas.
CREATE FUNCTION app.admin_ready_steps() RETURNS TABLE (driver_id uuid, done text[])
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  RETURN QUERY SELECT d.id, array_remove(app.ready_steps(d.id), 'calendar') FROM app.drivers d ORDER BY d.created_at DESC LIMIT 1000;
END $$;

REVOKE ALL ON FUNCTION app.ready_steps(uuid) FROM PUBLIC, app_user;
REVOKE ALL ON FUNCTION app.my_ready_steps(), app.admin_ready_steps() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.my_ready_steps(), app.admin_ready_steps() TO app_user;

COMMIT;
