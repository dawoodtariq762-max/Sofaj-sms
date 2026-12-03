module.exports=function(db){
 const invalid=db.get("SELECT id FROM users u WHERE role='manager' OR (role IN ('agent','client') AND NOT EXISTS(SELECT 1 FROM users p WHERE p.id=u.parent_id AND p.role=CASE u.role WHEN 'agent' THEN 'admin' ELSE 'agent' END)) LIMIT 1");
 const badNumber=db.get("SELECT id FROM numbers n WHERE manager_id IS NOT NULL OR (agent_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM users a WHERE a.id=n.agent_id AND role='agent')) OR (client_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM users c WHERE c.id=n.client_id AND role='client' AND c.parent_id=n.agent_id)) LIMIT 1");
 if(invalid||badNumber)throw Error('Ownership migration required. Run scripts/migrate-hierarchy.js plan and apply offline before starting.');
};
