import {assets,lines,scenarios,branchFor,branchNames} from './grid.js?v=8';
import {createGridGraph} from './graph.js?v=8';
import {simulate,HORIZON,openConnections} from './sim.js?v=8';
import {area,atlas,zoomView,constrain} from './camera.js?v=8';
const $=id=>document.getElementById(id),fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
const e=(tag,t,cls)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;if(cls)n.className=cls;return n;};
const s=(tag,attrs)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
const reason={served:'Com energia',topology:'Sem caminho',power:'Potência insuficiente',energy:'Energia insuficiente',reference:'Sem referência de rede',manual:'Desligada manualmente'};
const names=Object.fromEntries(assets.map(a=>[a.id,a.name]));
const sources=[['pv','Solar'],['bess','Bateria']];
const steps=[
 {tab:'Caminho',load:'lab',title:'Por que o laboratório apagou?',text:'O laboratório perdeu o caminho até as fontes porque a chave que alimenta o Setor Técnico está aberta.',metric:'Sem caminho',label:'LABORATÓRIO',tip:'Ramal aberto'},
 {tab:'Potência',load:'shop',title:'Por que a oficina não liga?',text:'O caminho existe. Depois de atender a refrigeração e as comunicações, sobra só 1 kW. A oficina precisa de 4 kW.',label:'POTÊNCIA DISPONÍVEL PARA A OFICINA'},
 {tab:'Autonomia',load:'cold',title:'Quanto tempo a ilha aguenta?',text:'As cargas críticas somam 2 kW. Teste com metade da energia na bateria e veja quanto tempo elas ficam ligadas.',label:'AUTONOMIA DAS CARGAS CRÍTICAS'},
];
const mobile=matchMedia('(max-width: 690px)');
let zone='center',view=null,drag=null;
function syncMapFocus(){
 const svg=$('network'),[x,y,w,h]=view??area(zone,mobile.matches),overview=zone==='all'&&!view;
 for(const target of svg.querySelectorAll('[data-cx]')){
  const px=+target.dataset.cx,py=+target.dataset.cy;
  const visible=(!target.classList.contains('center-jump')||overview)&&(!overview||target.classList.contains('district-jump'))&&px>=x+5&&py>=y+5&&px<=x+w-5&&py<=y+h-5;
  if(!visible&&document.activeElement===target)svg.focus({preventScroll:true});
  target.setAttribute('tabindex',visible?'0':'-1');
  if(visible)target.removeAttribute('aria-hidden');else target.setAttribute('aria-hidden','true');
 }
}

