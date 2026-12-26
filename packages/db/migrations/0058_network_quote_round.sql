-- Comparaison de montants internes : aucune affectation, modification de prix ou écriture financière.
BEGIN;
CREATE TABLE app.network_quote_rounds (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 booking_id uuid NOT NULL REFERENCES app.bookings(id) ON DELETE CASCADE,
 snapshot jsonb NOT NULL,
 commission_bp integer NOT NULL CHECK(commission_bp=0 OR commission_bp BETWEEN 500 AND 2000),
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL,
 closed_at timestamptz,
 CHECK(expires_at>created_at)
);
CREATE UNIQUE INDEX network_quote_one_open ON app.network_quote_rounds(booking_id) WHERE closed_at IS NULL;
CREATE TABLE app.network_quote_invites (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 round_id uuid NOT NULL REFERENCES app.network_quote_rounds(id) ON DELETE CASCADE,
 driver_id uuid NOT NULL REFERENCES app.drivers(id),
 total_cents integer CHECK(total_cents BETWEEN 100 AND 1000000),
 answered_at timestamptz,
 UNIQUE(round_id,driver_id),
 CHECK(total_cents IS NULL OR answered_at IS NOT NULL)
);
CREATE INDEX ON app.network_quote_invites(driver_id,round_id);
ALTER TABLE app.network_quote_rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.network_quote_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.network_quote_rounds,app.network_quote_invites FROM PUBLIC,app_user;

-- État figé : un changement de trajet, prix, options ou commission périme la comparaison.
CREATE FUNCTION app.network_quote_snapshot(p_booking uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT jsonb_build_object('pickup_at',b.pickup_at,'pickup',b.pickup_address,'dropoff',b.dropoff_address,
  'pickup_point',b.pickup_point::text,'dropoff_point',b.dropoff_point::text,
  'passengers',b.passengers,'luggage',b.luggage,'category',b.vehicle_category,
  'distance_m',pv.distance_m,'duration_s',pv.duration_s,'price_version',pv.id,'commission_bp',c.commission_bp,
  'options',coalesce((SELECT jsonb_object_agg(o.kind,o.quantity) FROM app.booking_options o WHERE o.booking_id=b.id),'{}'::jsonb))
 FROM app.bookings b JOIN app.price_versions pv ON pv.id=b.price_version_id
 JOIN app.booking_dispatch_commission_choices c ON c.booking_id=b.id
 JOIN app.booking_network_preferences n ON n.booking_id=b.id
 WHERE b.id=p_booking AND b.channel IN ('page','qr') AND b.status='confirmed'
   AND b.source<>'share' AND b.pickup_at>now()+interval '1 hour'
   AND app.is_verified_driver(b.owner_driver_id)
   AND (b.assigned_driver_id IS NULL OR b.assigned_driver_id=b.owner_driver_id)
   AND NOT EXISTS(SELECT 1 FROM app.shares s WHERE s.booking_id=b.id AND s.status IN ('offered','accepted'))
$$;

CREATE FUNCTION app.network_quote_round_status(r app.network_quote_rounds) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT CASE WHEN r.id IS NULL THEN 'none'
             WHEN r.closed_at IS NOT NULL THEN 'closed'
             WHEN r.expires_at<=now() THEN 'expired'
             WHEN r.snapshot IS DISTINCT FROM app.network_quote_snapshot(r.booking_id) THEN 'stale'
             ELSE 'open' END
$$;

-- Seule l'administration peut solliciter 2 à 5 collègues de la présélection vérifiée.
CREATE FUNCTION app.admin_open_network_quote_round(p_reference text,p_targets uuid[]) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE b app.bookings; s jsonb; qualified jsonb; rid uuid; deadline timestamptz;
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE='42501'; END IF;
 IF p_reference IS NULL OR p_reference !~ '^RV-[0-9]{4}-[0-9]{6}$' OR p_targets IS NULL
 OR cardinality(p_targets) NOT BETWEEN 2 AND 5 OR array_position(p_targets,NULL) IS NOT NULL
 OR (SELECT count(DISTINCT x) FROM unnest(p_targets) x)<>cardinality(p_targets) THEN RETURN NULL; END IF;
 SELECT * INTO b FROM app.bookings WHERE reference=p_reference FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL; END IF;
 s:=app.network_quote_snapshot(b.id);
 IF s IS NULL THEN RETURN NULL; END IF;
 qualified:=app.admin_dispatch_agenda(p_reference);
 IF qualified#>>'{offer,state}' IS DISTINCT FROM 'ready' OR EXISTS(
   SELECT 1 FROM unnest(p_targets) target WHERE NOT EXISTS(
     SELECT 1 FROM jsonb_array_elements(coalesce(qualified->'items','[]'::jsonb)) item WHERE item->>'offer_target'=target::text
   )
 ) THEN RETURN NULL; END IF;
 IF EXISTS(SELECT 1 FROM app.network_quote_rounds r WHERE r.booking_id=b.id AND app.network_quote_round_status(r)='open') THEN RETURN NULL; END IF;
 deadline:=least(now()+interval '30 minutes',b.pickup_at-interval '1 hour');
 IF deadline<=now() THEN RETURN NULL; END IF;
 UPDATE app.network_quote_rounds SET closed_at=now() WHERE booking_id=b.id AND closed_at IS NULL;
 INSERT INTO app.network_quote_rounds(booking_id,snapshot,commission_bp,expires_at)
 VALUES(b.id,s,(s->>'commission_bp')::integer,deadline) RETURNING id INTO rid;
 INSERT INTO app.network_quote_invites(round_id,driver_id) SELECT rid,x FROM unnest(p_targets) x;
 INSERT INTO app.notifications(recipient_id,kind,title,body,link)
 SELECT x,'account_update','Demande de prix réseau','Une sollicitation interne est disponible pour la course '||b.reference||'.','/espace/propositions/comparaison' FROM unnest(p_targets) x;
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
 VALUES(app.current_user_id(),'network.quote_round_opened','bookings',b.id,jsonb_build_object('round_id',rid,'invite_count',cardinality(p_targets)));
 RETURN rid;
