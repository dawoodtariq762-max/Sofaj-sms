'use strict';
// Offline, read-only by default. Input maps are keyed by immutable database IDs.
require('dotenv').config();
const fs=require('fs'), SQLite=require('better-sqlite3');
const [mode,file,mapfile]=process.argv.slice(2);
if(!['plan','apply'].includes(mode)||!file||(mode==='apply'&&!mapfile))throw Error('Usage: node scripts/migrate-hierarchy.js plan DATABASE | apply DATABASE approved.json');
const db=new SQLite(file,{fileMustExist:true,readonly:mode==='plan'});
function plan(map={}){
 const users=new Map(db.prepare('SELECT id,role,parent_id FROM users').all().map(u=>[u.id,u]));
 const moves=[],alloc=[],errors=[],required={agents:{},clients:{},numbers:{}};
 function pick(group,id,role){required[group][id]=null;const v=map[group]?.[id];if(!Number.isSafeInteger(v)||users.get(v)?.role!==role){errors.push(`${group}.${id} needs a valid ${role} ID`);return null}return v}
 for(const u of users.values()){
   const p=users.get(u.parent_id);let target;
   if(u.role==='agent'&&p?.role!=='admin'){const a=p?.role==='manager'&&users.get(p.parent_id);target=a?.role==='admin'?a.id:pick('agents',u.id,'admin')}
   if(u.role==='client'&&p?.role!=='agent')target=pick('clients',u.id,'agent');
   if(target){moves.push([target,u.id]);u.parent_id=target}
 }
 for(const n of db.prepare('SELECT id,manager_id,agent_id,client_id FROM numbers WHERE manager_id IS NOT NULL OR client_id IS NOT NULL OR agent_id IS NOT NULL').iterate()){
   let aid=n.agent_id;const c=users.get(n.client_id);
   if(n.client_id!=null&&c?.role!=='client'){errors.push(`Missing client for number ${n.id}`);continue}
   if(c){if(c.parent_id!==aid&&aid!=null){const choice=pick('numbers',n.id,'agent');if(choice!==c.parent_id)errors.push(`Number ${n.id} must match client ${c.id}'s approved agent`)}aid=c.parent_id}
   else if(users.get(aid)?.role!=='agent')aid=pick('numbers',n.id,'agent');
   if(n.manager_id!=null||aid!==n.agent_id)alloc.push([aid,n.id]);
 }
 for(const [group,entries] of Object.entries(map)){if(!(group in required))throw Error('Unknown map group: '+group);for(const id of Object.keys(entries))if(!(id in required[group]))throw Error(`Unexpected or stale mapping ${group}.${id}`)}
 return {moves,alloc,errors,required};
}
if(mode==='plan'){const p=plan();console.log(JSON.stringify({automaticUserMoves:p.moves,numberChanges:p.alloc.length,errors:p.errors,ownerMap:p.required},null,2))}else db.transaction(()=>{
 const p=plan(JSON.parse(fs.readFileSync(mapfile,'utf8')));if(p.errors.length)throw Error(p.errors.join('\n'));
 const move=db.prepare('UPDATE users SET parent_id=? WHERE id=?'),assign=db.prepare('UPDATE numbers SET agent_id=?,manager_id=NULL WHERE id=?');for(const v of p.moves)move.run(...v);for(const v of p.alloc)assign.run(...v);
 db.exec("UPDATE users SET active=0,role='archived_manager' WHERE role='manager'");
 require('../backend/hierarchy-preflight')({get:sql=>db.prepare(sql).get()});
 console.log(`Migrated ${p.moves.length} user links and ${p.alloc.length} number assignments. Historical records untouched.`);
}).immediate();db.close();
