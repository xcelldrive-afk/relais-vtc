-- Le référent publie des indications sélectionnées ; seul le compte à l'origine de la demande peut choisir.
-- Ce choix est une préférence vérifiée, pas une acceptation, une affectation ni un changement du prix.
BEGIN;
CREATE TABLE app.network_quote_publications(
 round_id uuid PRIMARY KEY REFERENCES app.network_quote_rounds(id) ON DELETE CASCADE,
 invite_ids uuid[] NOT NULL CHECK(cardinality(invite_ids) BETWEEN 1 AND 5 AND array_position(invite_ids,NULL) IS NULL),
 published_at timestamptz NOT NULL DEFAULT now(),
 selected_id uuid REFERENCES app.network_quote_invites(id),
 selected_at timestamptz,
 CHECK((selected_id IS NULL)=(selected_at IS NULL)),
 CHECK(selected_id IS NULL OR selected_id=ANY(invite_ids))
);
ALTER TABLE app.network_quote_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.network_quote_publications FROM PUBLIC,app_user;

CREATE FUNCTION app.network_quote_owner_publication(p_reference text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT jsonb_build_object('state',CASE WHEN app.network_quote_round_status(r)='open' AND p.round_id IS NULL THEN 'ready' ELSE app.network_quote_round_status(r) END,
   'round_id',r.id,'expires_at',r.expires_at,'published_at',p.published_at,'selected_id',p.selected_id,'selected_at',p.selected_at,
   'items',coalesce((SELECT jsonb_agg(jsonb_build_object('id',i.id,'company',d.company_name,'total_cents',i.total_cents,
    'published',coalesce(i.id=ANY(p.invite_ids),false),'available',app.is_verified_driver(i.driver_id) AND app.network_quote_round_status(r)='open')
    ORDER BY i.total_cents,d.company_name,i.id)
    FROM app.network_quote_invites i JOIN app.drivers d ON d.id=i.driver_id WHERE i.round_id=r.id AND i.total_cents IS NOT NULL AND i.answered_at IS NOT NULL),'[]'::jsonb))
 FROM app.bookings b JOIN app.booking_network_preferences n ON n.booking_id=b.id
 JOIN app.passenger_booking_accounts pa ON pa.booking_id=b.id
 LEFT JOIN LATERAL(SELECT rq.* FROM app.network_quote_rounds rq WHERE rq.booking_id=b.id ORDER BY (rq.closed_at IS NULL) DESC,rq.created_at DESC,rq.id DESC LIMIT 1) r ON true
 LEFT JOIN app.network_quote_publications p ON p.round_id=r.id
 WHERE b.reference=p_reference AND b.owner_driver_id=app.current_user_id()
$$;

-- Publication unique et immuable du référent détenteur, uniquement pour une demande d'un compte identifié.
CREATE FUNCTION app.publish_network_quotes(p_reference text,p_invites uuid[]) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE b app.bookings; r app.network_quote_rounds;
BEGIN
 IF p_reference IS NULL OR p_reference !~ '^RV-[0-9]{4}-[0-9]{6}$' OR p_invites IS NULL OR cardinality(p_invites) NOT BETWEEN 1 AND 5
 OR array_position(p_invites,NULL) IS NOT NULL OR (SELECT count(DISTINCT x) FROM unnest(p_invites) x)<>cardinality(p_invites) THEN RETURN 'unavailable'; END IF;
 SELECT * INTO b FROM app.bookings WHERE reference=p_reference AND owner_driver_id=app.current_user_id() FOR UPDATE;
 IF NOT FOUND OR NOT app.is_verified_driver(app.current_user_id()) OR NOT EXISTS(SELECT 1 FROM app.passenger_booking_accounts pa WHERE pa.booking_id=b.id) THEN RETURN 'unavailable'; END IF;
 SELECT * INTO r FROM app.network_quote_rounds WHERE booking_id=b.id AND closed_at IS NULL;
 IF NOT FOUND OR app.network_quote_round_status(r)<>'open' OR EXISTS(SELECT 1 FROM app.network_quote_publications WHERE round_id=r.id) THEN RETURN 'unavailable'; END IF;
 IF EXISTS(SELECT 1 FROM unnest(p_invites) x WHERE NOT EXISTS(
  SELECT 1 FROM app.network_quote_invites i WHERE i.id=x AND i.round_id=r.id AND i.answered_at IS NOT NULL AND i.total_cents IS NOT NULL AND app.is_verified_driver(i.driver_id)
 )) THEN RETURN 'unavailable'; END IF;
 INSERT INTO app.network_quote_publications(round_id,invite_ids) VALUES(r.id,p_invites);
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
 VALUES(app.current_user_id(),'network.quotes_published','bookings',b.id,jsonb_build_object('round_id',r.id,'count',cardinality(p_invites)));
 RETURN 'published';
END $$;

-- La référence n'est pas une autorisation : le compte créateur exact est contrôlé à chaque appel.
-- Les noms d'entreprises et montants explicitement publiés sont les seules informations d'offres exposées.
CREATE FUNCTION app.passenger_network_quote_choices(p_reference text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT jsonb_build_object('reference',b.reference,'pickup',b.pickup_address,'dropoff',b.dropoff_address,
  'pickup_at',b.pickup_at,'category',b.vehicle_category,
  'state',app.network_quote_round_status(r),'expires_at',r.expires_at,'selected_id',p.selected_id,'selected_at',p.selected_at,
  'items',coalesce((SELECT jsonb_agg(jsonb_build_object('id',i.id,'company',d.company_name,'total_cents',i.total_cents,
    'available',app.is_verified_driver(i.driver_id) AND app.network_quote_round_status(r)='open') ORDER BY i.total_cents,d.company_name,i.id)
    FROM app.network_quote_invites i JOIN app.drivers d ON d.id=i.driver_id WHERE i.round_id=r.id AND i.id=ANY(p.invite_ids) AND i.total_cents IS NOT NULL),'[]'::jsonb))
 FROM app.passenger_booking_accounts pa JOIN app.bookings b ON b.id=pa.booking_id
 JOIN app.booking_network_preferences n ON n.booking_id=b.id
 LEFT JOIN LATERAL(SELECT rq.* FROM app.network_quote_rounds rq JOIN app.network_quote_publications rp ON rp.round_id=rq.id
   WHERE rq.booking_id=b.id ORDER BY (rq.closed_at IS NULL) DESC,rq.created_at DESC,rq.id DESC LIMIT 1) r ON true
 LEFT JOIN app.network_quote_publications p ON p.round_id=r.id
 WHERE b.reference=p_reference AND pa.passenger_user_id=app.current_user_id()
$$;

-- Enregistre une préférence unique, après vérification du montant vu par le passager.
-- En cas de rejeu exact après réponse perdue, lue comme déjà enregistrée, sans doublon.
CREATE FUNCTION app.passenger_choose_network_quote(p_reference text,p_invite uuid,p_expected_cents integer) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE b app.bookings; r app.network_quote_rounds; p app.network_quote_publications; i app.network_quote_invites;
BEGIN
 IF p_reference IS NULL OR p_reference !~ '^RV-[0-9]{4}-[0-9]{6}$' OR p_invite IS NULL OR p_expected_cents IS NULL OR p_expected_cents NOT BETWEEN 100 AND 1000000 THEN RETURN 'unavailable'; END IF;
 SELECT bk.* INTO b FROM app.bookings bk JOIN app.passenger_booking_accounts pa ON pa.booking_id=bk.id
 WHERE bk.reference=p_reference AND pa.passenger_user_id=app.current_user_id() FOR UPDATE OF bk;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT * INTO i FROM app.network_quote_invites WHERE id=p_invite AND total_cents=p_expected_cents AND answered_at IS NOT NULL;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT * INTO r FROM app.network_quote_rounds WHERE id=i.round_id AND booking_id=b.id;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT * INTO p FROM app.network_quote_publications WHERE round_id=r.id AND i.id=ANY(invite_ids) FOR UPDATE;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 IF p.selected_id=i.id THEN RETURN 'saved'; END IF;
 IF p.selected_id IS NOT NULL OR app.network_quote_round_status(r)<>'open' OR NOT app.is_verified_driver(i.driver_id) THEN RETURN 'unavailable'; END IF;
 UPDATE app.network_quote_publications SET selected_id=i.id,selected_at=now() WHERE round_id=r.id;
 INSERT INTO app.notifications(recipient_id,kind,title,body,link)
 VALUES(b.owner_driver_id,'account_update','Choix tarifaire du passager','Le passager a enregistré sa préférence pour la demande '||b.reference||'.','/espace/courses/'||b.id);
 INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
 VALUES(app.current_user_id(),'network.passenger_preference','bookings',b.id,jsonb_build_object('round_id',r.id,'invite_id',i.id));
 RETURN 'saved';
END $$;

REVOKE ALL ON FUNCTION app.network_quote_owner_publication(text),app.publish_network_quotes(text,uuid[]),
 app.passenger_network_quote_choices(text),app.passenger_choose_network_quote(text,uuid,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.network_quote_owner_publication(text),app.publish_network_quotes(text,uuid[]),
 app.passenger_network_quote_choices(text),app.passenger_choose_network_quote(text,uuid,integer) TO app_user;
COMMIT;
