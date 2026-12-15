// Node 24. Create an independent SQLite copy for backup or isolated restore.
// Never overwrite a workspace. Protect the copy like the original database.
import { DatabaseSync, backup } from 'node:sqlite';
import { chmodSync, closeSync, openSync, unlinkSync } from 'node:fs';
const [source, destination]=process.argv.slice(2);
if(!source || !destination) throw Error('Usage: node scripts/snapshot.mjs source.sqlite new-copy.sqlite');
const db=new DatabaseSync(source,{readOnly:true});
let reserved=false;
function check(d){
  if(d.prepare('PRAGMA integrity_check').get().integrity_check!=='ok') throw Error('Integrity check failed');
  if(d.prepare('PRAGMA foreign_key_check').get()) throw Error('Broken foreign key');
  const tables=d.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(t=>t.name);
  for(const key of ['bookings','pilgrims','accounts','agency_settings','parties','sales_invoices','vouchers']) {
    if(!tables.includes(key)) throw Error('Missing TravelLedger table '+key);
  }
  return tables.map(name=>[name,d.prepare('SELECT COUNT(*) AS n FROM "'+name.replaceAll('"','""')+'"').get().n]);
}
try {
  const counts=check(db);
  closeSync(openSync(destination,'wx',0o600));reserved=true;
  await backup(db,destination);
  chmodSync(destination,0o600);
  const copy=new DatabaseSync(destination,{readOnly:true});
  try {
    if(JSON.stringify(check(copy))!==JSON.stringify(counts)) throw Error('Count mismatch. Pause writes before copying.');
  } finally {copy.close();}
  console.log('Verified SQLite copy across '+counts.length+' tables. Original left intact.');
} catch(error){
  if(reserved) unlinkSync(destination);
  throw error;
} finally {db.close();}
