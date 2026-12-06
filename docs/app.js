import {assets,lines,scenarios} from './grid.js';
import {createGridGraph} from './graph.js';
import {simulate,HORIZON,openConnections} from './sim.js?v=5';
const $=id=>document.getElementById(id),fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
const e=(tag,t,cls)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;if(cls)n.className=cls;return n;};
const s=(tag,attrs)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
const reason={served:'Ligada',topology:'Sem caminho',power:'Potência insuficiente',energy:'Energia insuficiente',reference:'Sem referência de rede',manual:'Desligada manualmente'};
const names=Object.fromEntries(assets.map(a=>[a.id,a.name]));
const sources=[['pv','Solar'],['bess','Bateria']];
const steps=[
 {tab:'Caminho',load:'lab',title:'Por que o laboratório apagou?',text:'O ramal vermelho está aberto. A energia não chega ao laboratório.',metric:'Sem caminho',label:'LABORATÓRIO',tip:'Ramal aberto'},
 {tab:'Potência',load:'shop',title:'Por que a oficina não liga?',text:'Tem caminho. A refrigeração e as comunicações usam parte da potência antes da oficina.',label:'POTÊNCIA DISPONÍVEL PARA A OFICINA'},
 {tab:'Autonomia',load:'cold',title:'Quanto tempo a ilha aguenta?',text:'Reserve mais um pack para troca e veja quanto tempo a ilha perde.',label:'AUTONOMIA DAS CARGAS CRÍTICAS'},
];
const mobile=matchMedia('(max-width: 690px)');
const compact={
 grid:[60,47,'Rede externa'],pcc:[60,103,'Conexão'],bess:[59,188,'Bateria'],pv:[59,276,'Solar'],
 bus:[178,143,'Barramento'],cold:[293,143,'Refrigeração'],comms:[293,202,'Comunicações'],shop:[293,261,'Oficina'],lab:[293,320,'Laboratório'],
};
const wide={
 grid:[92,105,'Rede externa'],pcc:[274,105,'Conexão'],bus:[487,191,'Barramento'],bess:[160,212,'Bateria + inversor'],pv:[160,315,'Solar fotovoltaico'],
 cold:[758,92,'Refrigeração'],comms:[795,174,'Comunicações'],shop:[798,257,'Oficina'],lab:[756,339,'Laboratório'],
};
const icons={
 grid:'M2 11h2l2-5 3 9 3-7h3',pcc:'M2 8h3m6 0h3M5 8l5-4m-5 4v.1m6 0v.1',bus:'M2 8h12M4 5v6m4-7v8m4-7v6',
 bess:'M2 5h11v7H2zM14 7v3M5 8h5',pv:'M5 3h6l3 9H2zM4 8h8M8 3v9',
 cold:'M8 2v12M3 5l10 6M3 11l10-6',comms:'M2 7q6-6 12 0M4 9q4-4 8 0m-6 2q2-2 4 0m-2 2v1',
 shop:'M3 14l6-6m0 0 1-5 2 2 2-1-1 4-4 1',lab:'M6 2h4M7 2v5l-4 6h10L9 7V2M5 10h6',
};
function terrain(svg,small){
 const land=small?'M-10 101Q39 52 93 73T168 65Q223 26 282 77T371 111L389 331Q305 377 267 370T188 338Q128 337 87 345T-10 311Z':'M-18 121Q102 34 203 58T355 58Q418 22 508 57T676 61Q744 38 837 65T986 193L972 345Q868 401 769 373T590 371Q494 410 400 379T235 385Q84 432-19 323Z';
 const map=s('g',{'aria-hidden':'true',class:'terrain'});
 for(const [width,cl] of [[47,'shore outer'],[27,'shore middle'],[10,'shore inner'],[1,'land']])map.append(s('path',{d:land,class:cl,'stroke-width':width}));
 const field=small?[[43,232,12],[105,316,18],[202,228,17],[303,73,20],[151,111,11]]:[[74,275,22],[264,306,27],[378,120,18],[591,283,25],[895,211,22],[675,124,16],[492,329,17]];
 for(const [x,y,r] of field){
  for(const scale of [1,.7,.4])map.append(s('ellipse',{cx:x,cy:y,rx:r*scale,ry:r*.61*scale,class:'contour',transform:`rotate(-19 ${x} ${y})`}));
 }
 if(!small){
  svgText(map,'REDE EXTERNA',88,48,'map-zone');
  svgText(map,'GERAÇÃO LOCAL',161,167,'map-zone');
  svgText(map,'CARGAS DA ILHA',777,44,'map-zone');
 }
 svg.append(map);
}
const feeder={cold:'cold-branch',comms:'comms-branch',shop:'shop-branch',lab:'lab-branch'};
let mode='guided',step=0,pack=2,chosen='lab',db,last,returnAsset=null;
let tick=0;
function preset(id){
 const cfg=scenarios[id];
 return {...cfg,id,packCount:4,openLines:cfg.labOpen?['lab-branch']:[],disabledLoads:[],load:({evening:'cold',isolated:'lab',daylight:'cold',noReference:'cold'})[id]};
}
let free=preset('isolated');
const stamp=n=>`${Math.floor(n/4)}:${String((n%4)*15).padStart(2,'0')}`;
const shown=()=>last.result.snapshots[mode==='guided'?0:tick];
function editFree(patch){
 if(mode==='guided'){
  free={...preset('isolated'),reserve:last.cfg.reserve,load:chosen};
  tick=0;
 }
 Object.assign(free,patch,{custom:true});
 navigate('explore');
}
function branchPatch(load){
 const id=feeder[load],open=openConnections(last.cfg).filter(x=>x!=='utility');
 return {openLines:open.includes(id)?open.filter(x=>x!==id):[...open,id]};
}
function assetModal(id){
 returnAsset=id;
 const dialog=$('assetDialog');
 const body=$('assetBody');
 $('assetTitle').textContent=['grid','pcc','bus'].includes(id)?'Ramais da rede':names[id];
 body.replaceChildren();
 if(id==='bess'||id==='pv'){
  const current=last.cfg;
  const label=e('label',id==='bess'?'Packs reservados para troca':'Geração solar constante');
  const input=e('input');input.type='range';input.id='assetRange';input.min='0';
  input.max=id==='bess'?(current.packCount??4):'6';input.step=id==='bess'?'1':'0.5';input.value=id==='bess'?current.reserve:current.solar;label.htmlFor=input.id;
  const out=e('output');
  const update=()=>{out.textContent=id==='bess'?`${input.value} de ${input.max} packs · ${(Number(input.max)-Number(input.value))*2} kWh para a ilha`:`${fmt(Number(input.value))} kW`;input.setAttribute('aria-valuetext',out.textContent);};
  update();
  input.oninput=()=>{editFree(id==='bess'?{reserve:+input.value}:{solar:+input.value});update();};
  const toggle=e('button',id==='bess'?'':'Desligar geração solar');
  const refresh=()=>{toggle.textContent=last.cfg.solar>0?'Desligar geração solar':'Ligar geração solar (1,5 kW)';};
  if(id==='pv'){
   toggle.type='button';refresh();
   toggle.onclick=()=>{const value=last.cfg.solar>0?0:1.5;editFree({solar:value});input.value=value;update();refresh();};
  }
  if(id==='bess'){
   const totalLabel=e('label','Total de packs instalados'),total=e('input'),totalOut=e('output');
   total.type='range';total.id='totalPacks';totalLabel.htmlFor=total.id;total.min='0';total.max='8';total.step='1';total.value=current.packCount??4;totalOut.textContent=total.value;
   total.oninput=()=>{
    const n=+total.value;
    const reserve=Math.min(n,+input.value);
    input.max=n;input.value=reserve;totalOut.textContent=n;
    editFree({packCount:n,reserve});update();
   };
   body.append(totalLabel,total,totalOut);
  }
  body.append(label,input,out,e('p',id==='bess'?'Cada pack reservado deixa de fornecer 2 kWh à microrrede.':'O valor fica fixo ao longo das oito horas simuladas.','muted'));
  if(id==='pv')body.append(toggle);
 } else {
  body.append(e('p','A rede externa permanece isolada. Abra ou feche os quatro ramais locais sem alterar a configuração dos equipamentos.'));
  for(const load of Object.keys(feeder)){
   const open=()=>openConnections(last.cfg).includes(feeder[load]);
   const b=e('button');b.type='button';
   const render=()=>{b.textContent=`${open()?'Fechar':'Abrir'} ramal · ${names[load]}`;};
   render();b.onclick=()=>{editFree(branchPatch(load));render();};body.append(b);
  }
 }
 dialog.showModal();
}

