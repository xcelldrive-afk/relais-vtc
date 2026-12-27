-- Accord distinct sur un montant différent : conserver le prix historique intact.
-- Aucun remplacement, paiement, document ou partage n'est créé par cet accord.
BEGIN;
CREATE TABLE app.network_quote_reprice_consents(
 round_id uuid PRIMARY KEY REFERENCES app.network_quote_reviews(round_id),
 invite_id uuid NOT NULL REFERENCES app.network_quote_invites(id),
 original_price_id uuid NOT NULL REFERENCES app.price_versions(id),
 original_cents bigint NOT NULL CHECK(original_cents>0),
 new_cents integer NOT NULL CHECK(new_cents BETWEEN 100 AND 1000000),
 passenger_user_id uuid NOT NULL,
 consented_at timestamptz NOT NULL DEFAULT now(),
 CHECK(original_cents<>new_cents)
);
ALTER TABLE app.network_quote_reprice_consents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.network_quote_reprice_consents FROM PUBLIC,app_user;

-- Seuls les dossiers web du réseau, sans engagement financier ni tiers contractuel.
CREATE FUNCTION app.network_reprice_eligible(p_booking uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM app.bookings b
 JOIN app.booking_network_preferences n ON n.booking_id=b.id
 WHERE b.id=p_booking AND b.status='confirmed' AND b.assigned_driver_id IS NULL
 AND b.source IN ('own','public') AND b.channel IN ('page','qr') AND b.partner_id IS NULL
 AND b.platform IS NULL AND b.assistance_company_id IS NULL AND b.pickup_at>now()+interval '1 hour'
 AND NOT EXISTS(SELECT 1 FROM app.shares s WHERE s.booking_id=b.id AND s.status IN ('offered','accepted'))
 AND NOT EXISTS(SELECT 1 FROM app.ledger_transactions l WHERE l.booking_id=b.id)
 AND NOT EXISTS(SELECT 1 FROM app.documents d WHERE d.booking_id=b.id)
 AND NOT EXISTS(SELECT 1 FROM app.quotes q WHERE q.booking_id=b.id AND q.accepted_at IS NOT NULL))
$$;

CREATE FUNCTION app.passenger_consent_network_reprice(p_reference text,p_invite uuid,p_previous_cents bigint,p_new_cents integer)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE b app.bookings; r app.network_quote_rounds; i app.network_quote_invites; pv app.price_versions; existing app.network_quote_reprice_consents;
BEGIN
 IF p_reference IS NULL OR p_reference !~ '^RV-[0-9]{4}-[0-9]{6}$' OR p_invite IS NULL OR
 p_previous_cents IS NULL OR p_previous_cents<=0 OR p_new_cents IS NULL OR p_new_cents NOT BETWEEN 100 AND 1000000
 OR p_previous_cents=p_new_cents THEN RETURN 'unavailable'; END IF;
 SELECT bk.* INTO b FROM app.bookings bk JOIN app.passenger_booking_accounts pa ON pa.booking_id=bk.id
 WHERE bk.reference=p_reference AND pa.passenger_user_id=app.current_user_id() FOR UPDATE OF bk;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT inv.* INTO i FROM app.network_quote_invites inv JOIN app.network_quote_publications p ON p.round_id=inv.round_id AND p.selected_id=inv.id
 JOIN app.network_quote_rounds rq ON rq.id=inv.round_id AND rq.booking_id=b.id
 WHERE inv.id=p_invite AND inv.total_cents=p_new_cents;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT * INTO r FROM app.network_quote_rounds WHERE id=i.round_id;
 SELECT * INTO pv FROM app.price_versions WHERE id=b.price_version_id AND booking_id=b.id AND total_cents=p_previous_cents;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT * INTO existing FROM app.network_quote_reprice_consents WHERE round_id=r.id;
 IF FOUND THEN
  IF existing.invite_id=i.id AND existing.original_price_id=pv.id AND existing.original_cents=p_previous_cents
   AND existing.new_cents=p_new_cents AND existing.passenger_user_id=app.current_user_id() THEN RETURN 'saved'; END IF;
  RETURN 'unavailable';
 END IF;
 IF app.network_quote_round_status(r)<>'open' OR r.expires_at<=clock_timestamp()
 OR NOT app.is_verified_driver(i.driver_id) OR NOT app.network_reprice_eligible(b.id)
 OR NOT EXISTS(SELECT 1 FROM app.network_quote_reviews v WHERE v.round_id=r.id AND v.invite_id=i.id AND v.total_cents=i.total_cents AND v.admin_checked_at IS NOT NULL)
 OR EXISTS(SELECT 1 FROM app.network_quote_finalizations f WHERE f.round_id=r.id)
 THEN RETURN 'unavailable'; END IF;
 INSERT INTO app.network_quote_reprice_consents(round_id,invite_id,original_price_id,original_cents,new_cents,passenger_user_id)
 VALUES(r.id,i.id,pv.id,pv.total_cents,i.total_cents,app.current_user_id());
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
 VALUES(app.current_user_id(),'network.reprice_consent','bookings',b.id,jsonb_build_object('round_id',r.id,'invite_id',i.id,'original_price_id',pv.id,'previous_cents',pv.total_cents,'new_cents',i.total_cents));
 INSERT INTO app.notifications(recipient_id,kind,title,body,link)
 VALUES(b.owner_driver_id,'account_update','Nouveau prix accepté sous réserve','Le passager accepte le nouveau montant de '||b.reference||'. Le dossier initial reste inchangé.','/espace/courses/'||b.id);
 RETURN 'saved';
