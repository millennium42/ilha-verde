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
];
export const branchFor={cold:'cold-branch',comms:'comms-branch',shop:'shop-branch',lab:'lab-terminal',clinic:'clinic-branch',water:'water-branch',shelter:'shelter-branch',lights:'lights-branch',sensors:'sensors-branch'};
export const branchNames={
 'lab-branch':'Setor Técnico · alimentação principal','health-feed':'Rede Saúde · alimentação principal','civic-feed':'Rede Comunitária · alimentação principal',
 'health-tie':'Interligação Saúde → Comunitária','tech-tie':'Interligação Comunitária → Setor Técnico',
};
export const baselineOpen=['health-feed','civic-feed','health-tie','tech-tie','sensors-branch'];
export const scenarios={
 evening:{title:'Falta ao anoitecer',desc:'Solar zerado; a bateria sustenta as cargas prioritárias.',solar:0,capacity:4,inverter:3,labOpen:false,forming:true},
 isolated:{title:'Setor Técnico isolado',desc:'O laboratório fica sem caminho, mesmo com energia sobrando.',solar:0,capacity:4,inverter:3,labOpen:true,forming:true},
 daylight:{title:'Falta durante o dia',desc:'A geração solar divide o atendimento com a bateria.',solar:1.5,capacity:4,inverter:3,labOpen:false,forming:true},
 noReference:{title:'Sem referência de rede',desc:'O solar não mantém a ilha sozinho no modelo.',solar:1.5,capacity:4,inverter:3,labOpen:false,forming:false},
 reroute:{title:'Resgate por outra rede',desc:'A rede Saúde está alimentada. Feche as duas interligações para levar energia ao Setor Técnico sem fechar a alimentação principal.',solar:4,capacity:6,inverter:6,openLines:['lab-branch','civic-feed','health-tie','tech-tie'],forming:true},
};
export const kw=v=>Number(v.toFixed(2));
