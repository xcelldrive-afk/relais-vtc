-- Course réglée en ligne avec attente facturée : le contrôle du registre compte l'attente et la montre à part.
-- Lecture seule : aucune écriture, aucun encaissement. Seule la fonction de contrôle change.
BEGIN;
CREATE OR REPLACE FUNCTION app.admin_commission_preview(p_ref text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE b app.bookings; s app.shares; p app.price_versions; a app.pilot_checkout_attempts; sp record; pf int; bp int; tx uuid; state text; expected jsonb; actual jsonb; waited bigint; due bigint;
BEGIN
 IF app.is_admin() IS NOT TRUE THEN RAISE EXCEPTION 'Accès interdit' USING ERRCODE='42501'; END IF;
 IF p_ref IS NULL OR p_ref !~ '^RV-[0-9]{4}-[0-9]{6}$' THEN RAISE EXCEPTION 'Référence invalide' USING ERRCODE='22023'; END IF;
 SELECT * INTO b FROM app.bookings WHERE reference=p_ref AND source IN ('own','public') AND channel IN ('page','qr') AND partner_id IS NULL;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF app.pilot_required_payment_state(b)<>'paid' THEN RETURN jsonb_build_object('state','unverified'); END IF;
 SELECT * INTO a FROM app.pilot_checkout_current(b.id);
 SELECT * INTO p FROM app.price_versions WHERE id=b.price_version_id AND booking_id=b.id;
 IF a.state IS DISTINCT FROM 'paid' OR a.amount_cents IS DISTINCT FROM p.total_cents OR a.session_id IS NULL OR a.paid_at IS NULL
  OR b.assigned_driver_id IS NULL OR b.status NOT IN ('accepted','en_route','arrived','on_board','completed') THEN RETURN jsonb_build_object('state','review'); END IF;
 SELECT * INTO s FROM app.shares WHERE booking_id=b.id AND status='accepted';
 IF (b.assigned_driver_id<>b.owner_driver_id AND (s.id IS NULL OR s.from_driver_id<>b.owner_driver_id OR s.accepted_by IS DISTINCT FROM b.assigned_driver_id
   OR (s.to_driver_id IS NOT NULL AND s.to_driver_id<>b.assigned_driver_id)))
   OR (b.assigned_driver_id=b.owner_driver_id AND s.id IS NOT NULL)
   OR EXISTS(SELECT 1 FROM app.booking_dispatch_commission_choices c WHERE c.booking_id=b.id AND s.id IS NOT NULL AND c.commission_bp<>s.commission_bp)
 THEN RETURN jsonb_build_object('state','review'); END IF;
 -- Les offres partagées affichent 5 %, mais le registre historique public prévaut à 15 %.
 -- Ne pas afficher un net contradictoire ni choisir un nouveau barème sans décision métier.
 IF b.source='public' AND s.id IS NOT NULL THEN RETURN jsonb_build_object('state','review'); END IF;
 -- Même règle historique que record_booking_settlement. Ne pas modifier le barème ici.
 pf:=CASE WHEN b.source='public' THEN 1500 WHEN s.id IS NOT NULL THEN 500 ELSE 0 END;
 bp:=COALESCE(s.commission_bp,0);
 -- L'attente facturée s'ajoute au prix d'une course terminée (0089) ; elle n'est pas comprise dans le règlement en ligne.
 waited:=CASE WHEN b.status='completed' THEN COALESCE(b.waiting_billed_cents,0) ELSE 0 END;
 due:=p.total_cents+waited;
 SELECT * INTO sp FROM app.compute_split(due,pf,bp);
 state:='estimated';
 IF b.status='completed' THEN
  SELECT id INTO tx FROM app.ledger_transactions WHERE booking_id=b.id AND test_mode AND idempotency_key='settle:'||b.id;
  IF tx IS NULL OR (SELECT count(*) FROM app.ledger_transactions WHERE booking_id=b.id)<>1 THEN RETURN jsonb_build_object('state','review'); END IF;
  SELECT jsonb_agg(jsonb_build_array(kind,owner,amount) ORDER BY kind,owner,amount) INTO expected
  FROM (VALUES ('client_receivable'::text,NULL::uuid,due),('stripe_fees',NULL,-sp.stripe_cents),('platform_revenue',NULL,-sp.platform_cents),('sharer_commission',s.from_driver_id,-sp.sharer_cents),('driver_earnings',b.assigned_driver_id,-sp.driver_cents)) AS e(kind,owner,amount) WHERE amount<>0;
  SELECT jsonb_agg(jsonb_build_array(la.kind::text,la.owner_id,le.amount_cents) ORDER BY la.kind::text,la.owner_id,le.amount_cents) INTO actual
   FROM app.ledger_entries le JOIN app.ledger_accounts la ON la.id=le.account_id WHERE le.transaction_id=tx;
  IF expected IS DISTINCT FROM actual THEN RETURN jsonb_build_object('state','review'); END IF;
  state:='recorded';
 ELSIF EXISTS(SELECT 1 FROM app.ledger_transactions WHERE booking_id=b.id) THEN RETURN jsonb_build_object('state','review'); END IF;
 RETURN jsonb_build_object('state',state,'total_cents',due,'waiting_cents',waited,'stripe_cents',sp.stripe_cents,'platform_cents',sp.platform_cents,'sharer_cents',sp.sharer_cents,'driver_cents',sp.driver_cents,'commission_bp',bp,'platform_bp',pf);
END $$;
COMMIT;
