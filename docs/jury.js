import {createGridGraph} from './graph.js?v=8';
import {simulate} from './sim.js?v=8';
import {scenarios} from './grid.js?v=8';

const $=id=>document.getElementById(id);
const fmt=x=>x.toLocaleString('en-US',{maximumFractionDigits:2});
const names={bess:'Battery',pv:'Solar',bus:'Main bus',north:'North Village',coast:'East Port',dock:'Dock',shop:'Workshop',cold:'Refrigeration'};
const cases={
 path:{title:'Restore the dock',index:'STEP 1 OF 3',prompt:'The port’s main feeder is open. Test the interconnection from North Village without closing the main feeder.',load:'dock',actions:['Close the village-to-port switch','Reopen the village-to-port switch']},
 power:{title:'A route is not enough',index:'STEP 2 OF 3',prompt:'The workshop needs 4 kW. Higher-priority loads go first. Change the inverter limit without changing any cables.',load:'shop',actions:['Raise inverter limit to 6 kW','Return inverter limit to 3 kW']},
 energy:{title:'Power is not stored energy',index:'STEP 3 OF 3',prompt:'Refrigeration and communications together draw 2 kW. Change battery capacity while keeping the same routes and inverter.',load:'cold',actions:['Use a 2 kWh battery','Return to a 4 kWh battery']},
};
let active='path',changed=false,db;
function draw(){
 const card=cases[active];
 const cfg=active==='path'
  ? {...scenarios.expanded,openLines:scenarios.expanded.openLines.filter(id=>!changed||id!=='tie-north-coast')}
  : {...scenarios.isolated,inverter:active==='power'&&changed?6:3,capacity:active==='energy'&&changed?2:4};
 const r=simulate(db,cfg),row=r.rows.find(l=>l.id===card.load);
 $('caseIndex').textContent=card.index;
 $('caseName').textContent=card.title;
 $('casePrompt').textContent=card.prompt;
 $('juryAction').textContent=card.actions[Number(changed)];
 const path=row.routes.bess;
 $('graphAnswer').textContent=path?'Battery route found':'No route to the dock';
 $('graphRoute').replaceChildren(...(path??[]).map(id=>{
  const li=document.createElement('li');li.textContent=names[id]??id;return li;
 }));
 $('graphNote').textContent=active==='path'?'The main port feeder remains open in both states. Relate recalculates the route through closed connections.':'The route stays the same in both states.';
 const delivered=row.delivered.pv+row.delivered.bess;
 if(active==='energy'){
  $('modelAnswer').textContent=`${fmt(r.autonomy)} h of critical-load autonomy`;
  $('modelNote').textContent=`${fmt(r.budget)} kWh of usable battery energy for 2 kW of critical load.`;
 }else if(row.reason==='served'){
  $('modelAnswer').textContent=`${fmt(delivered)} kW reaches the ${names[card.load].toLowerCase()}`;
  $('modelNote').textContent='The selected load is fully supplied in the first 15-minute interval of this model.';
 }else if(row.reason==='power'){
  $('modelAnswer').textContent='The workshop is not supplied';
  $('modelNote').textContent=`It needs 4 kW. Only ${fmt(row.batteryPowerLeft)} kW remains on the inverter after higher-priority loads.`;
 }else{
  $('modelAnswer').textContent='0 kW reaches the dock';
  $('modelNote').textContent='Without a route, the model supplies no power to the dock.';
 }
 $('sourceAnswer').textContent=`Selected load, first 15 minutes: solar ${fmt(row.delivered.pv)} kW · battery ${fmt(row.delivered.bess)} kW.`;
 for(const btn of document.querySelectorAll('[data-case]')){
  if(btn.dataset.case===active)btn.setAttribute('aria-current','step');
  else btn.removeAttribute('aria-current');
 }
}
try{
 db=await createGridGraph();
 for(const btn of document.querySelectorAll('[data-case]'))btn.onclick=()=>{active=btn.dataset.case;changed=false;draw();};
 $('juryAction').onclick=()=>{changed=!changed;draw();};
 draw();$('juryConsole').hidden=false;$('juryStatus').hidden=true;
}catch(err){$('juryStatus').textContent=`Could not start the local Relate database: ${err.message}`;}
