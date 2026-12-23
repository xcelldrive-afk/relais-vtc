-- Accord explicite, puis offre interne au seul chauffeur sélectionné.
-- Limité au montant déjà figé : aucun amendement de price_version_id.
BEGIN;
CREATE TABLE app.network_quote_finalizations(
 round_id uuid PRIMARY KEY REFERENCES app.network_quote_reviews(round_id) ON DELETE CASCADE,
 invite_id uuid NOT NULL REFERENCES app.network_quote_invites(id),
 total_cents integer NOT NULL CHECK(total_cents BETWEEN 100 AND 1000000),
 consented_at timestamptz NOT NULL DEFAULT now(),
 share_id uuid UNIQUE REFERENCES app.shares(id),
 sent_at timestamptz,
 CHECK((share_id IS NULL)=(sent_at IS NULL))
);
ALTER TABLE app.network_quote_finalizations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.network_quote_finalizations FROM PUBLIC,app_user;

CREATE FUNCTION app.passenger_confirm_network_quote(p_reference text,p_invite uuid,p_expected_cents integer) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE b app.bookings; r app.network_quote_rounds; i app.network_quote_invites; v app.network_quote_reviews; f app.network_quote_finalizations; amount bigint;
BEGIN
 IF p_reference IS NULL OR p_reference !~ '^RV-[0-9]{4}-[0-9]{6}$' OR p_invite IS NULL OR p_expected_cents IS NULL OR p_expected_cents NOT BETWEEN 100 AND 1000000 THEN RETURN 'unavailable'; END IF;
 SELECT bk.* INTO b FROM app.bookings bk JOIN app.passenger_booking_accounts pa ON pa.booking_id=bk.id
 WHERE bk.reference=p_reference AND pa.passenger_user_id=app.current_user_id() FOR UPDATE OF bk;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT inv.* INTO i FROM app.network_quote_invites inv JOIN app.network_quote_publications p ON p.round_id=inv.round_id AND p.selected_id=inv.id
 JOIN app.network_quote_rounds rq ON rq.id=inv.round_id AND rq.booking_id=b.id WHERE inv.id=p_invite AND inv.total_cents=p_expected_cents;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT * INTO r FROM app.network_quote_rounds WHERE id=i.round_id;
 SELECT * INTO v FROM app.network_quote_reviews WHERE round_id=r.id AND invite_id=i.id AND total_cents=i.total_cents AND admin_checked_at IS NOT NULL;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT * INTO f FROM app.network_quote_finalizations WHERE round_id=r.id AND invite_id=i.id AND total_cents=i.total_cents;
 IF FOUND THEN RETURN 'saved'; END IF;
 IF app.network_quote_round_status(r)<>'open' OR r.expires_at<=clock_timestamp() OR NOT app.is_verified_driver(i.driver_id) THEN RETURN 'unavailable'; END IF;
 SELECT total_cents INTO amount FROM app.price_versions WHERE id=b.price_version_id AND booking_id=b.id;
 IF amount IS DISTINCT FROM i.total_cents::bigint THEN RETURN 'price_changed'; END IF;
 INSERT INTO app.network_quote_finalizations(round_id,invite_id,total_cents) VALUES(r.id,i.id,i.total_cents);
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
 VALUES(app.current_user_id(),'network.final_quote_consent','bookings',b.id,jsonb_build_object('round_id',r.id,'invite_id',i.id,'total_cents',i.total_cents));
 INSERT INTO app.notifications(recipient_id,kind,title,body,link)
 VALUES(b.owner_driver_id,'account_update','Accord sur le devis réseau','Le passager a donné son accord sur le devis de la demande '||b.reference||'. L’offre au chauffeur reste à envoyer.','/espace/courses/'||b.id);
 RETURN 'saved';
END $$;