END $$;

-- Chauffeur invité : ses propres demandes et réponses seulement. Pas de prix initial client ni coordonnées du passager.
CREATE FUNCTION app.my_network_quote_invites() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT coalesce(jsonb_agg(item ORDER BY expires_at,id),'[]'::jsonb) FROM (
 SELECT i.id,r.expires_at,jsonb_build_object('id',i.id,'reference',b.reference,'expires_at',r.expires_at,
  'pickup_at',r.snapshot->'pickup_at','pickup',r.snapshot->'pickup','dropoff',r.snapshot->'dropoff',
  'passengers',r.snapshot->'passengers','luggage',r.snapshot->'luggage','category',r.snapshot->'category',
  'distance_m',r.snapshot->'distance_m','duration_s',r.snapshot->'duration_s','options',r.snapshot->'options',
  'commission_bp',r.commission_bp,'answered_at',i.answered_at,'total_cents',i.total_cents,
  'net_cents',CASE WHEN i.total_cents IS NOT NULL THEN (app.compute_split(i.total_cents,500,r.commission_bp)).driver_cents END) item
 FROM app.network_quote_invites i JOIN app.network_quote_rounds r ON r.id=i.round_id JOIN app.bookings b ON b.id=r.booking_id
 WHERE i.driver_id=app.current_user_id() AND app.is_verified_driver(i.driver_id) AND app.network_quote_round_status(r)='open'
 ORDER BY r.expires_at,i.id LIMIT 50
 ) x
$$;

