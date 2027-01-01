-- Partenaires fictifs : propriétaire explicite, commission, accès tiers fermé, aucun versement.
DO $test$
DECLARE adm uuid:='13300000-0000-4000-8000-000000000001'; d1 uuid:='13300000-0000-4000-8000-000000000002'; d2 uuid:='13300000-0000-4000-8000-000000000003'; pending uuid:='13300000-0000-4000-8000-000000000004';
 a uuid; b uuid; c uuid; v uuid; x uuid; y uuid; failed boolean; baseline_notifications int;
BEGIN
 ASSERT to_regprocedure('app.admin_create_network_referrer(uuid,uuid,uuid,text,integer)') IS NOT NULL,'Rattachement apporteur absent';
 INSERT INTO app.profiles(id,display_name,role) VALUES(adm,'Admin fictif','admin'),(d1,'Chauffeur A','driver'),(d2,'Chauffeur B','driver'),(pending,'Chauffeur en attente','driver');
 INSERT INTO app.drivers(id,slug,company_name,status) VALUES(d1,'fictif133a','Chauffeur A','verified'),(d2,'fictif133b','Chauffeur B','verified'),(pending,'fictif133pending','En attente','pending');
 INSERT INTO app.partners(owner_driver_id,name,kind,commission_bp,active) VALUES(d2,'Hôtel déjà connu','hotel',900,true) RETURNING id INTO y;
 SELECT count(*) INTO baseline_notifications FROM app.notifications; -- La création fictive des chauffeurs déclenche déjà le contrôle d'inscription.
 SET LOCAL ROLE app_user; PERFORM set_config('app.user_id',adm::text,true);
 a:=app.admin_add_network_contact('referrer','Hôtel fictif','Contact privé','h@example.test','+33600000000','Nantes','Note privée');
 b:=app.admin_add_network_contact('referrer','HÔTEL FICTIF',NULL,NULL,NULL,'Rennes',NULL);
 c:=app.admin_add_network_contact('referrer','Hôtel déjà connu',NULL,NULL,NULL,'Nantes',NULL);
 SELECT revision INTO v FROM app.admin_network_contacts WHERE id=a;
 failed:=false; BEGIN PERFORM app.admin_create_network_referrer(a,v,pending,'hotel',1000); EXCEPTION WHEN invalid_parameter_value THEN failed:=true; END; ASSERT failed,'Chauffeur non vérifié accepté';
 failed:=false; BEGIN PERFORM app.admin_create_network_referrer(a,v,d1,'admin',1000); EXCEPTION WHEN invalid_parameter_value THEN failed:=true; END; ASSERT failed,'Type invalide accepté';
 failed:=false; BEGIN PERFORM app.admin_create_network_referrer(a,v,d1,'hotel',1501); EXCEPTION WHEN invalid_parameter_value THEN failed:=true; END; ASSERT failed,'Commission invalide acceptée';
 x:=app.admin_create_network_referrer(a,v,d1,'hotel',1200);
 ASSERT (SELECT referrer_partner_id FROM app.admin_network_contacts WHERE id=a)=x,'Lien manquant';
 ASSERT app.admin_create_network_referrer(a,v,d1,'hotel',1200)=x,'Rejeu crée un doublon';
 failed:=false; BEGIN PERFORM app.admin_create_network_referrer(a,v,d2,'hotel',1200); EXCEPTION WHEN invalid_parameter_value OR serialization_failure THEN failed:=true; END; ASSERT failed,'Rejeu change propriétaire';
 SELECT revision INTO v FROM app.admin_network_contacts WHERE id=b;
 failed:=false; BEGIN PERFORM app.admin_create_network_referrer(b,v,d1,'hotel',1200); EXCEPTION WHEN unique_violation THEN failed:=true; END; ASSERT failed,'Doublon normalisé accepté';
 SELECT revision INTO v FROM app.admin_network_contacts WHERE id=c;
 failed:=false; BEGIN PERFORM app.admin_link_network_referrer(c,v,d1,y); EXCEPTION WHEN invalid_parameter_value OR no_data_found THEN failed:=true; END; ASSERT failed,'Apporteur attribué au mauvais chauffeur';
 ASSERT app.admin_link_network_referrer(c,v,d2,y)=y AND app.admin_link_network_referrer(c,v,d2,y)=y,'Rattachement existant ou rejeu invalide';
 ASSERT (SELECT count(*) FROM app.admin_network_referrer_choices() WHERE partner_id=y)=0,'Apporteur lié encore proposé';
 ASSERT (SELECT count(*) FROM app.admin_network_referrer_summary(ARRAY[a,c]))=2,'Résumé incomplet';
 PERFORM app.admin_archive_network_contact(a,true);
 PERFORM set_config('app.user_id',d1::text,true);
 ASSERT (SELECT count(*) FROM app.admin_network_contacts)=0,'Fiche admin visible chauffeur';
 ASSERT (SELECT count(*) FROM app.partners WHERE id=x)=1 AND (SELECT count(*) FROM app.partners WHERE id=y)=0,'Isolation propriétaires';
 ASSERT (SELECT owner_driver_id=d1 AND kind='hotel' AND commission_bp=1200 AND NOT active AND portal_token IS NULL AND contact_name IS NULL AND email IS NULL AND phone IS NULL AND notes IS NULL FROM app.partners WHERE id=x),'Apporteur exposé ou données privées copiées';
 failed:=false; BEGIN PERFORM app.admin_network_referrer_choices(); EXCEPTION WHEN insufficient_privilege THEN failed:=true; END; ASSERT failed,'Liste admin ouverte au chauffeur';
 failed:=false; BEGIN PERFORM app.admin_network_referrer_summary(ARRAY[a]); EXCEPTION WHEN insufficient_privilege THEN failed:=true; END; ASSERT failed,'Résumé admin ouvert au chauffeur';
 RESET ROLE;
 ASSERT (SELECT active AND commission_bp=900 AND owner_driver_id=d2 FROM app.partners WHERE id=y),'Partenaire existant modifié';
 ASSERT (SELECT count(*) FROM app.partners)=2,'Nombre apporteurs incorrect';
 ASSERT (SELECT count(*) FROM app.bookings)=0 AND (SELECT count(*) FROM app.notifications)=baseline_notifications,'Course ou notification nouvelle créée';
 ASSERT (SELECT count(*) FROM app.audit_logs WHERE action IN ('network.referrer_created','network.referrer_linked'))=2,'Audit / idempotence';
 RAISE EXCEPTION 'TESTS_OK';
END $test$;