CREATE FUNCTION app.admin_send_selected_network_offer(p_reference text,p_invite uuid,p_expected_cents integer) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE b app.bookings; r app.network_quote_rounds; i app.network_quote_invites; f app.network_quote_finalizations; criteria jsonb; amount bigint; net bigint; deadline timestamptz; offered_id uuid;
BEGIN
 IF NOT app.is_admin() OR p_reference IS NULL OR p_reference !~ '^RV-[0-9]{4}-[0-9]{6}$' OR p_invite IS NULL OR p_expected_cents IS NULL OR p_expected_cents NOT BETWEEN 100 AND 1000000 THEN RETURN 'unavailable'; END IF;
 SELECT * INTO b FROM app.bookings WHERE reference=p_reference FOR UPDATE;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT inv.* INTO i FROM app.network_quote_invites inv JOIN app.network_quote_publications p ON p.round_id=inv.round_id AND p.selected_id=inv.id
 JOIN app.network_quote_rounds rq ON rq.id=inv.round_id AND rq.booking_id=b.id WHERE inv.id=p_invite AND inv.total_cents=p_expected_cents;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT * INTO r FROM app.network_quote_rounds WHERE id=i.round_id;
 SELECT * INTO f FROM app.network_quote_finalizations WHERE round_id=r.id AND invite_id=i.id AND total_cents=i.total_cents;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 IF f.share_id IS NOT NULL THEN RETURN 'sent'; END IF; -- rejeu sans nouvelle offre
 IF app.network_quote_round_status(r)<>'open' OR r.expires_at<=clock_timestamp() OR b.pickup_at<=clock_timestamp()+interval '1 hour' THEN RETURN 'unavailable'; END IF;
 IF NOT EXISTS(SELECT 1 FROM app.network_quote_reviews WHERE round_id=r.id AND invite_id=i.id AND total_cents=i.total_cents AND admin_checked_at IS NOT NULL) THEN RETURN 'unavailable'; END IF;
 SELECT total_cents INTO amount FROM app.price_versions WHERE id=b.price_version_id AND booking_id=b.id;
 IF amount IS DISTINCT FROM i.total_cents::bigint THEN RETURN 'price_changed'; END IF;
 criteria:=app.admin_dispatch_agenda(p_reference);
 net:=(app.compute_split(amount,500,r.commission_bp)).driver_cents;
 IF criteria#>>'{offer,state}' IS DISTINCT FROM 'ready' OR net<=0 OR
  (criteria#>>'{offer,commission_bp}')::integer IS DISTINCT FROM r.commission_bp OR
  (criteria#>>'{offer,net_cents}')::bigint IS DISTINCT FROM net OR
  NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(criteria->'items','[]'::jsonb)) item WHERE item->>'offer_target'=i.driver_id::text) THEN RETURN 'ineligible'; END IF;
 deadline:=least(r.expires_at,b.pickup_at-interval '1 hour',clock_timestamp()+interval '30 minutes');
 IF deadline<=clock_timestamp() THEN RETURN 'unavailable'; END IF;
 -- Le verrou de réservation couvre le contrôle, la clôture du tour et l'insertion.
 -- Le partage unique est créé au prix historique exact, sans étendre sa validité.
 -- Une exception SQL annule la clôture autant que l'insertion (aucun demi-état).
 UPDATE app.network_quote_rounds SET closed_at=clock_timestamp() WHERE id=r.id;
 INSERT INTO app.shares(booking_id,from_driver_id,to_driver_id,commission_bp,expires_at)
 VALUES(b.id,b.owner_driver_id,i.driver_id,r.commission_bp,deadline) RETURNING id INTO offered_id;
 UPDATE app.network_quote_finalizations SET share_id=offered_id,sent_at=clock_timestamp() WHERE round_id=r.id;
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
 VALUES(app.current_user_id(),'dispatch.offer_created','shares',offered_id,jsonb_build_object('booking_id',b.id,'driver_id',i.driver_id,'commission_bp',r.commission_bp,'round_id',r.id,'invite_id',i.id));
 RETURN 'sent';
END $$;

