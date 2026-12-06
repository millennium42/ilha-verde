import {assets,lines,scenarios} from './grid.js';
import {createGridGraph} from './graph.js';
import {simulate,HORIZON} from './sim.js';
const $=id=>document.getElementById(id),fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
const e=(tag,t,cls)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;if(cls)n.className=cls;return n;};
const s=(tag,attrs)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
let id='isolated',chosen='lab',db;
const reason={served:'Atendida',topology:'Sem caminho',power:'Limite de potência',energy:'Energia insuficiente',reference:'Sem referência de rede'};
const names=Object.fromEntries(assets.map(a=>[a.id,a.name]));
function textSvg(parent,t,x,y,cls){const a=s('text',{x,y,class:cls??''});a.textContent=t;parent.append(a);}
function diagram(result,cfg){
 const svg=$('network'),title=s('title',{id:'svg-title'});title.textContent='Topologia simulada, ramais e caminho da carga selecionada';svg.replaceChildren(title);
 const row=result.rows.find(l=>l.id===chosen),path=row?.path??[];
 for(const line of lines){
  const a=assets.find(x=>x.id===line.from),b=assets.find(x=>x.id===line.to);
  const off=line.id==='utility'||(cfg.labOpen&&line.id==='lab-branch');
  const active=path.some((p,i)=>p===a.id&&path[i+1]===b.id);
  const mid=a.x+Math.round((b.x-a.x)*.53);
  svg.append(s('polyline',{points:`${a.x},${a.y} ${mid},${a.y} ${mid},${b.y} ${b.x},${b.y}`,class:'wire'+(off?' open':active?' focus':'')}));
  if(off)textSvg(svg,'ABERTO',mid-30,b.y-8,'edge-tag');
 }
 for(const a of assets){
  const w=a.id==='pcc'?132:138,x=a.x-w/2,y=a.y-15;
  svg.append(s('rect',{x,y,width:w,height:30,rx:3,class:a.id===chosen?'selected':''}));
  const t=s('text',{x:a.x,y:a.y+5,'text-anchor':'middle'});t.textContent=a.name;svg.append(t);
 }
 const r=$('route');r.replaceChildren();
 if(row){const detail=row.reason==='topology'?'Nenhuma rota ativa liga a fonte local a esta carga.':row.reason==='power'?'Existe caminho, mas a potência restante do inversor não cobre a demanda.':row.reason==='reference'?'Existe caminho, mas a fonte modelada não estabelece a referência da ilha.':row.reason==='energy'?'Existe caminho, mas falta energia útil pra este intervalo.':'O caminho existe e os limites do modelo permitem atender a carga.';
 r.append(e('strong',`${row.name} · ${reason[row.reason]}`),e('div',detail));if(path.length)r.append(e('div',path.map(p=>names[p]).join(' → ')));}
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
