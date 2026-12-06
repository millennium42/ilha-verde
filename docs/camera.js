import {districts} from './grid.js?v=8';

const origins={
 wide:[[1190,25],[1190,475],[1770,25],[1770,475],[2350,245]],
 small:[[419,15],[419,443],[831,15],[831,443],[1243,225]],
};
export function atlas(small){
 const kind=small?'small':'wide',w=small?382:546,h=small?400:420;
 return districts.map((d,i)=>{
  const [x,y]=origins[kind][i],hub=[x+(small?78:112),y+164,d.name];
  const loads=d.loads.map(([id,name],j)=>[id,[x+(small?282:414),y+79+j*(small?62:65),name]]);
  return {...d,box:[x,y,w,h],hub,loadPoints:loads};
 });
}
export function area(zone,small){
 if(zone==='center')return small?[0,0,354,630]:[0,0,1120,592];
 if(zone==='all')return small?[0,0,1634,865]:[0,0,2920,925];
 return atlas(small).find(d=>d.id===zone)?.box??area('center',small);
}
export function zoomView(view,factor,world){
 const [x,y,w,h]=view;
 const min=280,max=world[2]*1.06;
 const width=Math.max(min,Math.min(max,w*factor));
 const q=width/w;
 return constrain([x+(w-width)/2,y+(h-h*q)/2,width,h*q],world);
}
export function constrain([x,y,w,h],world){
 const bound=(n,size,total)=>size>=total?(total-size)/2:Math.max(0,Math.min(total-size,n));
 return [bound(x,w,world[2]),bound(y,h,world[3]),w,h];
}
