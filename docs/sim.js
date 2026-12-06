import {assets,kw} from './grid.js';
const loads=assets.filter(a=>a.kind==='load').sort((a,b)=>a.priority-b.priority);
export const STEP=0.25, HORIZON=8, PACKS=4, PACK_KWH=2;
export function simulate(topology,cfg){
 const budget=(PACKS-cfg.reserve)*PACK_KWH;
 const raw=topology.routes(cfg.labOpen?['utility','lab-branch']:['utility']);
 const paths=new Map(raw.filter(x=>x.source==='bess').map(x=>[x.load,x.path]));
 const solarPaths=new Set(raw.filter(x=>x.source==='pv').map(x=>x.load));
 let energy=budget;
 const rows=[],timeline=[];
 for(let h=0;h<HORIZON;h+=STEP){
  const batteryAvailable=Math.min(cfg.inverter,energy/STEP);
  const solar=!cfg.forming?0:cfg.solar;
  let pvUsed=0,batteryUsed=0,total=0;
  const active=[];
  const step=loads.map(l=>{
    let reason,path=paths.get(l.id),needBattery=0,pvForLoad=0;
    if(!path)reason='topology';
    else if(!cfg.forming)reason='reference';
    else {
      pvForLoad=solarPaths.has(l.id)?Math.min(l.kw,Math.max(0,solar-pvUsed)):0;
      needBattery=l.kw-pvForLoad;
      if(needBattery>cfg.inverter-batteryUsed+1e-9)reason='power';
      else if(needBattery>batteryAvailable-batteryUsed+1e-9)reason='energy';
      else{
       reason='served';active.push(l.id);pvUsed+=pvForLoad;batteryUsed+=needBattery;total+=l.kw;
      }
    }
    return {...l,reason,path,needBattery,pvForLoad};
  });
  if(h===0)rows.push(...step);
  energy=Math.max(0,energy-batteryUsed*STEP);
  timeline.push({h,energy:kw(energy),power:kw(total),active});
 }
 const critical=['cold','comms'];
 const lost=timeline.find(t=>critical.some(id=>!t.active.includes(id)));
 return {budget,rows,timeline,autonomy:lost?.h??HORIZON,censored:!lost};
}
