-- Conversion atomique du devis réseau différent : un seul nouveau dossier, une seule offre ciblée.
-- L'ancien prix et les traces restent intacts ; aucun paiement ou engagement réel automatique.
BEGIN;
-- Sceller les informations de trajet et de contact au moment de l'accord,
-- sans dupliquer les coordonnées privées dans la table de consentement.
ALTER TABLE app.network_quote_reprice_consents ADD COLUMN agreement_fingerprint bytea;
CREATE FUNCTION app.network_reprice_fingerprint(p_booking uuid) RETURNS bytea
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT public.digest(jsonb_build_object('snapshot',app.network_quote_snapshot(b.id),'client_id',b.client_id,
  'driver_notes',b.driver_notes,'client_message',b.client_message,'passenger',bp.full_name,'phone',bp.phone,
  'passenger_user_id',pa.passenger_user_id)::text,'sha256')
 FROM app.bookings b JOIN app.booking_passengers bp ON bp.booking_id=b.id
 JOIN app.passenger_booking_accounts pa ON pa.booking_id=b.id WHERE b.id=p_booking
$$;
CREATE FUNCTION app.capture_reprice_fingerprint() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
 SELECT app.network_reprice_fingerprint(r.booking_id) INTO NEW.agreement_fingerprint FROM app.network_quote_rounds r WHERE r.id=NEW.round_id;
 IF NEW.agreement_fingerprint IS NULL THEN RAISE EXCEPTION 'Dossier incomplet pour le nouveau devis' USING ERRCODE='P0001'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER network_reprice_fingerprint BEFORE INSERT ON app.network_quote_reprice_consents FOR EACH ROW EXECUTE FUNCTION app.capture_reprice_fingerprint();
-- Un accord antérieur à cette migration sans empreinte doit être renouvelé dans un nouveau tour.
REVOKE ALL ON FUNCTION app.network_reprice_fingerprint(uuid),app.capture_reprice_fingerprint() FROM PUBLIC,app_user;

CREATE TABLE app.network_quote_replacements(
 round_id uuid PRIMARY KEY REFERENCES app.network_quote_reprice_consents(round_id),
 original_booking_id uuid NOT NULL UNIQUE REFERENCES app.bookings(id),
 replacement_booking_id uuid NOT NULL UNIQUE REFERENCES app.bookings(id),
 share_id uuid NOT NULL UNIQUE REFERENCES app.shares(id) DEFERRABLE INITIALLY DEFERRED,
 converted_by uuid NOT NULL,
 converted_at timestamptz NOT NULL DEFAULT now(),
 CHECK(original_booking_id<>replacement_booking_id)
);
ALTER TABLE app.network_quote_replacements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.network_quote_replacements FROM PUBLIC,app_user;

-- Une course de remplacement ne peut être envoyée hors de l'offre exacte.
-- Après expiration, il faut un nouveau tour et un nouvel accord du passager.
CREATE FUNCTION app.guard_replacement_share() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE x app.network_quote_replacements; r app.network_quote_rounds; i app.network_quote_invites;
BEGIN
 PERFORM 1 FROM app.bookings WHERE id=NEW.booking_id FOR UPDATE;
 SELECT * INTO x FROM app.network_quote_replacements WHERE replacement_booking_id=NEW.booking_id;
 IF NOT FOUND THEN RETURN NEW; END IF;
 IF NEW.id=x.share_id AND NOT EXISTS(SELECT 1 FROM app.shares WHERE id=x.share_id) THEN
  SELECT * INTO r FROM app.network_quote_rounds WHERE id=x.round_id;
  SELECT inv.* INTO i FROM app.network_quote_invites inv JOIN app.network_quote_reprice_consents c ON c.invite_id=inv.id AND c.round_id=r.id;
  IF FOUND AND r.closed_at IS NOT NULL AND r.expires_at>clock_timestamp() AND NEW.to_driver_id=i.driver_id
    AND NEW.commission_bp=r.commission_bp AND NEW.expires_at<=r.expires_at AND NEW.expires_at>clock_timestamp()
    AND EXISTS(SELECT 1 FROM app.bookings b JOIN app.price_versions pv ON pv.id=b.price_version_id AND pv.booking_id=b.id WHERE b.id=NEW.booking_id AND pv.total_cents=i.total_cents)
  THEN RETURN NEW; END IF;
 END IF;
 -- Le garde 0061 vérifie ensuite la cible, la commission et le montant de ce nouveau tour.
 IF EXISTS(SELECT 1 FROM app.network_quote_finalizations f JOIN app.network_quote_rounds r2 ON r2.id=f.round_id
  WHERE r2.booking_id=NEW.booking_id AND r2.id=(SELECT id FROM app.network_quote_rounds WHERE booking_id=NEW.booking_id ORDER BY (closed_at IS NULL) DESC,created_at DESC,id DESC LIMIT 1))
 THEN RETURN NEW; END IF;
 RAISE EXCEPTION 'Une nouvelle validation passager est nécessaire pour remplacer cette offre' USING ERRCODE='P0001';
