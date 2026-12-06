import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {createGridGraph} from '../docs/graph.js';import {scenarios} from '../docs/grid.js';import {simulate} from '../docs/sim.js';
const db=await createGridGraph(await readFile(new URL('../docs/vendor/relate_bg.wasm',import.meta.url)));
const at=(r,id)=>r.rows.find(l=>l.id===id);
test('Relate removes paths across the synthetic isolated feeder',()=>{
 assert.ok(db.routes(['utility']).some(r=>r.source==='bess'&&r.load==='lab'));
 assert.equal(db.routes(['utility','lab-branch']).some(r=>r.load==='lab'),false);
 assert.equal(db.routes(['utility']).some(r=>r.source==='grid'),false);
});
test('reachable 4 kW load is blocked by power, not connectivity',()=>{
 const r=simulate(db,scenarios.isolated);assert.equal(at(r,'shop').reason,'power');assert.deepEqual(at(r,'shop').path,['bess','bus','shop']);
 assert.equal(at(r,'lab').reason,'topology');
});
test('pack reservation changes 2 kW critical autonomy from 2h to 1h',()=>{
 const cfg=scenarios.isolated;
 const a=simulate(db,cfg),b=simulate(db,{...cfg,reserve:3});
 assert.equal(a.budget,4);assert.equal(a.autonomy,2);
 assert.equal(b.budget,2);assert.equal(b.autonomy,1);
});
test('PV shares load but cannot establish the island reference in this model',()=>{
 assert.ok(simulate(db,{...scenarios.daylight,labOpen:true}).autonomy>2);
 assert.equal(simulate(db,scenarios.noReference).autonomy,0);
 assert.equal(at(simulate(db,scenarios.noReference),'cold').reason,'reference');
});
test('no energy allocated to the grid means critical interruption at night',()=>{
 const r=simulate(db,{...scenarios.isolated,reserve:4});assert.equal(r.autonomy,0);assert.equal(at(r,'cold').reason,'energy');assert.equal(r.timeline[0].energy,0);
});
test('energy and inverter constraints hold in all reserve and scenario combinations',()=>{
 for(const cfg of Object.values(scenarios))for(let reserve=0;reserve<=4;reserve++){
  const r=simulate(db,{...cfg,reserve});
  let prev=r.budget;
  for(const row of r.timeline){
   assert.ok(row.energy>=0&&row.energy<=prev+1e-9);
   assert.ok((prev-row.energy)/.25<=cfg.inverter+.05);prev=row.energy;
  }
 }
});