-- Une réponse est immuable ; NULL veut dire refus. Les offres sont des indications, pas des engagements de prise en charge.
CREATE FUNCTION app.answer_network_quote(p_invite uuid,p_total_cents integer) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE booking uuid; r app.network_quote_rounds; i app.network_quote_invites;
BEGIN
 IF p_total_cents IS NOT NULL AND p_total_cents NOT BETWEEN 100 AND 1000000 THEN RETURN 'invalid'; END IF;
 IF NOT app.is_verified_driver(app.current_user_id()) THEN RETURN 'unavailable'; END IF;
 SELECT rq.booking_id INTO booking FROM app.network_quote_invites inv JOIN app.network_quote_rounds rq ON rq.id=inv.round_id WHERE inv.id=p_invite AND inv.driver_id=app.current_user_id();
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 PERFORM 1 FROM app.bookings WHERE id=booking FOR UPDATE;
 SELECT * INTO i FROM app.network_quote_invites WHERE id=p_invite AND driver_id=app.current_user_id() FOR UPDATE;
 IF NOT FOUND OR i.answered_at IS NOT NULL THEN RETURN 'unavailable'; END IF;
 SELECT * INTO r FROM app.network_quote_rounds WHERE id=i.round_id;
 IF NOT FOUND OR app.network_quote_round_status(r)<>'open' THEN RETURN 'unavailable'; END IF;
 UPDATE app.network_quote_invites SET total_cents=p_total_cents,answered_at=now() WHERE id=i.id;
 INSERT INTO app.notifications(recipient_id,kind,title,body,link)
 SELECT b.owner_driver_id,'account_update','Réponse tarifaire réseau','Une réponse a été enregistrée pour la demande '||b.reference||'.','/espace/courses/'||booking FROM app.bookings b WHERE b.id=booking;
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
 VALUES(app.current_user_id(),'network.quote_answered','bookings',booking,jsonb_build_object('round_id',r.id,'declined',p_total_cents IS NULL));
 RETURN 'saved';
END $$;

-- Seuls le référent détenteur ou XCELL voient les comparaisons complètes, jamais les concurrents ni le passager.
CREATE FUNCTION app.network_quote_comparison(p_reference text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT jsonb_build_object('state',coalesce(app.network_quote_round_status(r),'none'),
   'round_id',r.id,'expires_at',r.expires_at,'commission_bp',r.commission_bp,
   'items',coalesce((SELECT jsonb_agg(jsonb_build_object('company',d.company_name,'answered_at',i.answered_at,
      'total_cents',i.total_cents,'net_cents',CASE WHEN i.total_cents IS NOT NULL THEN (app.compute_split(i.total_cents,500,r.commission_bp)).driver_cents END)
      ORDER BY i.total_cents NULLS LAST,d.company_name,i.id)
     FROM app.network_quote_invites i JOIN app.drivers d ON d.id=i.driver_id WHERE i.round_id=r.id),'[]'::jsonb))
 FROM app.bookings b JOIN app.booking_network_preferences n ON n.booking_id=b.id
 LEFT JOIN LATERAL(SELECT rq.* FROM app.network_quote_rounds rq WHERE rq.booking_id=b.id ORDER BY (rq.closed_at IS NULL) DESC,rq.created_at DESC,rq.id DESC LIMIT 1) r ON true
 WHERE b.reference=p_reference AND (b.owner_driver_id=app.current_user_id() OR app.is_admin())
$$;
REVOKE ALL ON FUNCTION app.network_quote_snapshot(uuid),app.network_quote_round_status(app.network_quote_rounds) FROM PUBLIC,app_user;
REVOKE ALL ON FUNCTION app.admin_open_network_quote_round(text,uuid[]),app.my_network_quote_invites(),app.answer_network_quote(uuid,integer),app.network_quote_comparison(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_open_network_quote_round(text,uuid[]),app.my_network_quote_invites(),app.answer_network_quote(uuid,integer),app.network_quote_comparison(text) TO app_user;
COMMIT;
