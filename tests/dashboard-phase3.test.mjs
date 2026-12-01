import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {cases} from './engine-baseline.mjs';
import '../site/assets/dashboard.js';
const api=globalThis.CVPDashboard, childId='synthetic-A',day='2024-02-29';
const row=(id,date,extras={})=>({childId,id,date,order:1,programme:'g',unit:'visit',title:{en:id,bn:id},warnings:[],...extras});
const model=(rows,record={},programme='a')=>api.derive({childId,recordSnapshot:record,engineRows:rows,programme,asOfDhakaDate:day});
const flag={kind:'warning',en:'Fixture caution',bn:'যাচাই'},review={...flag,kind:'review'};
test('Bangladesh midnight and leap-day boundaries use civil dates',()=>{
  assert.equal(api.dhakaDay(new Date('2024-02-28T17:59:59.999Z')),'2024-02-28');
  assert.equal(api.dhakaDay(new Date('2024-02-28T18:00:00Z')),day);
  const rows=['2023-12-31',day,'2024-03-01','2024-03-30','2024-03-31'].map((d,i)=>row('r'+i,d));
  const m=model(rows);assert.deepEqual(m.timeline.map(r=>r.status),['past_due','due_today','upcoming','upcoming','later']);
  assert.equal(m.metrics.upcoming,2);assert.equal(m.metrics.next.id,'r1');
});
test('five slots, ties, combined duplicates, programmes, invisible history and all warning classes',()=>{
  const rows=[row('z',day),row('a',day),row('b',day,{order:0}),row('past','2024-02-28'),
    row('future','2024-03-01'),row('sixth','2025-01-02',{programme:'p',warnings:[flag]}),row('future','2024-03-01'),
    row('hidden',day,{visible:false}),row('unknown',null),row('invalid','2024-02-31'),
    row('provisional',day,{warnings:[review]}),row('complete',null,{warnings:[flag]}),row('note',day,{warnings:[{kind:'note'}]})];
  const before=JSON.stringify(rows), m=model(rows,{done:{complete:true}});
  assert.deepEqual(m.timeline.map(r=>r.id),['past','b','a','note','z']);
  assert.equal(m.metrics.total,11);assert.equal(m.metrics.completed,1);assert.equal(m.metrics.needs_review,3);
  assert.equal(m.metrics.flagged,1);assert.equal(m.attention.length,5);assert.equal(JSON.stringify(rows),before);
  assert.equal(model(rows,{},'p').metrics.total,1);
  assert.equal(model([row('x',day,{childId:'other'})]).unavailableState,'engine');
});
test('all completed, review only, later only and empty engine stay distinct',()=>{
  const all=model([row('x',day,{warnings:[review]})],{done:{x:true}});
  assert.equal(all.metrics.completed,1);assert.deepEqual(all.timeline,[]);assert.equal(all.attention.length,1);
  const uncertain=model([row('x','')]);assert.equal(uncertain.metrics.needs_review,1);assert.equal(uncertain.metrics.next,null);
  const later=model([row('x','2024-12-31')]);assert.equal(later.metrics.next.id,'x');assert.equal(later.metrics.upcoming,0);
  assert.equal(model([]).unavailableState,'engine');
});
test('scoped engine adapter preserves all 93 frozen effective dates, visibility, sources and warning text',()=>{
  const html=fs.readFileSync(new URL('../site/index.html',import.meta.url),'utf8');
  const ctx=vm.createContext({});vm.runInContext(html.slice(html.indexOf('var T='),html.indexOf('function nm()')),ctx);
  vm.runInContext(fs.readFileSync(new URL('../site/assets/dashboard.js',import.meta.url),'utf8'),ctx);
  const baseline=JSON.parse(fs.readFileSync(new URL('./v1.10-engine.json',import.meta.url)));
  const active=JSON.stringify(ctx.S);let count=0;
  for(const [i,record] of cases.entries()){
    const raw=JSON.stringify(record);
    const rows=ctx.CVPDashboard.engineRows(childId,record,'a','2026-11-25');
    const expected=baseline[i].map(r=>[r.id,r.date,r.source,r.warnings]);
    const actual=rows.map(r=>[r.id,r.date,r.source,r.warnings.filter(w=>!w.en.startsWith('An actual date')).map(w=>w.en+' / '+w.bn)]);
    assert.deepEqual(JSON.parse(JSON.stringify(actual)),expected);
    assert.equal(JSON.stringify(record),raw);count+=rows.length;
    const gov=ctx.CVPDashboard.engineRows(childId,record,'g',day);assert.equal(gov.find(r=>r.id==='g1').unit,'visit');
    assert.ok(gov.every(r=>r.programme==='g'));
  }
  assert.equal(count,93);assert.equal(JSON.stringify(ctx.S),active);
});