END $$;
CREATE TRIGGER network_replacement_share_guard BEFORE INSERT ON app.shares FOR EACH ROW EXECUTE FUNCTION app.guard_replacement_share();

CREATE FUNCTION app.admin_replace_network_reprice(p_reference text,p_invite uuid,p_previous_cents bigint,p_new_cents integer)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE b app.bookings; r app.network_quote_rounds; i app.network_quote_invites; c app.network_quote_reprice_consents;
 pv app.price_versions; x app.network_quote_replacements; criteria jsonb; new_net bigint;
 new_id uuid:=gen_random_uuid(); new_price uuid:=gen_random_uuid(); new_offer uuid:=gen_random_uuid(); new_ref text;
 deadline timestamptz;
BEGIN
 IF NOT app.is_admin() OR p_reference IS NULL OR p_reference !~ '^RV-[0-9]{4}-[0-9]{6}$' OR p_invite IS NULL
 OR p_previous_cents IS NULL OR p_previous_cents<=0 OR p_new_cents IS NULL OR p_new_cents NOT BETWEEN 100 AND 1000000 OR p_previous_cents=p_new_cents THEN RETURN 'unavailable'; END IF;
 SELECT * INTO b FROM app.bookings WHERE reference=p_reference FOR UPDATE;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT inv.* INTO i FROM app.network_quote_invites inv JOIN app.network_quote_publications p ON p.round_id=inv.round_id AND p.selected_id=inv.id
 JOIN app.network_quote_rounds rq ON rq.id=inv.round_id AND rq.booking_id=b.id WHERE inv.id=p_invite AND inv.total_cents=p_new_cents;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT * INTO r FROM app.network_quote_rounds WHERE id=i.round_id;
 SELECT * INTO c FROM app.network_quote_reprice_consents WHERE round_id=r.id AND invite_id=i.id
  AND original_price_id=b.price_version_id AND original_cents=p_previous_cents AND new_cents=p_new_cents;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT * INTO x FROM app.network_quote_replacements WHERE original_booking_id=b.id;
 IF FOUND THEN
  IF x.round_id=r.id THEN RETURN 'sent'; END IF;
  RETURN 'unavailable';
 END IF;
 SELECT * INTO pv FROM app.price_versions WHERE id=b.price_version_id AND booking_id=b.id AND total_cents=p_previous_cents;
 IF NOT FOUND OR NOT app.network_reprice_eligible(b.id) OR app.network_quote_round_status(r)<>'open'
 OR c.agreement_fingerprint IS NULL OR c.agreement_fingerprint IS DISTINCT FROM app.network_reprice_fingerprint(b.id)
 OR r.expires_at<=clock_timestamp() OR NOT app.is_verified_driver(i.driver_id)
 OR NOT EXISTS(SELECT 1 FROM app.passenger_booking_accounts pa WHERE pa.booking_id=b.id AND pa.passenger_user_id=c.passenger_user_id)
 OR NOT EXISTS(SELECT 1 FROM app.network_quote_reviews v WHERE v.round_id=r.id AND v.invite_id=i.id AND v.total_cents=i.total_cents AND v.admin_checked_at IS NOT NULL)
 OR EXISTS(SELECT 1 FROM app.network_quote_finalizations WHERE round_id=r.id)
 OR NOT EXISTS(SELECT 1 FROM app.booking_passengers bp WHERE bp.booking_id=b.id)
 THEN RETURN 'unavailable'; END IF;
 criteria:=app.admin_dispatch_agenda(p_reference);
 new_net:=(app.compute_split(p_new_cents,500,r.commission_bp)).driver_cents;
 IF criteria#>>'{offer,state}' IS DISTINCT FROM 'ready' OR new_net<=0
 OR (criteria#>>'{offer,commission_bp}')::integer IS DISTINCT FROM r.commission_bp
 OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(criteria->'items','[]'::jsonb)) item WHERE item->>'offer_target'=i.driver_id::text)
 THEN RETURN 'ineligible'; END IF;
 deadline:=least(r.expires_at,b.pickup_at-interval '1 hour',clock_timestamp()+interval '30 min');
 IF deadline<=clock_timestamp() THEN RETURN 'unavailable'; END IF;

 -- Toutes les opérations restent dans la même transaction, sous verrou du dossier initial.
 -- Le nouveau prix est une version distincte ; le jeton et la référence sont neufs.
 INSERT INTO app.bookings(id,owner_driver_id,client_id,source,status,pickup_address,pickup_point,dropoff_address,dropoff_point,pickup_at,
  passengers,luggage,vehicle_category,driver_notes,client_message,channel)
 VALUES(new_id,b.owner_driver_id,b.client_id,b.source,'draft',b.pickup_address,b.pickup_point,b.dropoff_address,b.dropoff_point,b.pickup_at,
  b.passengers,b.luggage,b.vehicle_category,b.driver_notes,b.client_message,b.channel) RETURNING reference INTO new_ref;
 INSERT INTO app.booking_passengers(booking_id,full_name,phone)
 SELECT new_id,full_name,phone FROM app.booking_passengers WHERE booking_id=b.id;
 INSERT INTO app.booking_options(booking_id,kind,quantity) SELECT new_id,kind,quantity FROM app.booking_options WHERE booking_id=b.id;
 INSERT INTO app.passenger_booking_accounts(booking_id,passenger_user_id) VALUES(new_id,c.passenger_user_id);
 INSERT INTO app.booking_network_preferences(booking_id) VALUES(new_id);
 INSERT INTO app.booking_dispatch_commission_choices(booking_id,commission_bp) VALUES(new_id,r.commission_bp);
 INSERT INTO app.price_versions(id,booking_id,total_cents,distance_m,duration_s,breakdown,created_by)
 VALUES(new_price,new_id,p_new_cents,pv.distance_m,pv.duration_s,jsonb_build_object('source','network_quote','lines',jsonb_build_array(jsonb_build_object('label','Devis réseau accepté','cents',p_new_cents))),app.current_user_id());
 UPDATE app.bookings SET price_version_id=new_price,status='confirmed' WHERE id=new_id;
 -- Vérifier également l'éligibilité sur le dossier et prix effectivement créés.
 criteria:=app.admin_dispatch_agenda(new_ref);
 IF criteria#>>'{offer,state}' IS DISTINCT FROM 'ready'
 OR (criteria#>>'{offer,net_cents}')::bigint IS DISTINCT FROM new_net
 OR (criteria#>>'{offer,commission_bp}')::integer IS DISTINCT FROM r.commission_bp
 OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(criteria->'items','[]'::jsonb)) item WHERE item->>'offer_target'=i.driver_id::text)
 THEN RAISE EXCEPTION 'Le nouveau dossier ne remplit plus les critères' USING ERRCODE='P0001'; END IF;
 UPDATE app.quotes SET revoked_at=clock_timestamp() WHERE booking_id=b.id AND accepted_at IS NULL AND revoked_at IS NULL;
 UPDATE app.network_quote_rounds SET closed_at=clock_timestamp() WHERE id=r.id;
 UPDATE app.bookings SET status='cancelled' WHERE id=b.id;
 INSERT INTO app.network_quote_replacements(round_id,original_booking_id,replacement_booking_id,share_id,converted_by)
 VALUES(r.id,b.id,new_id,new_offer,app.current_user_id());
 INSERT INTO app.shares(id,booking_id,from_driver_id,to_driver_id,commission_bp,expires_at)
 VALUES(new_offer,new_id,b.owner_driver_id,i.driver_id,r.commission_bp,deadline);
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
 VALUES(app.current_user_id(),'network.booking_replaced','bookings',b.id,jsonb_build_object('replacement_booking_id',new_id,'round_id',r.id,'previous_cents',p_previous_cents,'new_cents',p_new_cents)),
 (app.current_user_id(),'dispatch.offer_created','shares',new_offer,jsonb_build_object('booking_id',new_id,'driver_id',i.driver_id,'commission_bp',r.commission_bp,'round_id',r.id,'invite_id',i.id));
 INSERT INTO app.notifications(recipient_id,kind,title,body,link)
 VALUES(b.owner_driver_id,'account_update','Dossier réseau remplacé','La demande '||b.reference||' est remplacée par '||new_ref||'. Attendez l’acceptation du chauffeur.','/espace/courses/'||new_id);
 RETURN 'sent';
