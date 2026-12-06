import {assets,lines,scenarios} from './grid.js';
import {createGridGraph} from './graph.js';
import {simulate,HORIZON} from './sim.js?v=2';
const $=id=>document.getElementById(id),fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
const e=(tag,t,cls)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;if(cls)n.className=cls;return n;};
const s=(tag,attrs)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
let id='isolated',chosen='lab',db;
const reason={served:'Atendida',topology:'Sem caminho',power:'Limite de potência',energy:'Energia insuficiente',reference:'Sem referência de rede'};
const names=Object.fromEntries(assets.map(a=>[a.id,a.name]));
function textSvg(parent,t,x,y,cls){const a=s('text',{x,y,class:cls??''});a.textContent=t;parent.append(a);}
function diagram(result,cfg){
 const svg=$('network'),title=s('title',{id:'svg-title'});
 title.textContent='Topologia simulada. Linhas fortes são fontes que entregaram potência à carga no primeiro intervalo.';
 svg.replaceChildren(title);
 const row=result.rows.find(l=>l.id===chosen);
 const sources=[['pv','Solar'],['bess','Bateria']];
 const uses=(path,edge)=>path?.some((id,i)=>id===edge.from&&path[i+1]===edge.to);
 for(const line of lines){
  const a=assets.find(x=>x.id===line.from),b=assets.find(x=>x.id===line.to);
  const off=line.id==='utility'||(cfg.labOpen&&line.id==='lab-branch');
  const routes=sources.filter(([key])=>uses(row?.routes[key],line));
  const suppliers=routes.filter(([key])=>row.delivered[key]>0);
  const style=off?'open':suppliers.length===2?'supplied-both':suppliers.length===1?`supplied-${suppliers[0][0]}`:routes.length?'available':'';
  const mid=a.x+Math.round((b.x-a.x)*.53);
  svg.append(s('polyline',{points:`${a.x},${a.y} ${mid},${a.y} ${mid},${b.y} ${b.x},${b.y}`,class:'wire '+style}));
  if(off)textSvg(svg,'ABERTO',mid-30,b.y-8,'edge-tag');
 }
 for(const a of assets){
  const w=a.id==='pcc'?132:138,x=a.x-w/2,y=a.y-15;
  svg.append(s('rect',{x,y,width:w,height:30,rx:3,class:a.id===chosen?'selected':''}));
  const t=s('text',{x:a.x,y:a.y+5,'text-anchor':'middle'});t.textContent=a.name;svg.append(t);
 }
 const r=$('route');r.replaceChildren();
 if(!row)return;
 const heading=e('strong',`${row.name} · ${reason[row.reason]}`);
 const detail=row.reason==='topology'?'O ramal aberto interrompe o caminho até as fontes locais.':row.reason==='power'?`A bateria teria que fornecer ${fmt(row.needBattery)} kW, mas só restavam ${fmt(row.batteryPowerLeft)} kW no inversor após as cargas de maior prioridade.`:row.reason==='reference'?'Há caminho elétrico, mas falta a referência necessária para energizar a ilha.':row.reason==='energy'?`A bateria teria que fornecer ${fmt(row.needBattery)} kW por 15 min (${fmt(row.needBattery/4)} kWh), mas só restavam ${fmt(row.batteryEnergyLeft)} kWh para esta carga.`:'No primeiro intervalo, a potência entregue cobre a demanda desta carga.';
 const power=e('dl',undefined,'source-power');
 for(const [key,label] of sources){
  const group=e('div');group.append(e('dt',label+' entregou'),e('dd',fmt(row.delivered[key])+' kW'));power.append(group);
 }
 const list=e('ul',undefined,'route-list');
 for(const [key,label] of sources)if(row.routes[key])list.append(e('li',`${label}: ${row.routes[key].map(id=>names[id]).join(' → ')}${row.delivered[key]>0?' (forneceu potência)':' (rota disponível, sem fornecimento)'}`));
 r.append(heading,e('p',detail),power,e('div',list.children.length?'Rotas elétricas disponíveis':'Nenhuma rota elétrica disponível','route-title'));
 if(list.children.length)r.append(list);
}
function draw(){
 const cfg={...scenarios[id],reserve:+$('reserve').value,inverter:+$('inverter').value};
 const r=simulate(db,cfg),next=Math.min(cfg.reserve+1,4),more=simulate(db,{...cfg,reserve:next});
 const duration=x=>x.censored?`Pelo menos ${HORIZON} h`:`${fmt(x.autonomy)} h`;
 $('reserveVal').textContent=`${cfg.reserve} de 4`;$('autonomy').textContent=duration(r);
 $('delta').textContent=next===cfg.reserve?'Todos os packs estão reservados.':`Reservar mais um pack: ${duration(more)} de autonomia das cargas críticas.`;
 $('energy').textContent=`${fmt(r.budget)} kWh`;
 $('params').replaceChildren(...[['Solar na simulação',`${fmt(cfg.solar)} kW`],['Referência da ilha',cfg.forming?'Ativa':'Ausente'],['Ramal do laboratório',cfg.labOpen?'Aberto':'Conectado']].map(([k,v])=>{const d=e('div');d.append(e('dt',k),e('dd',v));return d;}));
 for(const button of $('cases').children)button.setAttribute('aria-pressed',String(button.dataset.id===id));
 $('loads').replaceChildren(...r.rows.map(row=>{
  const d=e('div',undefined,'loadrow'),b=e('button',row.name);b.type='button';b.dataset.load=row.id;b.setAttribute('aria-pressed',String(row.id===chosen));
  b.onclick=()=>{chosen=row.id;for(const x of $('loads').querySelectorAll('button'))x.setAttribute('aria-pressed',String(x.dataset.load===chosen));diagram(r,cfg);};
  d.append(b,e('span',`${fmt(row.kw)} kW`),e('span',reason[row.reason],`flag ${row.reason==='served'?'ok':''}`));return d;
 }));
 $('timeline').replaceChildren(...r.timeline.map(t=>{const n=e('span',undefined,'bar');n.style.height=Math.min(100,t.energy/8*100)+'%';return n;}));
 diagram(r,cfg);$('results').hidden=false;$('status').textContent='';
}
try{
 db=await createGridGraph();
 for(const [key,scenario] of Object.entries(scenarios)){
  const b=e('button');b.type='button';b.dataset.id=key;b.append(e('strong',scenario.title),e('small',scenario.desc));$('cases').append(b);
  b.onclick=()=>{id=key;chosen=key==='noReference'?'cold':'lab';$('reserve').value=scenario.reserve;$('inverter').value=scenario.inverter;draw();};
 }
 $('reserve').oninput=draw;$('inverter').onchange=draw;draw();
}catch(err){$('status').textContent='Não foi possível abrir a simulação: '+err.message;}
