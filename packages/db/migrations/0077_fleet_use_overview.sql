-- Lecture transversale des seuls créneaux personnels. Le diagnostic d'agenda reste au destinataire.
BEGIN;
CREATE INDEX ON app.fleet_vehicle_use_proposals(owner_id,starts_at,id);
CREATE INDEX ON app.fleet_vehicle_use_proposals(recipient_id,starts_at,id);
CREATE FUNCTION app.my_fleet_use_overview(p_view text,p_page int) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id();
BEGIN
 IF p_view IS NULL OR p_view NOT IN ('active','review','pending','agreed','history') OR p_page IS NULL OR p_page NOT BETWEEN 1 AND 9999 THEN
  RAISE EXCEPTION 'Vue invalide' USING ERRCODE='22023';
 END IF;
 IF me IS NULL OR NOT EXISTS(SELECT 1 FROM app.drivers WHERE id=me) THEN RETURN NULL; END IF;
 RETURN (WITH visible AS MATERIALIZED (
  SELECT p.*,f.name AS team_name,app.fleet_use_scope(p) AS scope,v.make||' '||v.model AS vehicle,d.company_name AS peer
  FROM app.fleet_vehicle_use_proposals p JOIN app.fleets f ON f.id=p.fleet_id
  LEFT JOIN app.vehicles v ON v.id=p.vehicle_key LEFT JOIN app.drivers d ON d.id=CASE WHEN p.owner_id=me THEN p.recipient_id ELSE p.owner_id END
  WHERE (p.owner_id=me OR p.recipient_id=me)
  AND (f.owner_id=me OR EXISTS(SELECT 1 FROM app.fleet_members m WHERE m.fleet_id=f.id AND m.driver_id=me AND m.removed_at IS NULL))
 ), assessed AS MATERIALIZED (
  SELECT v.*,CASE WHEN v.ended_at IS NOT NULL THEN 'ended'
    WHEN v.accepted_at IS NOT NULL AND v.ends_at<=now() THEN 'completed'
    WHEN v.accepted_at IS NULL AND v.expires_at<=now() THEN 'expired'
    WHEN NOT v.scope THEN 'suspended'
    WHEN v.accepted_at IS NOT NULL THEN 'accepted' ELSE 'pending' END AS status,
    CASE WHEN v.recipient_id=me AND v.accepted_at IS NOT NULL AND v.ended_at IS NULL AND v.ends_at>now() AND v.scope
      THEN CASE WHEN app.fleet_use_agenda_conflict(me,GREATEST(v.starts_at,now()),v.ends_at) THEN 'conflict' ELSE 'clear' END
      ELSE NULL END AS agenda
  FROM visible v
 ), classified AS MATERIALIZED (
  SELECT a.*,CASE WHEN a.status IN ('ended','completed','expired') THEN 'history'
   WHEN a.status='suspended' OR a.agenda='conflict' THEN 'review'
   WHEN a.status='accepted' THEN 'agreed' ELSE 'pending' END AS bucket
  FROM assessed a
 ), matched AS MATERIALIZED (
  SELECT * FROM classified WHERE (p_view='active' AND bucket<>'history') OR p_view=bucket
 ), page_rows AS (
  SELECT * FROM matched ORDER BY (bucket='review') DESC,
   CASE WHEN bucket='history' THEN starts_at END DESC,
   CASE WHEN bucket<>'history' THEN starts_at END ASC,id LIMIT 20 OFFSET (p_page-1)*20
 )
 SELECT jsonb_build_object('checked_at',now(),'page',p_page,'matched',(SELECT count(*) FROM matched),
 'counts',(SELECT jsonb_build_object('active',count(*) FILTER(WHERE bucket<>'history'),'review',count(*) FILTER(WHERE bucket='review'),'pending',count(*) FILTER(WHERE bucket='pending'),'agreed',count(*) FILTER(WHERE bucket='agreed'),'history',count(*) FILTER(WHERE bucket='history')) FROM classified),
 'items',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',id,'fleet',fleet_id,'team',team_name,'direction',CASE WHEN owner_id=me THEN 'sent' ELSE 'received' END,
    'vehicle',CASE WHEN scope THEN vehicle ELSE NULL END,'peer',CASE WHEN scope THEN peer ELSE NULL END,
    'start',starts_at,'end',ends_at,'expires',expires_at,'status',status,'agenda',agenda,'bucket',bucket)
    ORDER BY (bucket='review') DESC,CASE WHEN bucket='history' THEN starts_at END DESC,CASE WHEN bucket<>'history' THEN starts_at END ASC,id) FROM page_rows),'[]'::jsonb)));
END $$;
REVOKE ALL ON FUNCTION app.my_fleet_use_overview(text,int) FROM PUBLIC,app_user;
GRANT EXECUTE ON FUNCTION app.my_fleet_use_overview(text,int) TO app_user;
COMMIT;