END $$;

CREATE OR REPLACE FUNCTION app.network_quote_review(p_reference text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT jsonb_build_object('invite_id',i.id,'company',d.company_name,'total_cents',i.total_cents,
  'owner_reviewed_at',v.owner_reviewed_at,'admin_checked_at',v.admin_checked_at,'consented_at',f.consented_at,
  'offer_expires_at',coalesce(rs.expires_at,s.expires_at),
  'can_finalize',coalesce(app.network_quote_round_status(r)='open' AND app.is_verified_driver(i.driver_id) AND v.admin_checked_at IS NOT NULL AND pv.total_cents=i.total_cents::bigint AND f.share_id IS NULL,false),
  'state',CASE
     WHEN x.share_id IS NOT NULL THEN CASE
      WHEN rs.status='accepted' AND nb.assigned_driver_id=i.driver_id AND rs.accepted_by=i.driver_id AND nb.status NOT IN ('cancelled','no_show') THEN 'offer_accepted'
      WHEN rs.status='offered' AND rs.expires_at>now() AND nb.status='confirmed' THEN 'offer_pending'
      ELSE 'offer_closed' END
     WHEN f.share_id IS NOT NULL THEN CASE
      WHEN s.status='accepted' AND b.assigned_driver_id=i.driver_id AND s.accepted_by=i.driver_id AND b.status NOT IN ('cancelled','no_show') THEN 'offer_accepted'
      WHEN s.status='offered' AND s.expires_at>now() AND b.status='confirmed' THEN 'offer_pending'
      ELSE 'offer_closed' END
     WHEN app.network_quote_round_status(r)<>'open' OR NOT app.is_verified_driver(i.driver_id) THEN 'stale'
     WHEN f.consented_at IS NOT NULL THEN 'consented'
     WHEN v.admin_checked_at IS NOT NULL THEN 'checked'
     WHEN v.owner_reviewed_at IS NOT NULL THEN 'awaiting_admin' ELSE 'awaiting_owner' END)
  || CASE WHEN b.owner_driver_id=app.current_user_id() OR app.is_admin()
    THEN jsonb_build_object('price_changed',pv.total_cents IS DISTINCT FROM i.total_cents::bigint,'current_cents',pv.total_cents) ELSE '{}'::jsonb END
  || CASE WHEN pv.total_cents IS DISTINCT FROM i.total_cents::bigint AND v.admin_checked_at IS NOT NULL
    THEN jsonb_build_object('reprice',jsonb_build_object('previous_cents',pv.total_cents,'new_cents',i.total_cents,'consented_at',rp.consented_at,
      'replacement_reference',nb.reference,
      'state',CASE WHEN x.share_id IS NOT NULL THEN 'replaced' WHEN app.network_quote_round_status(r)<>'open' OR NOT app.is_verified_driver(i.driver_id) THEN 'stale'
       WHEN NOT app.network_reprice_eligible(b.id) THEN 'blocked'
       WHEN rp.consented_at IS NOT NULL AND (rp.agreement_fingerprint IS NULL OR rp.agreement_fingerprint IS DISTINCT FROM app.network_reprice_fingerprint(b.id)) THEN 'stale'
       WHEN rp.consented_at IS NOT NULL THEN 'consented' ELSE 'ready' END))
    ELSE '{}'::jsonb END
 FROM app.bookings b JOIN app.price_versions pv ON pv.id=b.price_version_id
 JOIN LATERAL(SELECT rq.* FROM app.network_quote_rounds rq WHERE rq.booking_id=b.id ORDER BY (rq.closed_at IS NULL) DESC,rq.created_at DESC,rq.id DESC LIMIT 1) r ON true
 JOIN app.network_quote_publications p ON p.round_id=r.id
 JOIN app.network_quote_invites i ON i.id=p.selected_id AND i.round_id=r.id
 JOIN app.drivers d ON d.id=i.driver_id
 LEFT JOIN app.network_quote_reviews v ON v.round_id=r.id
 LEFT JOIN app.network_quote_finalizations f ON f.round_id=r.id
 LEFT JOIN app.shares s ON s.id=f.share_id
 LEFT JOIN app.network_quote_reprice_consents rp ON rp.round_id=r.id AND rp.invite_id=i.id
 LEFT JOIN app.network_quote_replacements x ON x.round_id=r.id
 LEFT JOIN app.bookings nb ON nb.id=x.replacement_booking_id
 LEFT JOIN app.shares rs ON rs.id=x.share_id
 WHERE b.reference=p_reference AND (b.owner_driver_id=app.current_user_id() OR app.is_admin() OR EXISTS(
   SELECT 1 FROM app.passenger_booking_accounts pa WHERE pa.booking_id=b.id AND pa.passenger_user_id=app.current_user_id()))
$$;


CREATE OR REPLACE FUNCTION app.network_quote_comparison(p_reference text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT jsonb_build_object('state',coalesce(app.network_quote_round_status(r),'none'),
   'round_id',r.id,'expires_at',r.expires_at,'commission_bp',r.commission_bp,
   'has_final_consent',EXISTS(SELECT 1 FROM app.network_quote_finalizations f JOIN app.network_quote_rounds old ON old.id=f.round_id WHERE old.booking_id=b.id)
     OR EXISTS(SELECT 1 FROM app.network_quote_reprice_consents c JOIN app.network_quote_rounds old ON old.id=c.round_id WHERE old.booking_id=b.id)
     OR EXISTS(SELECT 1 FROM app.network_quote_replacements x WHERE x.replacement_booking_id=b.id),
   'items',coalesce((SELECT jsonb_agg(jsonb_build_object('company',d.company_name,'answered_at',i.answered_at,
      'total_cents',i.total_cents,'net_cents',CASE WHEN i.total_cents IS NOT NULL THEN (app.compute_split(i.total_cents,500,r.commission_bp)).driver_cents END)
      ORDER BY i.total_cents NULLS LAST,d.company_name,i.id)
     FROM app.network_quote_invites i JOIN app.drivers d ON d.id=i.driver_id WHERE i.round_id=r.id),'[]'::jsonb))
 FROM app.bookings b JOIN app.booking_network_preferences n ON n.booking_id=b.id
 LEFT JOIN LATERAL(SELECT rq.* FROM app.network_quote_rounds rq WHERE rq.booking_id=b.id ORDER BY (rq.closed_at IS NULL) DESC,rq.created_at DESC,rq.id DESC LIMIT 1) r ON true
 WHERE b.reference=p_reference AND (b.owner_driver_id=app.current_user_id() OR app.is_admin())
$$;

CREATE OR REPLACE FUNCTION app.passenger_own_bookings(p_view text DEFAULT 'upcoming',p_page int DEFAULT 1)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
  IF app.current_user_id() IS NULL THEN RAISE EXCEPTION 'Accès interdit' USING ERRCODE='42501'; END IF;
  IF p_view IS NULL OR p_view NOT IN ('upcoming','past') OR p_page IS NULL OR p_page NOT BETWEEN 1 AND 9999 THEN
    RAISE EXCEPTION 'Vue invalide' USING ERRCODE='22023';
  END IF;
  RETURN (
    WITH mine AS MATERIALIZED (
      SELECT b.id,b.reference,b.pickup_at,b.status,b.pickup_address AS pickup,b.dropoff_address AS dropoff,
        d.company_name AS company,b.tracking_token,nb.reference AS replacement_reference,
        EXISTS(SELECT 1 FROM app.booking_network_preferences n WHERE n.booking_id=b.id) AS network_requested,
        (b.status='confirmed' AND b.assigned_driver_id IS NULL AND EXISTS(SELECT 1 FROM app.booking_network_preferences n WHERE n.booking_id=b.id)) AS network_pending,
        CASE WHEN b.status IN ('en_route','arrived','on_board') OR
          (b.pickup_at>=now() AND b.status IN ('draft','quoted','confirmed','accepted')) THEN 'upcoming' ELSE 'past' END AS phase
      FROM app.passenger_booking_accounts pa JOIN app.bookings b ON b.id=pa.booking_id
      JOIN app.drivers d ON d.id=b.owner_driver_id
      LEFT JOIN app.network_quote_replacements x ON x.original_booking_id=b.id
      LEFT JOIN app.bookings nb ON nb.id=x.replacement_booking_id AND EXISTS(SELECT 1 FROM app.passenger_booking_accounts npa WHERE npa.booking_id=nb.id AND npa.passenger_user_id=pa.passenger_user_id) WHERE pa.passenger_user_id=app.current_user_id()
    ), selected AS (
      SELECT * FROM mine WHERE phase=p_view
      ORDER BY CASE WHEN p_view='upcoming' THEN pickup_at END ASC,pickup_at DESC,id LIMIT 30 OFFSET (p_page-1)*30
    )
    SELECT jsonb_build_object(
      'counts',(SELECT jsonb_build_object('upcoming',count(*) FILTER(WHERE phase='upcoming'),'past',count(*) FILTER(WHERE phase='past')) FROM mine),
      'items',coalesce((SELECT jsonb_agg(jsonb_build_object('reference',reference,'pickup_at',pickup_at,'status',status,'pickup',pickup,'dropoff',dropoff,
        'company',company,'tracking_token',tracking_token,'network_requested',network_requested,'network_pending',network_pending,'replacement_reference',replacement_reference) ORDER BY CASE WHEN p_view='upcoming' THEN pickup_at END ASC,pickup_at DESC,id) FROM selected),'[]'::jsonb)
    )
  );
END $$;

REVOKE ALL ON FUNCTION app.guard_replacement_share() FROM PUBLIC,app_user;
REVOKE ALL ON FUNCTION app.admin_replace_network_reprice(text,uuid,bigint,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_replace_network_reprice(text,uuid,bigint,integer) TO app_user;
COMMIT;
