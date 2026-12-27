-- Préparation contrôlée du choix passager. Un prix déjà confirmé est figé :
-- ne pas le modifier ni créer d’offre tant que la comparaison active contient une préférence.
BEGIN;
CREATE TABLE app.network_quote_reviews(
 round_id uuid PRIMARY KEY REFERENCES app.network_quote_publications(round_id) ON DELETE CASCADE,
 invite_id uuid NOT NULL REFERENCES app.network_quote_invites(id),
 total_cents integer NOT NULL CHECK(total_cents BETWEEN 100 AND 1000000),
 owner_reviewed_at timestamptz NOT NULL DEFAULT now(),
 admin_checked_at timestamptz,
 admin_id uuid,
 CHECK((admin_checked_at IS NULL)=(admin_id IS NULL))
);
ALTER TABLE app.network_quote_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.network_quote_reviews FROM PUBLIC,app_user;

-- La sélection est lue uniquement par le détenteur, XCELL ou le compte ayant réservé.
-- L'état « checked » indique un contrôle passé, jamais une disponibilité garantie.
CREATE FUNCTION app.network_quote_review(p_reference text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT jsonb_build_object('invite_id',i.id,'company',d.company_name,'total_cents',i.total_cents,
  'owner_reviewed_at',v.owner_reviewed_at,'admin_checked_at',v.admin_checked_at,
  'state',CASE WHEN app.network_quote_round_status(r)<>'open' OR NOT app.is_verified_driver(i.driver_id) THEN 'stale'
     WHEN v.admin_checked_at IS NOT NULL THEN 'checked'
     WHEN v.owner_reviewed_at IS NOT NULL THEN 'awaiting_admin' ELSE 'awaiting_owner' END)
  || CASE WHEN b.owner_driver_id=app.current_user_id() OR app.is_admin()
    THEN jsonb_build_object('price_changed',pv.total_cents IS DISTINCT FROM i.total_cents::bigint,'current_cents',pv.total_cents) ELSE '{}'::jsonb END
 FROM app.bookings b JOIN app.price_versions pv ON pv.id=b.price_version_id
 JOIN LATERAL(SELECT rq.* FROM app.network_quote_rounds rq WHERE rq.booking_id=b.id ORDER BY (rq.closed_at IS NULL) DESC,rq.created_at DESC,rq.id DESC LIMIT 1) r ON true
 JOIN app.network_quote_publications p ON p.round_id=r.id
 JOIN app.network_quote_invites i ON i.id=p.selected_id AND i.round_id=r.id
 JOIN app.drivers d ON d.id=i.driver_id
 LEFT JOIN app.network_quote_reviews v ON v.round_id=r.id
 WHERE b.reference=p_reference AND (b.owner_driver_id=app.current_user_id() OR app.is_admin() OR EXISTS(
   SELECT 1 FROM app.passenger_booking_accounts pa WHERE pa.booking_id=b.id AND pa.passenger_user_id=app.current_user_id()))
$$;

CREATE FUNCTION app.review_selected_network_quote(p_reference text,p_invite uuid,p_expected_cents integer) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE b app.bookings; r app.network_quote_rounds; i app.network_quote_invites;
BEGIN
 IF p_reference IS NULL OR p_reference !~ '^RV-[0-9]{4}-[0-9]{6}$' OR p_invite IS NULL OR p_expected_cents IS NULL OR p_expected_cents NOT BETWEEN 100 AND 1000000 THEN RETURN 'unavailable'; END IF;
 SELECT * INTO b FROM app.bookings WHERE reference=p_reference AND owner_driver_id=app.current_user_id() FOR UPDATE;
 IF NOT FOUND OR NOT app.is_verified_driver(app.current_user_id()) THEN RETURN 'unavailable'; END IF;
 SELECT * INTO r FROM app.network_quote_rounds WHERE booking_id=b.id AND closed_at IS NULL;
 IF NOT FOUND OR app.network_quote_round_status(r)<>'open' THEN RETURN 'unavailable'; END IF;
 SELECT inv.* INTO i FROM app.network_quote_invites inv JOIN app.network_quote_publications p ON p.round_id=inv.round_id AND p.selected_id=inv.id
 WHERE inv.round_id=r.id AND inv.id=p_invite AND inv.total_cents=p_expected_cents;
 IF NOT FOUND OR NOT app.is_verified_driver(i.driver_id) THEN RETURN 'unavailable'; END IF;
 IF EXISTS(SELECT 1 FROM app.network_quote_reviews WHERE round_id=r.id AND invite_id=i.id AND total_cents=i.total_cents) THEN RETURN 'saved'; END IF;
 INSERT INTO app.network_quote_reviews(round_id,invite_id,total_cents) VALUES(r.id,i.id,i.total_cents);
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
 VALUES(app.current_user_id(),'network.preference_reviewed','bookings',b.id,jsonb_build_object('round_id',r.id,'invite_id',i.id,'total_cents',i.total_cents));
 RETURN 'saved';
END $$;

CREATE FUNCTION app.admin_check_selected_network_quote(p_reference text,p_invite uuid,p_expected_cents integer) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE b app.bookings; r app.network_quote_rounds; i app.network_quote_invites; v app.network_quote_reviews; criteria jsonb;
BEGIN
 IF NOT app.is_admin() OR p_reference IS NULL OR p_reference !~ '^RV-[0-9]{4}-[0-9]{6}$' OR p_invite IS NULL OR p_expected_cents IS NULL OR p_expected_cents NOT BETWEEN 100 AND 1000000 THEN RETURN 'unavailable'; END IF;
 SELECT * INTO b FROM app.bookings WHERE reference=p_reference FOR UPDATE;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT * INTO r FROM app.network_quote_rounds WHERE booking_id=b.id AND closed_at IS NULL;
 IF NOT FOUND OR app.network_quote_round_status(r)<>'open' THEN RETURN 'unavailable'; END IF;
 SELECT inv.* INTO i FROM app.network_quote_invites inv JOIN app.network_quote_publications p ON p.round_id=inv.round_id AND p.selected_id=inv.id
 WHERE inv.round_id=r.id AND inv.id=p_invite AND inv.total_cents=p_expected_cents;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT * INTO v FROM app.network_quote_reviews WHERE round_id=r.id AND invite_id=i.id AND total_cents=i.total_cents;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 criteria:=app.admin_dispatch_agenda(p_reference);
 IF criteria#>>'{offer,state}' IS DISTINCT FROM 'ready' OR (app.compute_split(i.total_cents,500,r.commission_bp)).driver_cents<=0 OR
 NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(criteria->'items','[]'::jsonb)) item WHERE item->>'offer_target'=i.driver_id::text) THEN RETURN 'ineligible'; END IF;
 IF v.admin_checked_at IS NOT NULL THEN RETURN 'checked'; END IF;
 UPDATE app.network_quote_reviews SET admin_checked_at=now(),admin_id=app.current_user_id() WHERE round_id=r.id;
 INSERT INTO app.notifications(recipient_id,kind,title,body,link)
 VALUES(b.owner_driver_id,'account_update','Contrôle de la proposition effectué','Le contrôle interne du choix de la demande '||b.reference||' est terminé. Aucune course n’est attribuée.','/espace/courses/'||b.id);
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
 VALUES(app.current_user_id(),'network.preference_checked','bookings',b.id,jsonb_build_object('round_id',r.id,'invite_id',i.id));
 RETURN 'checked';