-- Conserver le suivi du choix après clôture du tour par la conversion.
CREATE OR REPLACE FUNCTION app.network_quote_review(p_reference text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT jsonb_build_object('invite_id',i.id,'company',d.company_name,'total_cents',i.total_cents,
  'owner_reviewed_at',v.owner_reviewed_at,'admin_checked_at',v.admin_checked_at,'consented_at',f.consented_at,
  'offer_expires_at',s.expires_at,
  'can_finalize',coalesce(app.network_quote_round_status(r)='open' AND app.is_verified_driver(i.driver_id) AND v.admin_checked_at IS NOT NULL AND pv.total_cents=i.total_cents::bigint AND f.share_id IS NULL,false),
  'state',CASE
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
 FROM app.bookings b JOIN app.price_versions pv ON pv.id=b.price_version_id
 JOIN LATERAL(SELECT rq.* FROM app.network_quote_rounds rq WHERE rq.booking_id=b.id ORDER BY (rq.closed_at IS NULL) DESC,rq.created_at DESC,rq.id DESC LIMIT 1) r ON true
 JOIN app.network_quote_publications p ON p.round_id=r.id
 JOIN app.network_quote_invites i ON i.id=p.selected_id AND i.round_id=r.id
 JOIN app.drivers d ON d.id=i.driver_id
 LEFT JOIN app.network_quote_reviews v ON v.round_id=r.id
 LEFT JOIN app.network_quote_finalizations f ON f.round_id=r.id
 LEFT JOIN app.shares s ON s.id=f.share_id
 WHERE b.reference=p_reference AND (b.owner_driver_id=app.current_user_id() OR app.is_admin() OR EXISTS(
   SELECT 1 FROM app.passenger_booking_accounts pa WHERE pa.booking_id=b.id AND pa.passenger_user_id=app.current_user_id()))
$$;
-- Un accord porte sur une cible exacte. Même après expiration, une nouvelle comparaison
-- est nécessaire avant une substitution ; seul le partage atomique ci-dessus est autorisé.
CREATE OR REPLACE FUNCTION app.guard_selected_quote_share() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE r app.network_quote_rounds; f app.network_quote_finalizations; i app.network_quote_invites;
BEGIN
 PERFORM 1 FROM app.bookings WHERE id=NEW.booking_id FOR UPDATE;
 SELECT * INTO r FROM app.network_quote_rounds WHERE booking_id=NEW.booking_id
 ORDER BY (closed_at IS NULL) DESC,created_at DESC,id DESC LIMIT 1;
 IF NOT FOUND THEN RETURN NEW; END IF;
 IF EXISTS(SELECT 1 FROM app.network_quote_publications p WHERE p.round_id=r.id AND p.selected_id IS NOT NULL)
    AND app.network_quote_round_status(r)='open' THEN
  RAISE EXCEPTION 'Une préférence réseau active doit être validée avant de partager' USING ERRCODE='P0001';
 END IF;
 SELECT * INTO f FROM app.network_quote_finalizations WHERE round_id=r.id;
 IF NOT FOUND AND EXISTS(SELECT 1 FROM app.network_quote_finalizations prior JOIN app.network_quote_rounds pr ON pr.id=prior.round_id WHERE pr.booking_id=NEW.booking_id) THEN
  RAISE EXCEPTION 'Un nouveau choix accepté est nécessaire avant une autre offre' USING ERRCODE='P0001';
 END IF;
 IF FOUND THEN
  SELECT * INTO i FROM app.network_quote_invites WHERE id=f.invite_id AND round_id=r.id;
  IF NOT FOUND OR f.share_id IS NOT NULL OR r.closed_at IS NULL OR r.expires_at<=clock_timestamp() OR
     NEW.to_driver_id IS DISTINCT FROM i.driver_id OR NEW.commission_bp IS DISTINCT FROM r.commission_bp OR
     NEW.expires_at>r.expires_at OR NEW.expires_at<=clock_timestamp() OR
     NOT EXISTS(SELECT 1 FROM app.bookings b JOIN app.price_versions pv ON pv.id=b.price_version_id AND pv.booking_id=b.id
       WHERE b.id=NEW.booking_id AND pv.total_cents=f.total_cents::bigint) THEN
   RAISE EXCEPTION 'Un nouveau tour est nécessaire après cet accord réseau' USING ERRCODE='P0001';
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION app.network_quote_comparison(p_reference text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT jsonb_build_object('state',coalesce(app.network_quote_round_status(r),'none'),
   'round_id',r.id,'expires_at',r.expires_at,'commission_bp',r.commission_bp,
   'has_final_consent',EXISTS(SELECT 1 FROM app.network_quote_finalizations f JOIN app.network_quote_rounds old ON old.id=f.round_id WHERE old.booking_id=b.id),
   'items',coalesce((SELECT jsonb_agg(jsonb_build_object('company',d.company_name,'answered_at',i.answered_at,
      'total_cents',i.total_cents,'net_cents',CASE WHEN i.total_cents IS NOT NULL THEN (app.compute_split(i.total_cents,500,r.commission_bp)).driver_cents END)
      ORDER BY i.total_cents NULLS LAST,d.company_name,i.id)
     FROM app.network_quote_invites i JOIN app.drivers d ON d.id=i.driver_id WHERE i.round_id=r.id),'[]'::jsonb))
 FROM app.bookings b JOIN app.booking_network_preferences n ON n.booking_id=b.id
 LEFT JOIN LATERAL(SELECT rq.* FROM app.network_quote_rounds rq WHERE rq.booking_id=b.id ORDER BY (rq.closed_at IS NULL) DESC,rq.created_at DESC,rq.id DESC LIMIT 1) r ON true
 WHERE b.reference=p_reference AND (b.owner_driver_id=app.current_user_id() OR app.is_admin())
$$;
REVOKE ALL ON FUNCTION app.passenger_confirm_network_quote(text,uuid,integer),app.admin_send_selected_network_offer(text,uuid,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.passenger_confirm_network_quote(text,uuid,integer),app.admin_send_selected_network_offer(text,uuid,integer) TO app_user;
COMMIT;
