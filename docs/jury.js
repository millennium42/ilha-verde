import {createGridGraph} from './graph.js?v=8';
import {simulate} from './sim.js?v=8';
import {scenarios} from './grid.js?v=8';

const $=id=>document.getElementById(id);
const fmt=x=>x.toLocaleString('en-US',{maximumFractionDigits:2});
const names={bess:'Battery',pv:'Solar',bus:'Main bus',north:'North Village',coast:'East Port',dock:'Dock',shop:'Workshop',cold:'Refrigeration'};
const cases={
 path:{title:'Restore the dock',index:'STEP 1 OF 3',prompt:'At the start, the dock is cut off. Close the switch from North Village and leave the main feeder open.',load:'dock',actions:['Close the village-to-port switch','Reopen the village-to-port switch']},
 power:{title:'Why won’t the workshop turn on?',index:'STEP 2 OF 3',prompt:'The workshop needs 4 kW. See what happens when you raise the inverter limit and leave the wiring alone.',load:'shop',actions:['Raise inverter limit to 6 kW','Return inverter limit to 3 kW']},
 energy:{title:'How long will the battery last?',index:'STEP 3 OF 3',prompt:'Refrigeration and communications draw 2 kW together. Try half the battery capacity. Leave the wiring and inverter as they are.',load:'cold',actions:['Use a 2 kWh battery','Return to a 4 kWh battery']},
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
 $('casePrompt').textContent=active==='path'&&changed
  ? 'North Village is now connected to East Port. The main feeder stays open.'
  : card.prompt;
 $('juryAction').textContent=card.actions[Number(changed)];
 const path=row.routes.bess;
 $('graphAnswer').textContent=path?'The battery has a route':'No route to the dock';
 $('graphRoute').replaceChildren(...(path??[]).map(id=>{
  const li=document.createElement('li');li.textContent=names[id]??id;return li;
 }));
 $('graphNote').textContent=active==='path'?'The main feeder stays open. Relate only follows connections whose switches are closed.':'Changing this setting leaves the route alone.';
 const delivered=row.delivered.pv+row.delivered.bess;
 if(active==='energy'){
  $('modelAnswer').textContent=`${fmt(r.autonomy)} h of critical-load autonomy`;
  $('modelNote').textContent=`${fmt(r.budget)} kWh of usable battery energy for 2 kW of critical load.`;
 }else if(row.reason==='served'){
  $('modelAnswer').textContent=`${fmt(delivered)} kW reaches the ${names[card.load].toLowerCase()}`;
  $('modelNote').textContent='That covers the full demand in the first 15 minutes.';
 }else if(row.reason==='power'){
  $('modelAnswer').textContent='The workshop stays off';
  $('modelNote').textContent=`The workshop needs 4 kW. Once the priority loads are on, the inverter has ${fmt(row.batteryPowerLeft)} kW left.`;
 }else{
  $('modelAnswer').textContent='0 kW reaches the dock';
  $('modelNote').textContent='The open connections leave the dock cut off from both sources.';
 }
 $('sourceAnswer').textContent=`First 15 minutes for this load: solar ${fmt(row.delivered.pv)} kW · battery ${fmt(row.delivered.bess)} kW.`;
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
