import {assets,kw,baselineOpen} from './grid.js?v=6';
const loads=assets.filter(a=>a.kind==='load').sort((a,b)=>a.priority-b.priority);
export const STEP=0.25, HORIZON=8, PACKS=4, PACK_KWH=2;
export function openConnections(cfg){
 return [...new Set(['utility',...(cfg.openLines??([...baselineOpen,...(cfg.labOpen?['lab-branch']:[])]))])];
}
export function simulate(topology,cfg){
 const budget=Math.max(0,(cfg.packCount??PACKS)-cfg.reserve)*PACK_KWH;
 const raw=topology.routes(openConnections(cfg));
 const disabled=new Set(cfg.disabledLoads??[]);
 const paths=new Map(),solarPaths=new Map();
 for(const {source,load,path} of raw){
  const target=source==='bess'?paths:source==='pv'?solarPaths:null;
  const prev=target?.get(load);
  if(target&&(!prev||path.length<prev.length))target.set(load,path);
 }
 let energy=budget;
 const rows=[],timeline=[],snapshots=[];
 for(let h=0;h<HORIZON;h+=STEP){
  const batteryAvailable=Math.min(cfg.inverter,energy/STEP);
  const solar=!cfg.forming?0:cfg.solar;
  let pvUsed=0,batteryUsed=0,total=0;
  const active=[];
  const step=loads.map(l=>{
    let reason,path=paths.get(l.id),needBattery=0,pvForLoad=0;
    const routes={bess:path,pv:solarPaths.get(l.id)};
    const batteryPowerLeft=Math.max(0,cfg.inverter-batteryUsed);
    const batteryEnergyLeft=Math.max(0,energy-batteryUsed*STEP);
    if(disabled.has(l.id))reason='manual';
    else if(!path)reason='topology';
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
    const delivered={pv:reason==='served'?kw(pvForLoad):0,bess:reason==='served'?kw(needBattery):0};
    return {...l,reason,path,routes,delivered,needBattery,pvForLoad,batteryPowerLeft,batteryEnergyLeft};
  });
  if(h===0)rows.push(...step);
  snapshots.push({h,energyBefore:kw(energy),rows:step});
  energy=Math.max(0,energy-batteryUsed*STEP);
  timeline.push({h,energy:kw(energy),power:kw(total),active});
 }
 const critical=['cold','comms'];
 const lost=timeline.find(t=>critical.some(id=>!t.active.includes(id)));
 return {budget,rows,timeline,snapshots,autonomy:lost?.h??HORIZON,censored:!lost};
}