const world=()=>area('all',mobile.matches);
function setView(){
 $('network').setAttribute('viewBox',(view??area(zone,mobile.matches)).join(' '));
 $('zone').value=zone;
 $('network').classList.toggle('is-overview',zone==='all'&&!view);
 syncMapFocus();
}
function go(zoneId){
 zone=zoneId;view=null;setView();
}
function zoom(factor){
 view=zoomView(view??area(zone,mobile.matches),factor,world());setView();
}
function setCamera(){
 const svg=$('network');
 for(const d of atlas(false))$('zone').append(Object.assign(e('option',d.name),{value:d.id}));
 $('zone').onchange=()=>go($('zone').value);
 $('zoomIn').onclick=()=>zoom(.8);$('zoomOut').onclick=()=>zoom(1.25);
 $('fitMap').onclick=()=>go('all');
 svg.addEventListener('pointerdown',ev=>{
  if(ev.button!==0||ev.target.closest('[role="button"]'))return;
  const start=view??area(zone,mobile.matches),bounds=svg.getBoundingClientRect();
  drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY,start,scale:Math.min(bounds.width/start[2],bounds.height/start[3])};
  svg.setPointerCapture(ev.pointerId);svg.classList.add('moving');
 });
 svg.addEventListener('pointermove',ev=>{
  if(!drag||drag.id!==ev.pointerId||!drag.scale)return;
  const [x,y,w,h]=drag.start;
  view=constrain([x-(ev.clientX-drag.x)/drag.scale,y-(ev.clientY-drag.y)/drag.scale,w,h],world());setView();
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(type,ev=>{
  if(drag?.id===ev.pointerId){drag=null;svg.classList.remove('moving');}
 });
 svg.addEventListener('keydown',ev=>{
  if(ev.target!==svg)return;
  if(ev.key==='+'||ev.key==='='){ev.preventDefault();zoom(.8);return;}
  if(ev.key==='-'){ev.preventDefault();zoom(1.25);return;}
  const delta={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[ev.key];
  if(delta){ev.preventDefault();const [x,y,w,h]=view??area(zone,mobile.matches);view=constrain([x+delta[0]*w*.12,y+delta[1]*h*.12,w,h],world());setView();}
 });
}

const lessons={
 path:{title:'1. Encontre outra rota',id:'reroute',load:'lab',prompt:'A entrada do Setor Técnico está aberta. Feche, no mapa, a interligação Saúde → Comunitária e depois Comunitária → Setor Técnico. Em que momento o laboratório recebe energia?',answer:'Só depois da segunda interligação. O Relate mostra a rota Saúde → Comunitária → Setor Técnico → Laboratório, sem fechar a alimentação principal.'},
 power:{title:'2. Separe caminho de potência',id:'isolated',load:'shop',prompt:'A oficina precisa de 4 kW. Antes de mexer, veja se há caminho. Em Cenários, ajuste o inversor de 3 para 6 kW. O que mudou: o caminho ou o limite de potência?',answer:'O caminho permanece. A 3 kW faltava potência após as cargas prioritárias; a 6 kW de limite, a oficina pode receber 4 kW no intervalo inicial.'},
 autonomy:{title:'3. Calcule a autonomia',id:'isolated',load:'cold',prompt:'Com 4 kWh, sem sol, por quanto tempo duas cargas que somam 2 kW podem operar juntas? Toque na bateria para reduzir para 2 kWh e use a barra de tempo para conferir.',answer:'4 kWh ÷ 2 kW = 2 h; 2 kWh ÷ 2 kW = 1 h. A potência da carga não mudou, só a energia disponível.'},
};
lessons.port={title:'4. Porto: caminho não é potência',id:'expanded',load:'dock',prompt:'Deixe a alimentação principal do Porto Leste aberta e feche a chave que vem da Vila Norte. Antes de fechar, preveja: quantas cargas terão rota e quantas receberão energia?',answer:'No cenário inicial, o Relate encontra rota para as 5 cargas após fechar a interligação. No primeiro intervalo, só 3 recebem energia: cais, farol e administração. A fábrica de gelo e o rádio têm caminho, mas falta potência depois de atender as cargas prioritárias.'};
const portLoadIds=new Set(atlas(false).find(d=>d.id==='coast').loads.map(([id])=>id));
let lesson=null;
function beginLesson(key){
 lesson=key;
 const l=lessons[key];
 free={...preset(l.id),load:l.load};
 tick=0;
 $('lessonLabel').textContent=l.title;$('lessonPrompt').textContent=l.prompt;$('lessonAnswer').textContent=l.answer;
 $('lessonPanel').open=true;$('lessonPanel').querySelector('details').open=false;
 if($('classDialog').open)$('classDialog').close();
 go(key==='port'?'coast':'center');
 navigate('explore');
}
const compact={
 grid:[52,49,'Rede externa'],pcc:[171,49,'Entrada'],bus:[171,130,'Barramento'],
 bess:[54,130,'Bateria'],pv:[54,208,'Solar'],
 cold:[294,130,'Refrigeração'],comms:[294,188,'Comunicações'],shop:[294,246,'Oficina'],
 health:[171,310,'Saúde'],clinic:[294,310,'Posto de saúde'],water:[294,365,'Bomba de água'],
 civic:[171,425,'Comunitária'],shelter:[294,425,'Abrigo'],lights:[294,480,'Iluminação'],
 tech:[171,543,'Setor Técnico'],lab:[294,543,'Laboratório'],sensors:[294,598,'Sensores'],
};
const wide={
 grid:[95,75,'Rede externa'],pcc:[299,75,'Entrada'],bus:[462,150,'Barramento'],
 bess:[140,158,'Bateria + inversor'],pv:[140,252,'Solar fotovoltaico'],
 cold:[719,70,'Refrigeração'],comms:[719,130,'Comunicações'],shop:[719,190,'Oficina'],
 health:[460,272,'Rede Saúde'],clinic:[1006,252,'Posto de saúde'],water:[1006,310,'Bomba de água'],
 civic:[460,392,'Rede Comunitária'],shelter:[1006,371,'Abrigo'],lights:[1006,429,'Iluminação'],
 tech:[460,511,'Setor Técnico'],lab:[1006,491,'Laboratório'],sensors:[1006,549,'Sensores'],
};
const icons={
 grid:'M2 11h2l2-5 3 9 3-7h3',pcc:'M2 8h3m6 0h3M5 8l5-4m-5 4v.1m6 0v.1',bus:'M2 8h12M4 5v6m4-7v8m4-7v6',
 bess:'M2 5h11v7H2zM14 7v3M5 8h5',pv:'M5 3h6l3 9H2zM4 8h8M8 3v9',
 cold:'M8 2v12M3 5l10 6M3 11l10-6',comms:'M2 7q6-6 12 0M4 9q4-4 8 0m-6 2q2-2 4 0m-2 2v1',
 shop:'M3 14l6-6m0 0 1-5 2 2 2-1-1 4-4 1',lab:'M6 2h4M7 2v5l-4 6h10L9 7V2M5 10h6',
};
function terrain(svg,small){
 const land=small?'M-30 80Q60 41 122 76T240 71Q300 40 380 85L380 620Q294 653 208 629T32 655L-30 619Z':'M-30 120Q117 35 260 84T500 88Q680 30 803 72T1134 150L1145 573Q935 636 752 591T441 593Q270 628 92 553L-32 440Z';
 const map=s('g',{'aria-hidden':'true',class:'terrain'});
 for(const [width,cl] of [[47,'shore outer'],[27,'shore middle'],[10,'shore inner'],[1,'land']])map.append(s('path',{d:land,class:cl,'stroke-width':width}));
 const field=small?[[43,232,12],[105,316,18],[202,228,17],[303,73,20],[151,111,11]]:[[74,275,22],[264,306,27],[378,120,18],[591,283,25],[895,211,22],[675,124,16],[492,329,17]];
 for(const [x,y,r] of field){
  for(const scale of [1,.7,.4])map.append(s('ellipse',{cx:x,cy:y,rx:r*scale,ry:r*.61*scale,class:'contour',transform:`rotate(-19 ${x} ${y})`}));
 }
 if(!small){
  svgText(map,'REDE EXTERNA',88,48,'map-zone');
  svgText(map,'GERAÇÃO LOCAL',161,167,'map-zone');
  svgText(map,'CARGAS LOCAIS',720,26,'map-zone');
  svgText(map,'REDES INTERLIGADAS',627,267,'map-zone');
 }
 svg.append(map);
}
const feeder=branchFor;
const lineLabels={...branchNames,...Object.fromEntries(Object.entries(feeder).map(([load,edge])=>[edge,`Ramal: ${names[load]}`]))};
const switchY={small:{'health-feed':276,'civic-feed':366,'lab-branch':485,'health-tie':367,'tech-tie':484},wide:{'health-feed':212,'civic-feed':332,'lab-branch':452,'health-tie':332,'tech-tie':452}};
function mapSwitch(line,x,y,open,small){
 const g=s('g',{class:`map-switch ${open?'is-open':'is-closed'}`,tabindex:0,role:'button','data-switch':line.id,'data-cx':x,'data-cy':y,
  'aria-label':`${open?'Fechar':'Abrir'} chave: ${lineLabels[line.id]}`,'aria-description':open?'Chave aberta':'Chave fechada',transform:`translate(${x},${y})`});
 const size=small?20:22;
 const hover=s('title',{});hover.textContent=`${lineLabels[line.id]} · ${open?'Aberta':'Fechada'}`;g.append(hover);
 g.append(s('circle',{r:small?25:25,class:'hit'}),s('rect',{x:-size/2-2,y:-size/2-2,width:size+4,height:size+4,rx:6,class:'switch-chip'}));
 g.append(s('path',{d:open?'M-7 4h3m8 0h3M-4 4l8-7':'M-7 0H7',class:'switch-contact'}));
 g.append(s('circle',{cx:-5,cy:open?4:0,r:1.7,class:'switch-terminal'}),s('circle',{cx:5,cy:open?4:0,r:1.7,class:'switch-terminal'}));
 const activate=()=>{
  editFree(switchPatch(line.id));
  $('switchAnnouncement').textContent=`${lineLabels[line.id]}: chave ${open?'fechada':'aberta'}.`;
  $('network').querySelector(`[data-switch="${line.id}"]`)?.focus({preventScroll:true});
 };
 g.addEventListener('click',activate);
 g.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();activate();}});
 return g;
}

