import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {createGridGraph} from '../docs/graph.js';import {scenarios,baselineOpen,branchFor} from '../docs/grid.js';import {simulate} from '../docs/sim.js';
const db=await createGridGraph(await readFile(new URL('../docs/vendor/relate_bg.wasm',import.meta.url)));
const at=(r,id)=>r.rows.find(l=>l.id===id);
test('Relate removes paths across the synthetic isolated feeder',()=>{
 assert.ok(db.routes(['utility']).some(r=>r.source==='bess'&&r.load==='lab'));
 assert.equal(db.routes(['utility',...baselineOpen,'lab-branch']).some(r=>r.load==='lab'),false);
 assert.equal(db.routes(['utility']).some(r=>r.source==='grid'),false);
});
test('reachable 4 kW load is blocked by power, not connectivity',()=>{
 const r=simulate(db,scenarios.isolated);assert.equal(at(r,'shop').reason,'power');assert.deepEqual(at(r,'shop').path,['bess','bus','shop']);
 assert.equal(at(r,'lab').reason,'topology');
});
test('battery capacity changes 2 kW critical autonomy from 2h to 1h',()=>{
 const cfg=scenarios.isolated;
 const a=simulate(db,cfg),b=simulate(db,{...cfg,capacity:2});
 assert.equal(a.budget,4);assert.equal(a.autonomy,2);
 assert.equal(b.budget,2);assert.equal(b.autonomy,1);
});
test('PV shares load but cannot establish the island reference in this model',()=>{
 assert.ok(simulate(db,{...scenarios.daylight,labOpen:true}).autonomy>2);
 assert.equal(simulate(db,scenarios.noReference).autonomy,0);
 assert.equal(at(simulate(db,scenarios.noReference),'cold').reason,'reference');
});
test('no energy allocated to the grid means critical interruption at night',()=>{
 const r=simulate(db,{...scenarios.isolated,capacity:0});assert.equal(r.autonomy,0);assert.equal(at(r,'cold').reason,'energy');assert.equal(r.timeline[0].energy,0);
});
test('energy and inverter constraints hold in all battery capacity and scenario combinations',()=>{
 for(const cfg of Object.values(scenarios))for(let capacity=0;capacity<=16;capacity+=2){
  const r=simulate(db,{...cfg,capacity});
  let prev=r.budget;
  for(const row of r.timeline){
   assert.ok(row.energy>=0&&row.energy<=prev+1e-9);
   assert.ok((prev-row.energy)/.25<=cfg.inverter+.05);prev=row.energy;
  }
 }
});

