-- Tous les profils sont fictifs ; aucune ouverture de compte ni envoi.
DO $test$
DECLARE
 adm uuid:='13000000-0000-4000-8000-000000000001';
 other_id uuid:='13000000-0000-4000-8000-000000000002';
 id1 uuid; id2 uuid; rejected boolean; row_count int;
BEGIN
 ASSERT to_regclass('app.admin_network_contacts') IS NOT NULL, 'Répertoire administratif absent';
 INSERT INTO app.profiles(id,display_name,role) VALUES(adm,'Admin fictif','admin'),(other_id,'Chauffeur fictif','driver');
 SET LOCAL ROLE app_user;
 PERFORM set_config('app.user_id',adm::text,true);
 id1:=app.admin_add_network_contact('driver','Chauffeur fictif','Contact Test','TEST@example.invalid','+33600000001','Nantes','Test interne');
 id2:=app.admin_add_network_contact('operator','Opérateur fictif',NULL,NULL,NULL,'Nantes',NULL);
 PERFORM app.admin_add_network_contact('referrer','Hôtel fictif',NULL,NULL,NULL,'Nantes',NULL);
 PERFORM app.admin_add_network_contact('assistance','Assisteur fictif',NULL,NULL,NULL,'Angers',NULL);
 ASSERT (SELECT count(*) FROM app.admin_network_contacts)=4,'Quatre familles attendues';
 ASSERT (SELECT email FROM app.admin_network_contacts WHERE id=id1)='test@example.invalid','Email non normalisé';
 ASSERT (SELECT state FROM app.admin_network_contacts WHERE id=id1)='draft','Inscription ne doit pas activer automatiquement un compte';
 rejected:=false;
 BEGIN PERFORM app.admin_add_network_contact('driver','  CHAUFFEUR FICTIF  ',NULL,NULL,NULL,'Nantes',NULL);
 EXCEPTION WHEN unique_violation THEN rejected:=true; END;
 ASSERT rejected,'Doublon nom et ville accepté';
 rejected:=false;
 BEGIN PERFORM app.admin_add_network_contact('admin','Intrus',NULL,NULL,NULL,'Nantes',NULL);
 EXCEPTION WHEN check_violation OR invalid_parameter_value THEN rejected:=true; END;
 ASSERT rejected,'Rôle administrateur ne doit pas pouvoir être créé';
 PERFORM app.admin_archive_network_contact(id2,true);
 ASSERT (SELECT state FROM app.admin_network_contacts WHERE id=id2)='archived','Archivage absent';
 PERFORM app.admin_archive_network_contact(id2,false);
 ASSERT (SELECT state FROM app.admin_network_contacts WHERE id=id2)='draft','Restauration doit rester en brouillon';
 PERFORM set_config('app.user_id',other_id::text,true);
 ASSERT (SELECT count(*) FROM app.admin_network_contacts)=0,'Fuite de contacts vers non-admin';
 rejected:=false;
 BEGIN PERFORM app.admin_add_network_contact('operator','Intrus',NULL,NULL,NULL,'Nantes',NULL);
 EXCEPTION WHEN insufficient_privilege THEN rejected:=true; END;
 ASSERT rejected,'Ajout par non-admin accepté';
 rejected:=false;
 BEGIN PERFORM app.admin_archive_network_contact(id1,true);
 EXCEPTION WHEN insufficient_privilege THEN rejected:=true; END;
 ASSERT rejected,'Archivage par non-admin accepté';
 RESET ROLE;
 ASSERT (SELECT count(*) FROM app.profiles)=2,'Création implicite de compte';
 ASSERT (SELECT count(*) FROM app.bookings)=0,'Course créée';
 ASSERT (SELECT count(*) FROM app.notifications)=0,'Notification créée';
 ASSERT (SELECT count(*) FROM app.audit_logs WHERE entity='admin_network_contacts')=6,'Trace des ajouts et changements manquante';
 RAISE EXCEPTION 'TESTS_OK';
END $test$;
