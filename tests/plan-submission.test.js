import test from 'node:test';import assert from 'node:assert/strict';
import {validatePlan,chatLink} from '../src/plan-submission.js';
const now=new Date('2026-11-14T10:00:00Z');
const ok={name:'Asha',whatsapp:'+91 98765 43210',where:'Baner',meetingPoint:'Baner hill gate',date:'2026-11-16',startTime:'06:30',maxPeople:'8',summary:'5K easy loop from the gate. Back by 7:30.',consent:'on'};
test('valid member event is stored pending, with a chat link and no separate number',()=>{
 const r=validatePlan(ok,{now});
 assert.equal(r.store,true);assert.equal(r.plan.status,'pending');
 assert.equal(r.plan.link,'https://wa.me/919876543210');
 assert.equal(r.plan.organiser,'Asha');assert.equal(r.plan.area,'Baner');assert.equal(r.plan.venue,'Baner hill gate');
 assert.equal(r.plan.time,'06:30');assert.equal(r.plan.maxPeople,8);
 assert.ok(!JSON.stringify(r.plan).includes('98765 43210'),'the number is not stored as typed');
});
test('a ten digit number gets the India code; anything unusable is refused',()=>{
 assert.equal(chatLink('9876543210'),'https://wa.me/919876543210');
 assert.equal(chatLink('+44 7700 900123'),'https://wa.me/447700900123');
 assert.equal(chatLink(''),'');assert.equal(chatLink('12345'),'');
 assert.match(validatePlan({...ok,whatsapp:'12345'},{now}).errors.join(),/whatsapp/);
});
test('the responsibility box is required',()=>{
 const {consent,...rest}=ok;
 assert.match(validatePlan(rest,{now}).errors.join(),/consent required/);
 assert.equal(validatePlan({...ok,consent:'off'},{now}).store,false);
});
test('max people is optional but bounded to 1-30',()=>{
 assert.equal(validatePlan({...ok,maxPeople:''},{now}).plan.maxPeople,0);
 assert.match(validatePlan({...ok,maxPeople:'31'},{now}).errors.join(),/maxPeople/);
 assert.match(validatePlan({...ok,maxPeople:'2.5'},{now}).errors.join(),/maxPeople/);
});
test('honeypot gets fake success, nothing stored',()=>{const r=validatePlan({...ok,website:'x'},{now});assert.deepEqual([r.ok,r.store],[true,false]);});
test('too-fast submit is silently dropped',()=>{const r=validatePlan(ok,{now,startedAt:now.getTime()-500});assert.equal(r.store,false);assert.equal(r.status,200);});
test('rejects past date, bad time, contact details in the text fields, missing fields',()=>{
 assert.match(validatePlan({...ok,date:'2026-11-01'},{now}).errors.join(),/past/);
 assert.match(validatePlan({...ok,startTime:'25:00'},{now}).errors.join(),/startTime/);
 assert.match(validatePlan({...ok,summary:'call 98765 43210 now'},{now}).errors.join(),/contact/);
 assert.match(validatePlan({...ok,where:'a@b.com'},{now}).errors.join(),/contact/);
 assert.match(validatePlan({},{now}).errors.join(),/name required/);
});
test('rate limit applies',()=>{assert.equal(validatePlan(ok,{now,counters:{ipCountThisHour:9,totalEntries:1}}).status,429);});