END $$;

-- Couvre les voies d'offre manuelles et administratives, pas seulement les boutons web.
-- Lever le verrou seulement à la conversion contrôlée ou à la péremption de la comparaison.
CREATE FUNCTION app.guard_selected_quote_share() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
 PERFORM 1 FROM app.bookings WHERE id=NEW.booking_id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM app.network_quote_rounds r JOIN app.network_quote_publications p ON p.round_id=r.id
  WHERE r.booking_id=NEW.booking_id AND p.selected_id IS NOT NULL AND app.network_quote_round_status(r)='open') THEN
  RAISE EXCEPTION 'Une préférence réseau active doit être validée avant de partager' USING ERRCODE='P0001';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER network_selected_quote_share_guard BEFORE INSERT ON app.shares FOR EACH ROW EXECUTE FUNCTION app.guard_selected_quote_share();
REVOKE ALL ON FUNCTION app.guard_selected_quote_share() FROM PUBLIC,app_user;
REVOKE ALL ON FUNCTION app.network_quote_review(text),app.review_selected_network_quote(text,uuid,integer),app.admin_check_selected_network_quote(text,uuid,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.network_quote_review(text),app.review_selected_network_quote(text,uuid,integer),app.admin_check_selected_network_quote(text,uuid,integer) TO app_user;
COMMIT;
