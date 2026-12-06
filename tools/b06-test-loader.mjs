// Node-only loader for the same module paths used by the standalone build.
import {readFileSync} from 'node:fs';
const root=new URL('../game/',import.meta.url);
const modules=JSON.parse(readFileSync(new URL('manifest.json',root),'utf8')).modules;
export async function resolve(specifier,context,next){if(Object.hasOwn(modules,specifier))return {url:new URL(modules[specifier].path,root).href,shortCircuit:true};return next(specifier,context);}
