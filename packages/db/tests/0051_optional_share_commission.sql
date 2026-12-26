-- Deux courses du même client, chacune avec sa propre commission figée.
DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  cl uuid := gen_random_uuid(); bk uuid; pv uuid; sh uuid;
  bp int; amt bigint; denied boolean;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a,'A fictif','driver'),(b,'B fictif','driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a,'test-a','Société A','verified'),(b,'test-b','Société B','verified');
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl,a,'Client fictif');
  FOREACH bp IN ARRAY ARRAY[0,1500] LOOP
    bk := gen_random_uuid(); pv := gen_random_uuid();
    PERFORM set_config('app.user_id',a::text,true);
    INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at)
      VALUES (bk,a,cl,'own','draft','Gare','Aéroport',now()+interval '2 days');
    INSERT INTO app.price_versions (id, booking_id, total_cents) VALUES (pv,bk,7000);
    UPDATE app.bookings SET price_version_id=pv WHERE id=bk;
    PERFORM app.set_booking_status(bk,'confirmed');
    denied := false;
    BEGIN INSERT INTO app.shares(booking_id,from_driver_id,to_driver_id,commission_bp) VALUES(bk,a,b,100);
    EXCEPTION WHEN check_violation THEN denied:=true; END;
    ASSERT denied, 'Taux hors plage accepté';
    INSERT INTO app.shares (booking_id,from_driver_id,to_driver_id,commission_bp,expires_at)
      VALUES(bk,a,b,bp,now()+interval '1 day') RETURNING id INTO sh;
    PERFORM set_config('app.user_id',b::text,true);
    ASSERT NOT EXISTS (SELECT 1 FROM app.clients WHERE id=cl);
    PERFORM app.accept_share(sh);
    ASSERT NOT EXISTS (SELECT 1 FROM app.clients WHERE id=cl);
    PERFORM app.set_booking_status(bk,'en_route');
    PERFORM app.set_booking_status(bk,'arrived');
    PERFORM app.set_booking_status(bk,'on_board');
    PERFORM app.set_booking_status(bk,'completed');
    RESET ROLE;
    ASSERT (SELECT owner_driver_id FROM app.clients WHERE id=cl)=a;
    ASSERT (SELECT commission_bp FROM app.shares WHERE id=sh)=bp;
    ASSERT (SELECT owner_driver_id FROM app.bookings WHERE id=bk)=a;
    ASSERT (SELECT assigned_driver_id FROM app.bookings WHERE id=bk)=b;
    SELECT COALESCE(-sum(e.amount_cents),0) INTO amt FROM app.ledger_entries e JOIN app.ledger_accounts ac ON ac.id=e.account_id JOIN app.ledger_transactions tx ON tx.id=e.transaction_id
      WHERE tx.booking_id=bk AND tx.test_mode AND ac.kind='sharer_commission' AND ac.owner_id=a;
    ASSERT amt=CASE WHEN bp=0 THEN 0 ELSE 1031 END, 'Commission incorrecte';
    SELECT -sum(e.amount_cents) INTO amt FROM app.ledger_entries e JOIN app.ledger_accounts ac ON ac.id=e.account_id JOIN app.ledger_transactions tx ON tx.id=e.transaction_id
      WHERE tx.booking_id=bk AND tx.test_mode AND ac.kind='driver_earnings' AND ac.owner_id=b;
    ASSERT amt=CASE WHEN bp=0 THEN 6526 ELSE 5495 END, 'Net incorrect';
    ASSERT (SELECT sum(e.amount_cents) FROM app.ledger_entries e JOIN app.ledger_transactions tx ON tx.id=e.transaction_id WHERE tx.booking_id=bk)=0;
    SET LOCAL ROLE app_user;
  END LOOP;
  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
