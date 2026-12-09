// Dedicated one-shot worker; all URLs resolve in the host's import map.
self.onmessage=async({data:m})=>{try{
 if(m?.kind!=='a11-materials'||!Number.isInteger(m.seed)||typeof OffscreenCanvas!=='function')throw Error('A11 canvas worker unavailable');
 const [T,S]=await Promise.all([import(m.threeURL),import(m.sourceURL)]);
 const source=S.generateA11MaterialSource(T,m.seed,()=>new OffscreenCanvas(1,1));
 self.postMessage({source},Object.values(source.rows).map(r=>r.pixels.buffer));
}catch(e){self.postMessage({error:String(e?.message??e)});}};
