export const assets=[
 {id:'grid',name:'Rede externa',kind:'source',x:78,y:80},
 {id:'pcc',name:'Ponto de conexão',kind:'junction',x:280,y:80},
 {id:'bus',name:'Barramento local',kind:'junction',x:480,y:80},
 {id:'bess',name:'Bateria + inversor',kind:'source',x:78,y:210},
 {id:'pv',name:'Solar fotovoltaico',kind:'source',x:78,y:332},
 {id:'cold',name:'Refrigeração',kind:'load',x:675,y:80,kw:1.5,priority:1},
 {id:'comms',name:'Comunicações',kind:'load',x:675,y:170,kw:0.5,priority:2},
 {id:'shop',name:'Oficina',kind:'load',x:675,y:260,kw:4,priority:3},
 {id:'lab',name:'Laboratório',kind:'load',x:675,y:350,kw:0.6,priority:4},
];
export const lines=[
 {from:'grid',to:'pcc',id:'utility'},{from:'pcc',to:'bus',id:'main'},
 {from:'bess',to:'bus',id:'battery'},{from:'pv',to:'bus',id:'solar'},
 {from:'bus',to:'cold',id:'cold-branch'},{from:'bus',to:'comms',id:'comms-branch'},
 {from:'bus',to:'shop',id:'shop-branch'},{from:'bus',to:'lab',id:'lab-branch'},
];
export const scenarios={
 evening:{title:'Falta ao anoitecer',desc:'Solar zerado; a bateria sustenta as cargas prioritárias.',solar:0,reserve:2,inverter:3,labOpen:false,forming:true},
 isolated:{title:'Ramal isolado',desc:'O laboratório fica sem caminho, mesmo com energia sobrando.',solar:0,reserve:2,inverter:3,labOpen:true,forming:true},
 daylight:{title:'Falta durante o dia',desc:'A geração solar divide o atendimento com a bateria.',solar:1.5,reserve:2,inverter:3,labOpen:false,forming:true},
 noReference:{title:'Sem referência de rede',desc:'O solar não mantém a ilha sozinho no modelo.',solar:1.5,reserve:2,inverter:3,labOpen:false,forming:false},
};
export const kw=v=>Number(v.toFixed(2));
