import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
const folder=mkdtempSync(join(tmpdir(),'travel-test-')), dbPath=join(folder,'qa.sqlite');
let proc, db, base;
async function start(){
  proc=spawn(process.execPath,['server/index.mjs'],{env:{...process.env,PORT:'0',HOST:'127.0.0.1',DB_PATH:dbPath},stdio:['ignore','pipe','inherit']});
  const result=await Promise.race([once(proc.stdout,'data'),once(proc,'exit').then(()=>{throw Error('Server exited before ready')})]);
  base='http://127.0.0.1:'+result[0].toString().match(/localhost:(\d+)/)[1]+'/api/portal/';
}
async function stop(){
  if(proc?.exitCode===null && !proc.signalCode){const ended=once(proc,'exit');proc.kill();await ended;}
}
const input={customerName:'Test party',phone:'0300-000-0000',adults:2,children:1,infants:0,packageId:'pkg-4',notes:'Wheelchair access'};
const book=(opts={})=>fetch(base+'book',{method:'POST',headers:{'Content-Type':'application/json',Connection:'close'},body:JSON.stringify({...input,...opts})});
const track=(bookingNumber,phone=input.phone)=>fetch(base+'track?'+new URLSearchParams({bookingNumber,phone}),{headers:{Connection:'close'}});
let ref;
try {
  await start();
  db=new DatabaseSync(dbPath);
  await test('Visa booking stores all three travellers, with notes and no invented gender',async()=>{
    const res=await book();assert.equal(res.status,200);
    const data=await res.json();ref=data.bookingNumber;
    assert.equal(data.totalAmount,175000);
    const row=db.prepare('SELECT * FROM bookings WHERE booking_number=?').get(ref);
    assert.match(row.destination,/UK.*Schengen/);assert.equal(row.notes,input.notes);
    const p=db.prepare('SELECT * FROM pilgrims WHERE booking_id=?').all(row.id);
    assert.deepEqual(p.map(x=>x.age_group).sort(),['ADULT','ADULT','CHILD']);
    assert.ok(p.every(x=>x.gender==='PENDING'));
  });
  await stop();await start();
  await test('Tracker still shows all three after API restart and omits private fields',async()=>{
    const result=await (await track(ref,'03000000000')).json();
    assert.equal(result.pilgrims.length,3);assert.equal(result.booking.totalAmount,175000);
    assert.doesNotMatch(JSON.stringify(result),/passport|customerPhone|notes|totalCost/i);
    assert.equal((await track(ref,'03000100000')).status,404);
  });
  await test('Infant and child totals match the public package',async()=>{
    const b=await (await book({packageId:'pkg-1',adults:1,children:1,infants:1})).json();
    assert.equal(b.totalAmount,525000);assert.equal((await (await track(b.bookingNumber)).json()).pilgrims[2].ageGroup,'INFANT');
  });
  await test('Invalid counts, mismatched manifest and missing package create no bookings', async()=>{
    const count=()=>db.prepare('SELECT count(*) n FROM bookings').get().n;
    const before=count();
    for (const x of [{adults:0},{infants:-1},{children:1.2},{packageId:'missing'},{travellers:[{ageGroup:'ADULT'}]}])assert.equal((await book(x)).status,400);
    assert.equal(count(),before);
  });
  await test('Existing numbers remain trackable under exact normalised phone matching',async()=>{
    const b=db.prepare('SELECT booking_number,customer_phone FROM bookings WHERE customer_phone<>? LIMIT 1').get(input.phone);
    assert.equal((await track(b.booking_number,b.customer_phone)).status,200);
  });
  await test('SQLite backup and isolated restore retain data and refuse overwrite',async()=>{
    const snap=join(folder,'backup.sqlite'),restored=join(folder,'restored.sqlite');
    const copy=(a,b)=>spawnSync(process.execPath,['scripts/snapshot.mjs',a,b],{encoding:'utf8'});
    const result=copy(dbPath,snap);
    assert.equal(result.status,0,result.stderr);
    assert.equal(copy(snap,restored).status,0);
    assert.notEqual(copy(snap,restored).status,0);
    const check=new DatabaseSync(restored,{readOnly:true});
    assert.equal(check.prepare('SELECT notes FROM bookings WHERE booking_number=?').get(ref).notes,input.notes);
    assert.equal(check.prepare('SELECT count(*) AS n FROM pilgrims p JOIN bookings b ON b.id=p.booking_id WHERE b.booking_number=?').get(ref).n,3);
    check.close();
  });
  await test('Simulated storage failure rolls back all records',async()=>{
    db.exec("CREATE TRIGGER test_abort BEFORE INSERT ON pilgrims BEGIN SELECT RAISE(ABORT, 'intentional QA write failure'); END");
    const phone='0300-123-4567';
    assert.equal((await book({phone})).status,500);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM bookings WHERE customer_phone=?').get(phone).n,0);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM parties WHERE phone=?').get(phone).n,0);
  });
} finally {await stop();db?.close();rmSync(folder,{recursive:true,force:true});}
