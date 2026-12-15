import test from 'node:test';
import assert from 'node:assert/strict';
import {ticketRows} from '../src/ticketCsv.ts';
const p=[{name:'Acme, Inc',type:'CUSTOMER',id:'1'},{name:'Sky',type:'SUPPLIER',id:'2'}];
const row='2026-12-13,"Acme, Inc",PNR1,T001,Test Person,ISB-DXB,Sky,5.25,6.00';
test('Quoted comma resolves exact customer and decimal values',()=>{
 const [r]=ticketRows(row,p,[]);assert.equal(r.customer.id,'1');assert.equal(r.costPrice,5.25);assert.equal(r.salePrice,6);
});
test('Missing, ambiguous, partial and wrong-type matches fail before import',()=>{
 for(const name of ['Acme','None','Sky'])assert.throws(()=>ticketRows(row.replace('Acme, Inc',name),p,[]));
 assert.throws(()=>ticketRows(row,[...p,p[0]],[]));
});
test('Existing or repeated ticket number blocks batch',()=>{
 assert.throws(()=>ticketRows(row,p,['t001']));assert.throws(()=>ticketRows(row+'\n'+row,p,[]));
});
test('Missing price, invalid cost or malformed dates are rejected',()=>{
 for(const r of [row.slice(0,-5),row.replace('5.25','bad'),row.replace('12-13','02-30')])assert.throws(()=>ticketRows(r,p,[]));
});
