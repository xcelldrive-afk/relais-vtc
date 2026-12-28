-- Test : devis, factures et avoirs à l'en-tête du chauffeur. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := '94000000-0000-4000-8000-00000000000a'; z uuid := '94000000-0000-4000-8000-00000000000b'; q uuid; f uuid; v uuid; g uuid; n int; k text; msg text; t record; d app.free_documents; p jsonb;
BEGIN
  INSERT INTO app.profiles (id, display_name) VALUES (a, 'A fictif'), (z, 'Z fictif');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-94-a', 'Fictif A', 'verified'), (z, 'fictif-94-z', 'Fictif Z', 'verified');
  -- Totaux : deux taux, une remise, une quantité à virgule
  SELECT * INTO t FROM app.free_document_totals('[{"qty":100,"unit":7000,"vat":1000},{"qty":250,"unit":6000,"vat":2000},{"qty":100,"unit":-1000,"vat":1000}]');
  ASSERT t.ttc = 21000 AND t.ht = 5455 + 12500 AND t.vat = 21000 - 17955, format('Totaux : %s', t);

  p := '{"kind":"devis","clientName":"Hôtel Fictif","clientAddress":"1 rue Exemple, 44000 Nantes","clientPro":true,"clientSiret":"123456789","serviceOn":"2027-01-10","validDays":30,"dueDays":30,
         "lines":[{"label":"Transfert gare - hôtel","qty":200,"unit":5500,"vat":1000}]}';
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user;
  q := app.save_free_document(NULL, p);
  PERFORM app.save_free_document(q, p || '{"clientName":"Hôtel Fictif Nantes"}');
  -- Société incomplète : pas de numéro
  BEGIN PERFORM app.issue_free_document(q); msg := 'émis'; EXCEPTION WHEN SQLSTATE 'P0095' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Émis sans en-tête complet';
  UPDATE app.drivers SET billing_address = '2 rue Exemple, 44000 Nantes', siret = '12345678900011', vat_regime = 'assujetti', vat_number = 'FR12123456789' WHERE id = a;
  INSERT INTO app.driver_letterheads (driver_id, legal_form, capital, rcs) VALUES (a, 'SASU', '1 000 €', 'RCS Nantes 123 456 789');
  -- Lignes ou client faux
  FOREACH k IN ARRAY ARRAY['{"lines":[]}', '{"lines":[{"label":"x","qty":100,"unit":100,"vat":1000}]}', '{"lines":[{"label":"Trajet","qty":0,"unit":100,"vat":1000}]}', '{"lines":[{"label":"Trajet","qty":100,"unit":100,"vat":1960}]}', '{"kind":"avoir"}'] LOOP
    BEGIN PERFORM app.save_free_document(NULL, p || k::jsonb); msg := 'accepté'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Accepté : ' || k;
  END LOOP;

  k := app.issue_free_document(q); ASSERT k LIKE '%DV-%-00001' AND app.issue_free_document(q) = k, format('Numéro du devis : %s', k);
  SELECT * INTO d FROM app.free_documents WHERE id = q;
  ASSERT d.seller->>'name' = 'Fictif A' AND d.seller->>'rcs' = 'RCS Nantes 123 456 789' AND d.test_mode AND d.ttc_cents = 11000 AND d.ht_cents = 10000 AND length(d.share_token) = 32, 'Devis émis';
  BEGIN PERFORM app.save_free_document(q, p); msg := 'modifié'; EXCEPTION WHEN SQLSTATE 'P0094' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Devis émis modifié';
  RESET ROLE;
  -- Même le propriétaire de la base ne réécrit pas un document émis
  BEGIN UPDATE app.free_documents SET ttc_cents = 1, ht_cents = 1, vat_cents = 0 WHERE id = q; msg := 'modifié'; EXCEPTION WHEN SQLSTATE 'P0094' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Montant émis modifié';
  BEGIN DELETE FROM app.free_documents WHERE id = q; msg := 'effacé'; EXCEPTION WHEN SQLSTATE 'P0094' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Document émis effacé';

  -- Accord du client : une fois, le chauffeur est prévenu
  BEGIN PERFORM app.accept_free_quote(d.share_token, ' '); msg := 'accepté'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Accord sans nom';
  PERFORM app.accept_free_quote(d.share_token, 'Mme Exemple'); PERFORM app.accept_free_quote(d.share_token, 'Autre');
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = a AND kind = 'quote_accepted'; ASSERT n = 1, 'Prévenu deux fois';
  ASSERT (SELECT accepted_name FROM app.free_documents WHERE id = q) = 'Mme Exemple', 'Nom de l''accord';

  -- Facture depuis le devis, même série que les factures de course
  INSERT INTO app.document_counters VALUES (a, 'facture', extract(year FROM now() AT TIME ZONE 'Europe/Paris'), 6);
  SET LOCAL ROLE app_user;
  f := app.quote_to_invoice(q); ASSERT app.quote_to_invoice(q) = f, 'Deux factures pour un devis';
  k := app.issue_free_document(f); ASSERT k LIKE '%FA-%-00007', format('Série des factures : %s', k);
  PERFORM app.set_free_invoice_paid(f, (now() AT TIME ZONE 'Europe/Paris')::date);
  BEGIN PERFORM app.set_free_invoice_paid(f, current_date + 3); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0002' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Payée dans le futur';
  v := app.credit_free_invoice(f); ASSERT app.credit_free_invoice(f) = v, 'Deux avoirs';
  SELECT * INTO d FROM app.free_documents WHERE id = v; ASSERT d.number LIKE '%AV-%-00001' AND d.ttc_cents = -11000 AND d.note LIKE '%' || k || '%', 'Avoir';
  -- Franchise : taux à zéro à l'émission, même si le brouillon portait 10 %
  g := app.save_free_document(NULL, p || '{"kind":"facture"}'); UPDATE app.drivers SET vat_regime = 'franchise' WHERE id = a;
  PERFORM app.issue_free_document(g); SELECT * INTO d FROM app.free_documents WHERE id = g; ASSERT d.vat_cents = 0 AND d.ht_cents = 11000, 'TVA en franchise';
  -- Facture sans adresse du client
  g := app.save_free_document(NULL, p || '{"kind":"facture","clientAddress":""}');
  BEGIN PERFORM app.issue_free_document(g); msg := 'émis'; EXCEPTION WHEN SQLSTATE 'P0097' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Facture sans adresse';
  PERFORM app.delete_free_draft(g);

  -- Un collègue ne lit ni ne change rien
  PERFORM set_config('app.user_id', z::text, true);
  SELECT count(*) INTO n FROM app.free_documents; ASSERT n = 0, 'Documents lus par un collègue';
  SELECT count(*) INTO n FROM app.driver_letterheads; ASSERT n = 0, 'En-tête lu par un collègue';
  FOREACH k IN ARRAY ARRAY[format('SELECT app.issue_free_document(%L)', f), format('SELECT app.credit_free_invoice(%L)', f), format('SELECT app.quote_to_invoice(%L)', q), format('SELECT app.set_free_invoice_paid(%L, NULL)', f)] LOOP
    BEGIN EXECUTE k; msg := 'fait'; EXCEPTION WHEN SQLSTATE 'P0002' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Action d''un collègue : ' || k;
  END LOOP;
  FOREACH k IN ARRAY ARRAY['UPDATE app.free_documents SET note = ''x''', 'SELECT * FROM app.public_free_document(''x'')', 'SELECT app.seller_card(NULL)', 'SELECT app.next_document_number(NULL, ''facture'')', 'UPDATE app.billing_settings SET live = true'] LOOP
    BEGIN EXECUTE k; msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Accès ouvert : ' || k;
  END LOOP;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
