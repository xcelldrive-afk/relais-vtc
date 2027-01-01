-- Suivi manuel de la relation opérateur, indépendant des autorisations, des courses et des versements.
BEGIN;
ALTER TABLE app.admin_network_contacts ADD COLUMN operator_platform app.ride_platform,
 ADD COLUMN operator_stage text NOT NULL DEFAULT 'prospect' CHECK(operator_stage IN ('prospect','applied','approved','paused')),
 ADD CONSTRAINT admin_network_operator_kind CHECK(kind='operator' OR (operator_platform IS NULL AND operator_stage='prospect')),
 ADD CONSTRAINT admin_network_operator_exact CHECK(operator_platform IS NULL OR operator_platform<>'autre');

CREATE FUNCTION app.admin_set_network_operator(p_id uuid,p_revision uuid,p_platform text,p_stage text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE r app.admin_network_contacts; selected app.ride_platform;
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs' USING ERRCODE='42501'; END IF;
 IF p_stage IS NULL OR p_stage NOT IN ('prospect','applied','approved','paused') OR
 (p_platform IS NOT NULL AND (p_platform='autre' OR NOT EXISTS(SELECT 1 FROM unnest(enum_range(NULL::app.ride_platform)) e WHERE e::text=p_platform)))
 THEN RAISE EXCEPTION 'Source ou statut invalide' USING ERRCODE='22023'; END IF;
 selected:=p_platform::app.ride_platform;
 SELECT * INTO r FROM app.admin_network_contacts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR r.kind<>'operator' OR r.state<>'draft' THEN RAISE EXCEPTION 'Fiche invalide' USING ERRCODE='22023'; END IF;
 IF r.operator_platform IS NOT DISTINCT FROM selected AND r.operator_stage=p_stage THEN RETURN; END IF;
 IF r.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Fiche modifiée' USING ERRCODE='40001'; END IF;
 UPDATE app.admin_network_contacts SET operator_platform=selected,operator_stage=p_stage,revision=gen_random_uuid(),updated_at=now() WHERE id=p_id;
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id) VALUES(app.current_user_id(),'network.operator_updated','admin_network_contacts',p_id);
END $$;
REVOKE ALL ON FUNCTION app.admin_set_network_operator(uuid,uuid,text,text) FROM PUBLIC,app_user;
GRANT EXECUTE ON FUNCTION app.admin_set_network_operator(uuid,uuid,text,text) TO app_user;
COMMIT;
