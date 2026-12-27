-- Demandes de changement : aucune modification de course, prix, règlement ou partage.
BEGIN;
CREATE TABLE app.passenger_change_requests (
 id uuid PRIMARY KEY,
 booking_id uuid NOT NULL REFERENCES app.bookings(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK (kind IN ('modify','cancel')),
 note text NOT NULL CHECK (char_length(btrim(note)) BETWEEN 1 AND 500),
 created_at timestamptz NOT NULL DEFAULT now(),
 read_at timestamptz
);
CREATE UNIQUE INDEX passenger_change_requests_pending ON app.passenger_change_requests(booking_id) WHERE read_at IS NULL;
CREATE INDEX passenger_change_requests_history ON app.passenger_change_requests(booking_id,created_at DESC,id);
ALTER TABLE app.passenger_change_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.passenger_change_requests FROM PUBLIC,app_user;

CREATE FUNCTION app.passenger_change_context(p_reference text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT jsonb_build_object('reference',b.reference,'pickup',b.pickup_address,'dropoff',b.dropoff_address,
  'pickup_at',b.pickup_at,'company',d.company_name,'status',b.status,
  'can_request',b.source='public' AND b.status IN ('draft','quoted','confirmed','accepted') AND b.pickup_at>now(),
  'request',(SELECT jsonb_build_object('id',r.id,'kind',r.kind,'note',r.note,'created_at',r.created_at,'read_at',r.read_at)
    FROM app.passenger_change_requests r WHERE r.booking_id=b.id ORDER BY (r.read_at IS NULL) DESC,r.created_at DESC,r.id DESC LIMIT 1))
 FROM app.bookings b JOIN app.passenger_booking_accounts pa ON pa.booking_id=b.id JOIN app.drivers d ON d.id=b.owner_driver_id
 WHERE b.reference=p_reference AND pa.passenger_user_id=app.current_user_id()
$$;

CREATE FUNCTION app.passenger_submit_change(p_reference text,p_id uuid,p_kind text,p_note text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE b app.bookings; prior app.passenger_change_requests; clean_note text:=btrim(p_note);
BEGIN
 IF p_reference IS NULL OR p_reference !~ '^RV-[0-9]{4}-[0-9]{6}$' OR p_id IS NULL OR p_kind IS NULL
 OR p_kind NOT IN ('modify','cancel') OR clean_note IS NULL OR char_length(clean_note) NOT BETWEEN 1 AND 500 THEN RETURN 'invalid'; END IF;
 SELECT bk.* INTO b FROM app.bookings bk JOIN app.passenger_booking_accounts pa ON pa.booking_id=bk.id
 WHERE bk.reference=p_reference AND pa.passenger_user_id=app.current_user_id() FOR UPDATE OF bk;
 IF NOT FOUND THEN RETURN 'unavailable'; END IF;
 SELECT * INTO prior FROM app.passenger_change_requests WHERE id=p_id;
 IF FOUND THEN
  IF prior.booking_id=b.id AND prior.kind=p_kind AND prior.note=clean_note THEN RETURN 'saved'; END IF;
  RETURN 'unavailable';
 END IF;
 IF b.source<>'public' OR b.status NOT IN ('draft','quoted','confirmed','accepted') OR b.pickup_at<=now() THEN RETURN 'unavailable'; END IF;
 IF EXISTS(SELECT 1 FROM app.passenger_change_requests WHERE booking_id=b.id AND read_at IS NULL) THEN RETURN 'pending'; END IF;
 INSERT INTO app.passenger_change_requests(id,booking_id,kind,note) VALUES(p_id,b.id,p_kind,clean_note);
 INSERT INTO app.notifications(recipient_id,kind,title,body,link)
 VALUES(b.owner_driver_id,'account_update',CASE WHEN p_kind='cancel' THEN 'Demande passager : annulation' ELSE 'Demande passager : modification' END,b.reference,'/espace/courses/'||b.id);
 RETURN 'saved';
 EXCEPTION WHEN unique_violation THEN RETURN 'unavailable';
END $$;

CREATE FUNCTION app.driver_change_context(p_booking uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT jsonb_build_object('id',r.id,'kind',r.kind,'note',r.note,'created_at',r.created_at,'read_at',r.read_at)
 FROM app.passenger_change_requests r JOIN app.bookings b ON b.id=r.booking_id
 WHERE b.id=p_booking AND b.owner_driver_id=app.current_user_id()
 ORDER BY (r.read_at IS NULL) DESC,r.created_at DESC,r.id DESC LIMIT 1
$$;
CREATE FUNCTION app.driver_read_change(p_booking uuid,p_request uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE changed uuid;
BEGIN
 UPDATE app.passenger_change_requests r SET read_at=COALESCE(r.read_at,now())
 FROM app.bookings b WHERE r.id=p_request AND r.booking_id=p_booking AND b.id=r.booking_id AND b.owner_driver_id=app.current_user_id()
 RETURNING r.id INTO changed;
 RETURN CASE WHEN changed IS NULL THEN 'unavailable' ELSE 'read' END;
END $$;
REVOKE ALL ON FUNCTION app.passenger_change_context(text),app.passenger_submit_change(text,uuid,text,text),app.driver_change_context(uuid),app.driver_read_change(uuid,uuid) FROM PUBLIC,app_user;
GRANT EXECUTE ON FUNCTION app.passenger_change_context(text),app.passenger_submit_change(text,uuid,text,text),app.driver_change_context(uuid),app.driver_read_change(uuid,uuid) TO app_user;
COMMIT;