let mode='guided',step=0,capacity=4,chosen='lab',db,last,returnAsset=null;
let tick=0;
function preset(id){
 const cfg=scenarios[id];
 return {...cfg,id,openLines:openConnections(cfg).filter(id=>id!=='utility'),disabledLoads:[],load:({evening:'cold',isolated:'lab',daylight:'cold',noReference:'cold',reroute:'lab',expanded:'dock'})[id]};
}
let free=preset('isolated');
const stamp=n=>`${Math.floor(n/4)}:${String((n%4)*15).padStart(2,'0')}`;
const shown=()=>last.result.snapshots[mode==='guided'?0:tick];
function editFree(patch){
 if(mode==='guided'){
  free={...preset('isolated'),capacity:last.cfg.capacity,load:chosen};
  tick=0;
 }
 Object.assign(free,patch,{custom:true});
 navigate('explore');
}
function switchPatch(id){
 const open=openConnections(last.cfg).filter(x=>x!=='utility');
 return {openLines:open.includes(id)?open.filter(x=>x!==id):[...open,id]};
}
function assetModal(id){
 returnAsset=id==='switches'?null:id;
 const dialog=$('assetDialog');
 const body=$('assetBody');
 $('assetTitle').textContent=id==='switches'?'Chaves da microrrede':names[id];
 body.replaceChildren();
 if(id==='bess'||id==='pv'){
  const current=last.cfg;
  const battery=id==='bess',label=e('label',battery?'Capacidade útil da bateria':'Geração solar constante');
  const input=e('input');input.type='range';input.id='assetRange';input.min='0';input.max=battery?'16':'6';input.step='0.5';
  input.value=battery?current.capacity:current.solar;label.htmlFor=input.id;
  const out=e('output');
  const update=()=>{out.textContent=`${fmt(Number(input.value))} ${battery?'kWh':'kW'}`;input.setAttribute('aria-valuetext',out.textContent);};
  update();
  input.oninput=()=>{editFree(battery?{capacity:+input.value}:{solar:+input.value});update();};
  const toggle=e('button','Desligar geração solar');
  const refresh=()=>{toggle.textContent=last.cfg.solar>0?'Desligar geração solar':'Ligar geração solar (1,5 kW)';};
  if(!battery){
   toggle.type='button';refresh();
   toggle.onclick=()=>{const value=last.cfg.solar>0?0:1.5;editFree({solar:value});input.value=value;update();refresh();};
  }
  body.append(label,input,out,e('p',battery?'A simulação começa com essa energia disponível. O limite de potência do inversor é configurado separadamente.':'O valor fica fixo ao longo das oito horas simuladas.','muted'));
  if(id==='pv')body.append(toggle);
 } else {
  body.append(e('p','Aberta interrompe a passagem. Fechada permite a passagem, mas não garante energia. A rede externa fica isolada nesta simulação.'));
  const controls=(title,entries)=>{
   const box=e('details',undefined,'submenu switch-list'),summary=e('summary',title);box.append(summary);
   for(const [edge,label] of entries){
    const line=e('div',undefined,'switch-row'),text=e('div'),state=e('small');
    const b=e('button');b.type='button';text.append(e('strong',label),state);
    const render=()=>{
     const open=openConnections(last.cfg).includes(edge);
     state.textContent=open?'Chave aberta':'Chave fechada';
     b.textContent=open?'Fechar':'Abrir';
     b.setAttribute('aria-label',`${b.textContent} chave: ${label}`);
    };
    render();b.onclick=()=>{editFree(switchPatch(edge));render();};
    line.append(text,b);box.append(line);
   }
   body.append(box);return box;
  };
  controls('Entre redes',Object.entries(branchNames)).open=true;
  const districtLoads=new Set(atlas(false).flatMap(d=>d.loads.map(([id])=>id)));
  controls('Ramais da área central',Object.entries(feeder).filter(([id])=>!districtLoads.has(id)).map(([load,edge])=>[edge,names[load]]));
  for(const d of atlas(false))controls('Ramais · '+d.name,d.loads.map(([load])=>[feeder[load],names[load]]));
 }
 dialog.showModal();
}

