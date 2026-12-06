// Five additional service districts sharing the island sources and directed transfer links.
export const districts=[
 {id:'north',name:'Vila Norte',origin:'bus',loads:[['school','Escola',0.5],['library','Biblioteca',0.3],['market','Mercado',0.6],['square','Praça',0.2],['antenna','Antena',0.2]]},
 {id:'fields',name:'Zona Rural',origin:'health',loads:[['irrigation','Irrigação',0.7],['greenhouse','Estufa',0.4],['mill','Beneficiamento',0.6],['dairy','Laticínio',0.5],['weather','Estação meteo',0.2]]},
 {id:'coast',name:'Porto Leste',origin:'bus',loads:[['dock','Cais',0.5],['ice','Fábrica de gelo',0.7],['beacon','Farol',0.2],['office','Administração',0.3],['radio','Rádio portuário',0.2]]},
 {id:'south',name:'Bairro Sul',origin:'civic',loads:[['clinic2','Unidade básica',0.5],['shelter2','Abrigo Sul',0.4],['sewer','Elevatória',0.6],['sport','Ginásio',0.4],['crossing','Sinalização',0.2]]},
 {id:'campus',name:'Campus',origin:'tech',loads:[['teaching','Salas de aula',0.5],['research','Centro de pesquisa',0.6],['datacenter','Servidor',0.5],['canteen','Restaurante',0.6],['maker','Espaço maker',0.4]]},
];
export const districtTies=[['north','fields'],['north','coast'],['coast','south'],['south','campus']];
const districtLoads=districts.flatMap(d=>d.loads);
const addedAssets=[...districts.map(d=>({id:d.id,name:d.name,kind:'junction'})),...districtLoads.map(([id,name,kw],i)=>({id,name,kw,kind:'load',priority:10+i}))];
const addedLines=districts.flatMap(d=>[{from:d.origin,to:d.id,id:`feed-${d.id}`},...d.loads.map(([id])=>({from:d.id,to:id,id:`branch-${id}`}))]);
const addedTies=districtTies.map(([from,to])=>({from,to,id:`tie-${from}-${to}`}));
const expansionOpen=[...districts.map(d=>`feed-${d.id}`),...addedTies.map(l=>l.id)];
const districtName=Object.fromEntries(districts.map(d=>[d.id,d.name]));
export const assets=[
 {id:'grid',name:'Rede externa',kind:'source'},
 {id:'pcc',name:'Entrada',kind:'junction'},
 {id:'bus',name:'Barramento local',kind:'junction'},
 {id:'health',name:'Rede Saúde',kind:'junction'},
 {id:'civic',name:'Rede Comunitária',kind:'junction'},
 {id:'tech',name:'Setor Técnico',kind:'junction'},
 {id:'bess',name:'Bateria + inversor',kind:'source'},
 {id:'pv',name:'Solar fotovoltaico',kind:'source'},
 {id:'cold',name:'Refrigeração',kind:'load',kw:1.5,priority:1},
 {id:'comms',name:'Comunicações',kind:'load',kw:0.5,priority:2},
 {id:'shop',name:'Oficina',kind:'load',kw:4,priority:3},
 {id:'lab',name:'Laboratório',kind:'load',kw:0.6,priority:4},
 {id:'clinic',name:'Posto de saúde',kind:'load',kw:0.6,priority:5},
 {id:'water',name:'Bomba de água',kind:'load',kw:0.7,priority:6},
 {id:'shelter',name:'Abrigo',kind:'load',kw:0.4,priority:7},
 {id:'lights',name:'Iluminação',kind:'load',kw:0.3,priority:8},
 {id:'sensors',name:'Sensores',kind:'load',kw:0.2,priority:9},
 ...addedAssets,
];
export const lines=[
 {from:'grid',to:'pcc',id:'utility'},{from:'pcc',to:'bus',id:'main'},
 {from:'bess',to:'bus',id:'battery'},{from:'pv',to:'bus',id:'solar'},
 {from:'bus',to:'cold',id:'cold-branch'},{from:'bus',to:'comms',id:'comms-branch'},
 {from:'bus',to:'shop',id:'shop-branch'},
 {from:'bus',to:'tech',id:'lab-branch'},
 {from:'bus',to:'health',id:'health-feed'},
 {from:'bus',to:'civic',id:'civic-feed'},
 {from:'health',to:'civic',id:'health-tie'},
 {from:'civic',to:'tech',id:'tech-tie'},
 {from:'health',to:'clinic',id:'clinic-branch'},{from:'health',to:'water',id:'water-branch'},
 {from:'civic',to:'shelter',id:'shelter-branch'},{from:'civic',to:'lights',id:'lights-branch'},
 {from:'tech',to:'lab',id:'lab-terminal'},{from:'tech',to:'sensors',id:'sensors-branch'},
 ...addedLines,...addedTies,
];
export const branchFor={cold:'cold-branch',comms:'comms-branch',shop:'shop-branch',lab:'lab-terminal',clinic:'clinic-branch',water:'water-branch',shelter:'shelter-branch',lights:'lights-branch',sensors:'sensors-branch',...Object.fromEntries(districtLoads.map(([id])=>[id,`branch-${id}`]))};
export const branchNames={
 'lab-branch':'Setor Técnico · alimentação principal','health-feed':'Rede Saúde · alimentação principal','civic-feed':'Rede Comunitária · alimentação principal',
 'health-tie':'Interligação Saúde → Comunitária','tech-tie':'Interligação Comunitária → Setor Técnico',
 ...Object.fromEntries(districts.map(d=>[`feed-${d.id}`,`${d.name} · alimentação principal`])),
 ...Object.fromEntries(addedTies.map(l=>[l.id,`Interligação ${districtName[l.from]} → ${districtName[l.to]}`])),
};
export const baselineOpen=['health-feed','civic-feed','health-tie','tech-tie','sensors-branch',...expansionOpen];
export const scenarios={
 evening:{title:'Falta ao anoitecer',desc:'Solar zerado; a bateria sustenta as cargas prioritárias.',solar:0,capacity:4,inverter:3,labOpen:false,forming:true},
 isolated:{title:'Setor Técnico isolado',desc:'O laboratório fica sem caminho, mesmo com energia sobrando.',solar:0,capacity:4,inverter:3,labOpen:true,forming:true},
 daylight:{title:'Falta durante o dia',desc:'A geração solar divide o atendimento com a bateria.',solar:1.5,capacity:4,inverter:3,labOpen:false,forming:true},
 noReference:{title:'Sem referência de rede',desc:'O solar não mantém a ilha sozinho no modelo.',solar:1.5,capacity:4,inverter:3,labOpen:false,forming:false},
 reroute:{title:'Resgate por outra rede',desc:'A rede Saúde está alimentada. Feche as duas interligações para levar energia ao Setor Técnico sem fechar a alimentação principal.',solar:4,capacity:6,inverter:6,openLines:['lab-branch','civic-feed','health-tie','tech-tie',...expansionOpen],forming:true},
 expanded:{title:'Ilha ampliada',desc:'Compare cinco distritos. O Porto Leste está isolado; a Vila Norte pode transferir energia para lá.',solar:6,capacity:12,inverter:8,forming:true,openLines:['feed-coast',...addedTies.map(l=>l.id)]},
};
export const kw=v=>Number(v.toFixed(2));