test('available battery route does not imply battery supplies refrigeration in daylight',()=>{
 const c=at(simulate(db,scenarios.daylight),'cold');
 assert.deepEqual(c.routes,{bess:['bess','bus','cold'],pv:['pv','bus','cold']});
 assert.deepEqual(c.delivered,{pv:1.5,bess:0});
});
test('a served load may receive mixed supply and conservation holds',()=>{
 const c=at(simulate(db,{...scenarios.daylight,solar:1}),'cold');
 assert.deepEqual(c.delivered,{pv:1,bess:.5});
 assert.equal(c.delivered.pv+c.delivered.bess,c.kw);
});
test('a rejected load reports zero delivery and its available inverter margin',()=>{
 const c=at(simulate(db,scenarios.isolated),'shop');
 assert.equal(c.needBattery,4);assert.equal(c.batteryPowerLeft,1);
 assert.deepEqual(c.delivered,{pv:0,bess:0});assert.ok(c.routes.bess);
});
test('isolated feeder has neither available source route nor delivered power',()=>{
 const c=at(simulate(db,scenarios.isolated),'lab');
 assert.equal(c.routes.bess,undefined);assert.equal(c.routes.pv,undefined);
 assert.deepEqual(c.delivered,{pv:0,bess:0});
});
test('every local feeder can be opened independently in the Relate query',()=>{
 const branch=branchFor;
 for(const [id,line] of Object.entries(branch)){
  const r=simulate(db,{...scenarios.evening,openLines:[line]});
  assert.equal(at(r,id).reason,'topology');
  assert.equal(at(r,id).routes.bess,undefined);
  for(const other of Object.keys(branch).filter(key=>key!==id))assert.ok(at(r,other).routes.bess);
 }
});
test('manual load off keeps its route and saves energy',()=>{
 const cfg={...scenarios.evening,openLines:[...baselineOpen,'lab-branch'],disabledLoads:['cold']};
 const r=simulate(db,cfg);
 assert.equal(at(r,'cold').reason,'manual');
 assert.ok(at(r,'cold').routes.bess);
 assert.deepEqual(at(r,'cold').delivered,{pv:0,bess:0});
 assert.equal(r.timeline[0].energy,3.88);
 assert.equal(r.autonomy,0); // Both critical loads must be active.
});
test('time snapshots reflect the selected interval',()=>{
 const r=simulate(db,{...scenarios.isolated,capacity:4});
 assert.equal(r.budget,4);
 assert.equal(r.snapshots.length,32);
 assert.equal(r.snapshots[7].energyBefore,0.5);
 assert.equal(r.snapshots[8].energyBefore,0);
 assert.equal(r.snapshots[8].rows.find(l=>l.id==='cold').reason,'energy');
 assert.equal(simulate(db,{...scenarios.isolated,capacity:0}).budget,0);
});

test('two interties restore the lab through a different path while its main feed stays open',()=>{
 const cfg=scenarios.reroute;
 const stage=n=>simulate(db,{...cfg,openLines:cfg.openLines.filter(x=>!n.includes(x))});
 assert.equal(at(stage([]),'lab').reason,'topology');
 assert.equal(at(stage(['health-tie']),'lab').reason,'topology');
 const lab=at(stage(['health-tie','tech-tie']),'lab');
 assert.equal(lab.reason,'served');
 assert.deepEqual(lab.routes.bess,['bess','bus','health','civic','tech','lab']);
 assert.equal(lab.delivered.bess+lab.delivered.pv,0.6);
});
test('an open equipment feeder blocks even the alternate network and a disabled device keeps its graph route',()=>{
 const cfg={...scenarios.reroute,openLines:['lab-branch','civic-feed']};
 const blocked=at(simulate(db,{...cfg,openLines:[...cfg.openLines,'lab-terminal']}),'lab');
 assert.equal(blocked.reason,'topology');
 const manual=at(simulate(db,{...cfg,disabledLoads:['lab']}),'lab');
 assert.equal(manual.reason,'manual');
 assert.ok(manual.routes.bess.includes('civic'));
 assert.deepEqual(manual.delivered,{pv:0,bess:0});
});

test('new districts are real graph assets and the port can recover through Vila Norte',()=>{
 const cfg=scenarios.expanded;
 assert.equal(at(simulate(db,cfg),'dock').reason,'topology');
 const transferred=at(simulate(db,{...cfg,openLines:cfg.openLines.filter(x=>x!=='tie-north-coast')}),'dock');
 assert.equal(transferred.reason,'served');
 assert.deepEqual(transferred.routes.pv,['pv','bus','north','coast','dock']);
});

test('opening an alternate route can reach all port loads without powering all of them',()=>{
 const cfg=scenarios.expanded;
 const result=simulate(db,{...cfg,openLines:cfg.openLines.filter(x=>x!=='tie-north-coast')});
 const port=['dock','ice','beacon','office','radio'].map(id=>at(result,id));
 assert.equal(port.filter(l=>l.routes.pv||l.routes.bess).length,5);
 assert.deepEqual(port.filter(l=>l.reason==='served').map(l=>l.id),['dock','beacon','office']);
 assert.deepEqual(port.filter(l=>l.reason==='power').map(l=>l.id),['ice','radio']);
});
