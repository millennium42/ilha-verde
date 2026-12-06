import init,{RelateDb} from './vendor/relate.js';
import {assets,lines} from './grid.js?v=8';
export async function createGridGraph(wasm) {
 await init(wasm?{module_or_path:wasm}:undefined);
 const db=new RelateDb();
 const q=(s,p)=>{const o=JSON.parse(db.execute(s,p?JSON.stringify(p):null));if(o.error)throw Error(o.error);return o.rows;};
 for(const a of assets)q('CREATE (:Asset {id:$id,name:$name,kind:$kind})',{id:a.id,name:a.name,kind:a.kind});
 for(const e of lines)q('MATCH (a:Asset {id:$from}), (b:Asset {id:$to}) CREATE (a)-[:FEEDS {edge:$id}]->(b)',e);
 function routes(openEdges){
  return q("MATCH p=(s:Asset {kind:'source'})-[:FEEDS*1..7]->(t:Asset {kind:'load'}) WHERE none(r IN relationships(p) WHERE r.edge IN $open) RETURN s.id AS source,t.id AS load,[n IN nodes(p) | n.id] AS path",[...openEdges].length?{open:[...openEdges]}:{open:[]});
 }
 return {routes,close:()=>db.free()};
}
