/* A20: fictional gameplay power state, unrelated to real electrical wiring. */
export const branches=Object.freeze(['street','apartment','retail']);
export function createGrid(){
 let feeder=true, branch=Object.fromEntries(branches.map(k=>[k,true])),tripped=new Set();
 const valid=k=>{if(!branches.includes(k))throw Error('Unknown Hillview circuit');};
 return {live(k){valid(k);return feeder&&branch[k]&&!tripped.has(k);},get feeder(){return feeder;},setFeeder(on){feeder=!!on;},setBranch(k,on){valid(k);branch[k]=!!on;},
 trip(k){valid(k);tripped.add(k);},reset(k){valid(k);tripped.delete(k);},serialize(){return {v:1,feeder,branch:{...branch},tripped:[...tripped]};},
 restore(s){if(s?.v!==1||typeof s.feeder!=='boolean'||!Array.isArray(s.tripped)||branches.some(k=>typeof s.branch?.[k]!=='boolean'))throw Error('Invalid circuit snapshot');s.tripped.forEach(valid);feeder=s.feeder;branch={...s.branch};tripped=new Set(s.tripped);}};
}