END $$;

-- Interdire le retour à un partage ordinaire après l'accord, même si le tour a expiré.
-- Un nouveau tour avec un nouvel accord définitif au prix historique reste possible.
CREATE FUNCTION app.guard_reprice_share() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
 PERFORM 1 FROM app.bookings WHERE id=NEW.booking_id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM app.network_quote_reprice_consents c JOIN app.network_quote_rounds r ON r.id=c.round_id WHERE r.booking_id=NEW.booking_id)
 AND NOT EXISTS(SELECT 1 FROM app.network_quote_finalizations f JOIN app.network_quote_rounds r ON r.id=f.round_id
  WHERE r.booking_id=NEW.booking_id AND r.id=(SELECT id FROM app.network_quote_rounds WHERE booking_id=NEW.booking_id ORDER BY (closed_at IS NULL) DESC,created_at DESC,id DESC LIMIT 1))
 THEN RAISE EXCEPTION 'Nouveau devis accepté : une nouvelle validation est nécessaire' USING ERRCODE='P0001'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER network_reprice_share_guard BEFORE INSERT ON app.shares FOR EACH ROW EXECUTE FUNCTION app.guard_reprice_share();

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
  || CASE WHEN pv.total_cents IS DISTINCT FROM i.total_cents::bigint AND v.admin_checked_at IS NOT NULL
    THEN jsonb_build_object('reprice',jsonb_build_object('previous_cents',pv.total_cents,'new_cents',i.total_cents,'consented_at',rp.consented_at,
      'state',CASE WHEN app.network_quote_round_status(r)<>'open' OR NOT app.is_verified_driver(i.driver_id) THEN 'stale'
       WHEN rp.consented_at IS NOT NULL THEN 'consented'
       WHEN app.network_reprice_eligible(b.id) THEN 'ready' ELSE 'blocked' END))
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
 WHERE b.reference=p_reference AND (b.owner_driver_id=app.current_user_id() OR app.is_admin() OR EXISTS(
   SELECT 1 FROM app.passenger_booking_accounts pa WHERE pa.booking_id=b.id AND pa.passenger_user_id=app.current_user_id()))
$$;

CREATE OR REPLACE FUNCTION app.network_quote_comparison(p_reference text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT jsonb_build_object('state',coalesce(app.network_quote_round_status(r),'none'),
   'round_id',r.id,'expires_at',r.expires_at,'commission_bp',r.commission_bp,
   'has_final_consent',EXISTS(SELECT 1 FROM app.network_quote_finalizations f JOIN app.network_quote_rounds old ON old.id=f.round_id WHERE old.booking_id=b.id)
     OR EXISTS(SELECT 1 FROM app.network_quote_reprice_consents c JOIN app.network_quote_rounds old ON old.id=c.round_id WHERE old.booking_id=b.id),
   'items',coalesce((SELECT jsonb_agg(jsonb_build_object('company',d.company_name,'answered_at',i.answered_at,
      'total_cents',i.total_cents,'net_cents',CASE WHEN i.total_cents IS NOT NULL THEN (app.compute_split(i.total_cents,500,r.commission_bp)).driver_cents END)
      ORDER BY i.total_cents NULLS LAST,d.company_name,i.id)
     FROM app.network_quote_invites i JOIN app.drivers d ON d.id=i.driver_id WHERE i.round_id=r.id),'[]'::jsonb))
 FROM app.bookings b JOIN app.booking_network_preferences n ON n.booking_id=b.id
 LEFT JOIN LATERAL(SELECT rq.* FROM app.network_quote_rounds rq WHERE rq.booking_id=b.id ORDER BY (rq.closed_at IS NULL) DESC,rq.created_at DESC,rq.id DESC LIMIT 1) r ON true
 WHERE b.reference=p_reference AND (b.owner_driver_id=app.current_user_id() OR app.is_admin())
$$;
REVOKE ALL ON FUNCTION app.network_reprice_eligible(uuid),app.guard_reprice_share() FROM PUBLIC,app_user;
REVOKE ALL ON FUNCTION app.passenger_consent_network_reprice(text,uuid,bigint,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.passenger_consent_network_reprice(text,uuid,bigint,integer) TO app_user;
COMMIT;