const duration=r=>r.censored?`Pelo menos ${HORIZON} h`:`${fmt(r.autonomy)} h`;
function svgText(parent,t,x,y,cls,anchor='middle'){
 const a=s('text',{x,y,class:cls??'','text-anchor':anchor});a.textContent=t;parent.append(a);
}
function brief(row){
 if(row.reason==='manual')return 'Equipamento desligado por escolha. O ramal pode continuar conectado.';
 if(row.reason==='topology')return 'Uma conexão aberta interrompe o caminho até as fontes.';
 if(row.reason==='power')return `Precisava de ${fmt(row.needBattery)} kW da bateria. Restavam ${fmt(row.batteryPowerLeft)} kW no inversor.`;
 if(row.reason==='reference')return 'Há caminho, mas falta a referência que mantém a ilha energizada.';
 if(row.reason==='energy')return `Precisava de ${fmt(row.needBattery/4)} kWh da bateria para estes 15 min. Restavam ${fmt(row.batteryEnergyLeft)} kWh.`;
 const power=sources.filter(([key])=>row.delivered[key]>0).map(([key,label])=>`${label}: ${fmt(row.delivered[key])} kW`);
 return power.join(' · ');
}
function setLoad(id,refocus=false){
 chosen=id;if(mode==='explore')free.load=id;
 for(const x of $('loads').querySelectorAll('button'))x.setAttribute('aria-pressed',String(x.dataset.load===chosen));
 diagram(last.result,last.cfg,refocus);
 if(refocus){
  returnAsset=id;$('evidenceDisclosure').open=false;
  $('detailDialog').showModal();
 }
}
function diagram(result,cfg,refocus=false){
 const svg=$('network'),small=mobile.matches,title=s('title',{id:'svg-title'});
 svg.setAttribute('viewBox',small?'0 0 354 354':'0 0 940 410');
 title.textContent='Mapa elétrico simulado. Selecione uma carga para ver o fornecimento.';
 svg.replaceChildren(title);
 terrain(svg,small);
 const current=shown(),row=current.rows.find(l=>l.id===chosen);
 const open=new Set(openConnections(cfg));
 $('phase').textContent=`Intervalo ${stamp(mode==='guided'?0:tick)}–${stamp((mode==='guided'?0:tick)+1)}`;
 const point=asset=>(small?compact:wide)[asset.id];
 const pathHas=(path,edge)=>path?.some((id,i)=>id===edge.from&&path[i+1]===edge.to);
 for(const line of lines){
  const [ax,ay]=point(assets.find(x=>x.id===line.from)),[bx,by]=point(assets.find(x=>x.id===line.to));
  const off=open.has(line.id);
  const routes=sources.filter(([key])=>pathHas(row?.routes[key],line));
  const suppliers=routes.filter(([key])=>row.delivered[key]>0);
  const style=off?'open':suppliers.length===2?'supplied-both':suppliers.length===1?`supplied-${suppliers[0][0]}`:routes.length?'available':'';
  const fraction=({'comms-branch':.60,'shop-branch':.52,'lab-branch':.42,solar:.37,battery:.57,main:.48})[line.id]??.53;
  const mid=ax+Math.round((bx-ax)*fraction);
  if(off&&line.id!=='utility'){
   svg.append(s('polyline',{points:`${ax},${ay} ${mid},${ay} ${mid},${by}`,class:'wire'}));
   svg.append(s('polyline',{points:`${mid},${by} ${bx},${by}`,class:'wire open'}));
  }else svg.append(s('polyline',{points:`${ax},${ay} ${mid},${ay} ${mid},${by} ${bx},${by}`,class:'wire '+style}));
  if(off){
   if(line.id==='utility'){
    if(small)svgText(svg,'ABERTO',ax+8,ay+31,'edge-tag','start');
    else svgText(svg,'ABERTO',(ax+bx)/2,by-12,'edge-tag');
   }
   else svgText(svg,'ABERTO',(mid+bx-(small?44:67))/2,by-(small?25:10),'edge-tag');
  }
 }
 for(const wire of [...svg.querySelectorAll('.wire')].sort((a,b)=>Number(a.classList.length>1)-Number(b.classList.length>1)))svg.append(wire);
 for(const label of svg.querySelectorAll('.edge-tag'))svg.append(label);
 for(const a of assets){
  const [x,y,label]=point(a),load=a.kind==='load',w=small?(load?106:a.id==='bus'?81:100):load?158:148,h=load||a.id==='pv'||a.id==='bess'?48:38;
  const state=current.rows.find(item=>item.id===a.id);
  const g=s('g',{class:'node load-node'+(a.id===chosen?' selected':''),'data-asset':a.id});
  g.setAttribute('role','button');g.setAttribute('tabindex','0');
  g.setAttribute('aria-label',load?a.name:a.id==='bess'?'Ajustar packs de bateria':a.id==='pv'?'Ajustar geração solar':`Ramais da rede: ${a.name}`);
  if(load){
   g.setAttribute('aria-description',state.reason==='served'?'Com energia':reason[state.reason]);
   g.setAttribute('aria-pressed',String(a.id===chosen));
  } else g.setAttribute('aria-haspopup','dialog');
  const activate=()=>load?setLoad(a.id,true):assetModal(a.id);
  g.addEventListener('click',activate);
  g.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();activate();}});
  g.append(s('rect',{x:x-w/2,y:y-h/2,width:w,height:h,rx:9}));
  if(!small||(!load&&a.id!=='bus'&&a.id!=='grid')){
   const gIcon=s('g',{class:'map-icon',transform:`translate(${x-w/2+9} ${y-8})`,'aria-hidden':'true'});
   gIcon.append(s('path',{d:icons[a.id]}));g.append(gIcon);
  }
  svgText(g,label,x+(small?(load||a.id==='bus'||a.id==='grid'?0:8):9),y+(load||a.id==='pv'||a.id==='bess'?-2:4),'node-name');
  if(state){
   const active=state.reason==='served';
   svgText(g,active?'• Com energia':'× Sem energia',x+(small?0:9),y+13,active?'node-on':'node-off');
  }
  if(a.id==='pv')svgText(g,`${fmt(cfg.solar)} kW`,x+(small?8:9),y+13,'node-on');
  if(a.id==='bess')svgText(g,`${(cfg.packCount??4)-cfg.reserve} packs na ilha`,x+(small?8:9),y+13,'node-on');
  svg.append(g);
  if(refocus&&a.id===chosen)g.focus({preventScroll:true});
 }
 $('detailTitle').textContent=row.name;
 $('toggleLoad').textContent=(cfg.disabledLoads??[]).includes(row.id)?'Ligar equipamento':'Desligar equipamento';
 $('toggleBranch').textContent=open.has(feeder[row.id])?'Fechar ramal':'Abrir ramal';
 $('assetLoadState').textContent=`${reason[row.reason]}: ${brief(row)}`;
 const r=$('route');r.replaceChildren(e('strong',`${row.name} · ${reason[row.reason]}`),e('p',brief(row)));
 const power=e('dl',undefined,'source-power');
 for(const [key,label] of sources){
  const group=e('div');group.append(e('dt',label+' entregou'),e('dd',fmt(row.delivered[key])+' kW'));power.append(group);
 }
 const list=e('ul',undefined,'route-list');
 for(const [key,label] of sources)if(row.routes[key])list.append(e('li',`${label}: ${row.routes[key].map(id=>names[id]).join(' → ')}${row.delivered[key]>0?' (forneceu potência)':' (sem fornecimento)'}`));
 const evidence=$('evidence');
 evidence.replaceChildren(e('h3',`${row.name} · ${reason[row.reason]}`),e('p',brief(row)),power,e('h3',list.children.length?'Caminhos consultados no Relate':'Nenhum caminho encontrado no Relate'));
 if(list.children.length)evidence.append(list);
}
function cue(node){
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)node.animate([{opacity:.45,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:190,easing:'cubic-bezier(.2,0,0,1)'});
}
function draw(){
 const cfg=mode==='guided'?{...scenarios.isolated,reserve:step===2?pack:2}:free;
 const r=simulate(db,cfg);last={result:r,cfg};
 if(mode==='guided'){
  const card=steps[step], row=r.rows.find(item=>item.id===card.load);
  $('stepLabel').textContent=`PASSO ${step+1} DE ${steps.length}`;
  $('stepTitle').textContent=card.title;$('stepText').textContent=card.text;$('metricLabel').textContent=card.label;
  $('metric').textContent=step===0?card.metric:step===1?`${fmt(row.batteryPowerLeft)} de ${fmt(row.needBattery)} kW`:duration(r);
  $('metricText').textContent=step===0?card.tip:step===1?'Disponível no inversor':`${pack} de 4 packs reservados`;
  $('packAction').hidden=step!==2;
  $('packAction').textContent=pack===2?'Reservar mais 1 pack':'Voltar para 2 packs reservados';
  $('back').hidden=step===0;$('next').hidden=step===2;
  for(const b of document.querySelectorAll('.steps button')){
   if(+b.dataset.step===step)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
  }
 }else{
  const next=Math.min(cfg.reserve+1,cfg.packCount??4),more=next===cfg.reserve?r:simulate(db,{...cfg,reserve:next});
  $('scenarioName').textContent=scenarios[free.id].title+(free.custom?' · Ajustado':'');
  $('reserveVal').textContent=`${cfg.reserve} de ${cfg.packCount??4}`;$('autonomy').textContent=duration(r);
  $('delta').textContent=next===cfg.reserve?'Todos os packs estão reservados.':`Com mais um pack na reserva: ${duration(more)} de autonomia.`;
  $('energy').textContent=`${fmt(r.budget)} kWh`;$('caseDesc').textContent=scenarios[free.id].desc;
  $('cases').value=free.id;$('reserve').max=free.packCount??4;$('reserve').value=free.reserve;$('inverter').value=free.inverter;
 }
 updateTime();
 $('timelineText').textContent=`A bateria começa com ${fmt(r.budget)} kWh e termina com ${fmt(r.timeline.at(-1).energy)} kWh. Cada barra mostra a energia restante após 15 minutos.`;
 $('timeline').replaceChildren(...r.timeline.map(t=>{const n=e('span',undefined,'bar');n.style.height=Math.min(100,t.energy/Math.max(8,r.budget)*100)+'%';return n;}));
}
function updateTime(){
 const snap=shown();
 const displayed=mode==='guided'?0:tick;
 $('seek').value=displayed;
 $('timecode').textContent=`${stamp(displayed)} · ${fmt(snap.energyBefore)} kWh`;
 $('seek').setAttribute('aria-valuetext',`Passaram ${Math.floor(displayed/4)} horas e ${(displayed%4)*15} minutos`);
 $('loads').replaceChildren(...snap.rows.map(row=>{
  const d=e('div',undefined,'loadrow'),b=e('button',row.name);
  b.type='button';b.dataset.load=row.id;b.setAttribute('aria-pressed',String(row.id===chosen));b.onclick=()=>setLoad(row.id);
  d.append(b,e('span',`${fmt(row.kw)} kW`),e('span',reason[row.reason],`flag ${row.reason==='served'?'ok':''}`));return d;
 }));
 diagram(last.result,last.cfg);
}
function selectStep(n,focus=false){
 step=n;chosen=steps[n].load;draw();cue($('story'));
 if(focus)$('stepTitle').focus({preventScroll:true});
}
function navigate(to,focus=false){
 mode=to;
 for(const b of document.querySelectorAll('[data-mode]')){
  if(b.dataset.mode===to)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');
 }
 $('guided').hidden=to!=='guided';$('inspect').hidden=to!=='explore';$('results').hidden=false;
 if(to==='guided')selectStep(step);
 if(to==='explore'){chosen=free.load;draw();if(focus)$('scenarioDialog').showModal();}
}
const menu=document.querySelectorAll('[data-mode]');
for(const b of menu)b.disabled=true;
for(const b of document.querySelectorAll('[data-dialog]')){
 b.onclick=()=>{if(b.dataset.dialog==='detailDialog')$('evidenceDisclosure').open=true;$(b.dataset.dialog).showModal();};
}
try{
 db=await createGridGraph();
 $('seek').oninput=()=>{tick=+$('seek').value;updateTime();};
 $('toggleLoad').onclick=()=>{
  const disabled=last.cfg.disabledLoads??[];
  editFree({disabledLoads:disabled.includes(chosen)?disabled.filter(x=>x!==chosen):[...disabled,chosen]});
 };
 $('toggleBranch').onclick=()=>editFree(branchPatch(chosen));
 for(const id of ['detailDialog','assetDialog'])$(id).addEventListener('close',()=>{
  if(returnAsset)$('network').querySelector(`[data-asset="${returnAsset}"]`)?.focus({preventScroll:true});
  returnAsset=null;
 });

 for(const b of menu){b.disabled=false;b.onclick=()=>navigate(b.dataset.mode,b.dataset.mode==='explore');}
 const stepNav=document.querySelector('.steps');
 for(const [i,card] of steps.entries()){
  const b=e('button');b.type='button';b.dataset.step=i;
  const num=e('span',String(i+1).padStart(2,'0'));num.setAttribute('aria-hidden','true');
  b.append(num,e('strong',card.tab));b.onclick=()=>selectStep(i);stepNav.append(b);
 }
 for(const [key,scenario] of Object.entries(scenarios)){
  const opt=e('option',scenario.title);opt.value=key;$('cases').append(opt);
 }
 $('cases').onchange=()=>{
  const id=$('cases').value;
  free=preset(id);tick=0;
  chosen=free.load;draw();cue($('network'));
 };
 $('reserve').oninput=()=>{free.reserve=+$('reserve').value;draw();};
 $('inverter').onchange=()=>{free.inverter=+$('inverter').value;draw();};
 $('next').onclick=()=>step<steps.length-1?selectStep(step+1,true):navigate('explore',true);
 $('back').onclick=()=>selectStep(step-1,true);
 $('packAction').onclick=()=>{pack=pack===2?3:2;draw();cue(document.querySelector('.story .impact'));};
 mobile.addEventListener('change',()=>{if(last)diagram(last.result,last.cfg);});
 navigate('guided');$('status').hidden=true;
}catch(err){$('status').textContent='Não foi possível abrir a simulação: '+err.message;}