const duration=r=>r.censored?`Pelo menos ${HORIZON} h`:`${fmt(r.autonomy)} h`;
function svgText(parent,t,x,y,cls,anchor='middle'){
 const a=s('text',{x,y,class:cls??'','text-anchor':anchor});a.textContent=t;parent.append(a);
}
function brief(row){
 if(row.reason==='manual')return 'Equipamento desligado por escolha. O ramal pode continuar conectado.';
 if(row.reason==='topology')return 'Nenhuma rota está disponível até as fontes. Verifique o ramal da carga e as chaves entre redes.';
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
 setView();
 title.textContent='Mapa elétrico simulado. Acione as chaves nas linhas ou selecione uma carga para inspecionar.';
 svg.replaceChildren(title);
 terrain(svg,small);
 const districts=atlas(small);
 const extra=new Map();
 const centerTitle=s('g',{role:'button',class:'district-jump center-jump','data-cx':small?78:235,'data-cy':small?58:100,'aria-label':'Ir para Área central'});
 const [cx,cy]=small?[78,58]:[235,100];
 centerTitle.append(s('rect',{x:cx-54,y:cy-24,width:small?132:230,height:34,rx:6,class:'district-hit'}));
 svgText(centerTitle,'ÁREA CENTRAL',cx-46,cy,'district-name','start');
 centerTitle.addEventListener('click',()=>go('center'));
 centerTitle.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();go('center');}});
 svg.append(centerTitle);
 for(const dist of districts){
  const [x,y,w,h]=dist.box;
  const region=s('g',{class:'district','aria-hidden':'true'});
  region.append(s('rect',{x:x+7,y:y+7,width:w-14,height:h-14,rx:25,class:'district-ground'}));
  region.append(s('rect',{x:x+18,y:y+18,width:w-36,height:h-36,rx:18,class:'district-contour'}));
  const titleButton=s('g',{role:'button',tabindex:0,class:'district-jump','aria-label':`Ir para ${dist.name}`,'data-district':dist.id,'data-cx':x+34,'data-cy':y+40});
  titleButton.append(s('rect',{x:x+22,y:y+23,width:small?240:295,height:27,rx:6,class:'district-hit'}));
  svgText(titleButton,dist.name.toUpperCase(),x+32,y+44,'district-name','start');
  titleButton.addEventListener('click',()=>go(dist.id));
  titleButton.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();go(dist.id);}});
  region.removeAttribute('aria-hidden');region.append(titleButton);
  svgText(region,`5 CARGAS · ${dist.loads.reduce((n,item)=>n+item[2],0).toLocaleString('pt-BR',{maximumFractionDigits:1})} kW`,x+32,y+62,'district-data','start');
  svg.append(region);extra.set(dist.id,dist.hub);
  for(const [id,coord] of dist.loadPoints)extra.set(id,coord);
 }
 const current=shown(),row=current.rows.find(l=>l.id===chosen);
 const open=new Set(openConnections(cfg));
 $('phase').textContent=`Intervalo ${stamp(mode==='guided'?0:tick)}–${stamp((mode==='guided'?0:tick)+1)}`;
 const switches=[];
 const point=asset=>(small?compact:wide)[asset.id]??extra.get(asset.id);
 const pathHas=(path,edge)=>path?.some((id,i)=>id===edge.from&&path[i+1]===edge.to);
 for(const line of lines){
  const [ax,ay]=point(assets.find(x=>x.id===line.from)),[bx,by]=point(assets.find(x=>x.id===line.to));
  const off=open.has(line.id);
  const routes=sources.filter(([key])=>pathHas(row?.routes[key],line));
  const suppliers=routes.filter(([key])=>row.delivered[key]>0);
  const style=off?'open':suppliers.length===2?'supplied-both':suppliers.length===1?`supplied-${suppliers[0][0]}`:routes.length?'available':'';
  const fraction=({'health-feed':.25,'civic-feed':.32,'lab-branch':.39,'clinic-branch':.66,'water-branch':.64,'shelter-branch':.67,'lights-branch':.64,'lab-terminal':.66,'sensors-branch':.64,'comms-branch':.60,'shop-branch':.52,solar:.37,battery:.57,main:.48})[line.id]??.53;
  const transfer=line.id.startsWith('tie-'),newFeed=line.id.startsWith('feed-');
  const tie=transfer||['health-tie','tech-tie'].includes(line.id);
  const sector=['health-feed','civic-feed','lab-branch'].includes(line.id);
  // Offset the vertical feeders so parallel paths and alternate ties stay visible.
  const offset=({'health-feed':-31,'civic-feed':-42,'lab-branch':-53})[line.id]??0;
  const crossing=transfer||newFeed;
  // Keep inter-district links on a common corridor, entering each hub from its left.
  const mid=crossing?bx-(small?55:81):ax+Math.round((bx-ax)*fraction)+(sector?offset:0);
  const wireClass='wire '+style+(tie?' tie':'');
  const poly=s('polyline',{points:`${ax},${ay} ${mid},${ay} ${mid},${by} ${bx},${by}`,class:wireClass,'data-edge':line.id});
  svg.append(poly);
  if(lineLabels[line.id]){
   const sy=crossing?by+(transfer?35:-35):(switchY[small?'small':'wide'])[line.id]??by;
   const placedSy=crossing?Math.max(Math.min(ay,by),Math.min(Math.max(ay,by),sy)):sy;
   const sx=crossing?mid:tie||sector?mid:Math.min(bx-(small?73:115),Math.max(mid+11,ax+20));
   switches.push(mapSwitch(line,sx,placedSy,off,small));
  }else if(off&&line.id==='utility'){
   svgText(svg,'ABERTO',(ax+bx)/2,by-(small?15:12),'edge-tag');
  }
 }
 for(const wire of [...svg.querySelectorAll('.wire')].sort((a,b)=>Number(a.classList.length>1)-Number(b.classList.length>1)))svg.append(wire);
 for(const label of svg.querySelectorAll('.edge-tag,.switch-mark'))svg.append(label);
 for(const a of assets){
  const [x,y,label]=point(a),load=a.kind==='load',w=small?(load?106:a.kind==='junction'?104:97):load?161:149,h=load||a.id==='pv'||a.id==='bess'?48:38;
  const state=current.rows.find(item=>item.id===a.id);
  const usable=load||a.id==='bess'||a.id==='pv';
  const g=s('g',{class:(usable?'node load-node':'node')+(a.id===chosen?' selected':''),'data-asset':a.id});
  if(usable){
  g.setAttribute('data-cx',x);g.setAttribute('data-cy',y);
  g.setAttribute('role','button');g.setAttribute('tabindex','0');
  g.setAttribute('aria-label',load?a.name:a.id==='bess'?'Ajustar capacidade da bateria':a.id==='pv'?'Ajustar geração solar':`Ramais da rede: ${a.name}`);
  if(load){
   g.setAttribute('aria-description',state.reason==='served'?'Com energia':reason[state.reason]);
   g.setAttribute('aria-pressed',String(a.id===chosen));
  } else g.setAttribute('aria-haspopup','dialog');
  const activate=()=>load?setLoad(a.id,true):assetModal(a.id);
  g.addEventListener('click',activate);
  g.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();activate();}});
  }
  g.append(s('rect',{x:x-w/2,y:y-h/2,width:w,height:h,rx:9}));
  if(icons[a.id]&&((!small&&a.kind!=='junction')||(small&&(a.id==='bess'||a.id==='pv')))){
   const gIcon=s('g',{class:'map-icon',transform:`translate(${x-w/2+9} ${y-8})`,'aria-hidden':'true'});
   gIcon.append(s('path',{d:icons[a.id]}));g.append(gIcon);
  }
  svgText(g,label,x+(small?(a.id==='bess'||a.id==='pv'?8:0):icons[a.id]&&a.kind!=='junction'?9:0),y+(load||a.id==='pv'||a.id==='bess'?-2:4),'node-name');
  if(state){
   const active=state.reason==='served';
   svgText(g,active?'• Com energia':'× Sem energia',x+(!small&&icons[a.id]?9:0),y+13,active?'node-on':'node-off');
  }
  if(a.id==='pv')svgText(g,`${fmt(cfg.solar)} kW`,x+(small?8:9),y+13,'node-on');
  if(a.id==='bess')svgText(g,`${fmt(current.energyBefore)} kWh`,x+(small?8:9),y+13,'node-on');
  svg.append(g);
  if(refocus&&a.id===chosen)g.focus({preventScroll:true});
 }
 svg.append(...switches);
 svg.append(centerTitle);
 syncMapFocus();
 $('detailTitle').textContent=row.name;
 const manual=(cfg.disabledLoads??[]).includes(row.id);
 $('loadCommandState').textContent=manual?'Comando desligado':'Comando ligado';
 $('toggleLoad').textContent=manual?'Ligar equipamento':'Desligar equipamento';
 const edge=feeder[row.id];
 $('feederState').textContent=open.has(edge)?'Chave aberta':'Chave fechada';
 $('toggleBranch').textContent=open.has(edge)?'Fechar ramal':'Abrir ramal';
 $('labFeedRow').hidden=row.id!=='lab';
 if(row.id==='lab'){
  $('labFeedState').textContent=open.has('lab-branch')?'Chave aberta':'Chave fechada';
  $('toggleLabFeed').textContent=open.has('lab-branch')?'Fechar alimentação principal':'Abrir alimentação principal';
 }
 $('assetLoadState').textContent=`${reason[row.reason]}: ${brief(row)}`;
 const r=$('route');r.replaceChildren(e('strong',`${row.name} · ${reason[row.reason]}`),e('p',brief(row)));
 const power=e('dl',undefined,'source-power');
 for(const [key,label] of sources){
  const group=e('div');group.append(e('dt',label+' entregou'),e('dd',fmt(row.delivered[key])+' kW'));power.append(group);
 }
 const list=e('ul',undefined,'route-list');
 for(const [key,label] of sources)if(row.routes[key])list.append(e('li',`${label}: ${row.routes[key].map(id=>names[id]).join(' → ')}${row.delivered[key]>0?' (forneceu potência)':' (sem fornecimento)'}`));
 const evidence=$('evidence');
 evidence.replaceChildren(e('h3','1. Relate: existe um caminho?'),e('p',list.children.length?'O grafo retornou os caminhos abaixo, sem usar chaves abertas.':'Nenhum caminho encontrado no Relate.'));
 if(list.children.length)evidence.append(list);
 evidence.append(e('h3','2. Simulador: houve fornecimento?'),e('p',`${row.name} · ${reason[row.reason]}. ${brief(row)}`),power);
}
function cue(node){
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)node.animate([{opacity:.45,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:190,easing:'cubic-bezier(.2,0,0,1)'});
}
function draw(){
 const cfg=mode==='guided'?{...scenarios.isolated,capacity:step===2?capacity:4}:free;
 const r=simulate(db,cfg);last={result:r,cfg};
 if(mode==='guided'){
  const card=steps[step], row=r.rows.find(item=>item.id===card.load);
  $('stepLabel').textContent=`PASSO ${step+1} DE ${steps.length}`;
  $('stepTitle').textContent=card.title;$('stepText').textContent=card.text;$('metricLabel').textContent=card.label;
  $('metric').textContent=step===0?card.metric:step===1?`${fmt(row.batteryPowerLeft)} de ${fmt(row.needBattery)} kW`:duration(r);
  $('metricText').textContent=step===0?card.tip:step===1?'Disponível no inversor':`${fmt(cfg.capacity)} kWh na bateria`;
  $('capacityAction').hidden=step!==2;
  $('capacityAction').textContent=capacity===4?'Testar com 2 kWh':'Voltar a 4 kWh';
  $('back').hidden=step===0;$('next').hidden=step===2;
  for(const b of document.querySelectorAll('.steps button')){
   if(+b.dataset.step===step)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
  }
 }else{
  $('scenarioName').textContent=scenarios[free.id].title+(free.custom?' · Ajustado':'');
  $('autonomy').textContent=duration(r);
  $('energy').textContent=`${fmt(r.budget)} kWh`;$('caseDesc').textContent=scenarios[free.id].desc;
  $('cases').value=free.id;$('capacity').value=free.capacity;$('capacityVal').textContent=`${fmt(free.capacity)} kWh`;$('inverter').value=free.inverter;
 }
 updateTime();
 $('timelineText').textContent=`A bateria começa com ${fmt(r.budget)} kWh e termina com ${fmt(r.timeline.at(-1).energy)} kWh. Cada barra mostra a energia restante após 15 minutos.`;
 $('timeline').replaceChildren(...r.timeline.map(t=>{const n=e('span',undefined,'bar');n.style.height=Math.min(100,t.energy/Math.max(8,r.budget)*100)+'%';return n;}));
}
function updateTime(){
 const snap=shown();
 const tally=$('lessonTally');tally.hidden=mode!=='explore'||lesson!=='port';
 if(!tally.hidden){
  const port=snap.rows.filter(item=>portLoadIds.has(item.id));
  const hasRoute=port.filter(item=>Boolean(item.routes.bess||item.routes.pv)).length;
  const on=port.filter(item=>item.reason==='served').length;
  tally.textContent=`Neste intervalo: ${hasRoute} de ${port.length} com rota; ${on} de ${port.length} com energia.`;
 }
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
 step=n;chosen=steps[n].load;go('center');draw();cue($('story'));
 if(focus)$('stepTitle').focus({preventScroll:true});
}
function navigate(to,focus=false){
 mode=to;
 for(const b of document.querySelectorAll('[data-mode]')){
  if(b.dataset.mode===to)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');
 }
 $('lessonPanel').hidden=to!=='explore'||!lesson;$('resetLesson').hidden=to!=='explore'||!lesson;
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
 for(const [key,lesson] of Object.entries(lessons)){
  const b=e('button',lesson.title);b.type='button';b.onclick=()=>beginLesson(key);$('lessonPicker').append(b);
 }
 $('resetLesson').onclick=()=>{if(lesson)beginLesson(lesson);};
 $('methodFromClass').onclick=()=>{$('classDialog').close();$('methodDialog').showModal();};
 $('seek').oninput=()=>{tick=+$('seek').value;updateTime();};
 $('toggleLoad').onclick=()=>{
  const disabled=last.cfg.disabledLoads??[];
  editFree({disabledLoads:disabled.includes(chosen)?disabled.filter(x=>x!==chosen):[...disabled,chosen]});
 };
 $('toggleBranch').onclick=()=>editFree(switchPatch(feeder[chosen]));
 $('toggleLabFeed').onclick=()=>editFree(switchPatch('lab-branch'));
 $('openSwitches').onclick=()=>assetModal('switches');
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
 setCamera();
 $('cases').onchange=()=>{
  const id=$('cases').value;
  free=preset(id);tick=0;if(id==='expanded')go('coast');else if(id==='reroute')go('center');lesson=null;$('lessonPanel').hidden=true;$('resetLesson').hidden=true;
  chosen=free.load;draw();cue($('network'));
 };
 $('capacity').oninput=()=>{free.capacity=+$('capacity').value;draw();};
 $('inverter').onchange=()=>{free.inverter=+$('inverter').value;draw();};
 $('next').onclick=()=>step<steps.length-1?selectStep(step+1,true):navigate('explore',true);
 $('back').onclick=()=>selectStep(step-1,true);
 $('capacityAction').onclick=()=>{capacity=capacity===4?2:4;draw();cue(document.querySelector('.story .impact'));};
 mobile.addEventListener('change',()=>{view=null;if(last)diagram(last.result,last.cfg);});
 navigate('guided');$('status').hidden=true;
}catch(err){$('status').textContent='Não foi possível abrir a simulação: '+err.message;}
