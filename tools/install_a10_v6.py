#!/usr/bin/env python3
"""Verify all 18 exact V6 ZIP entries; install non-quarantined candidates only.
Run from the V6 preview branch. Does not commit, push or promote automatically.
"""
import argparse,hashlib,json,zipfile,gzip
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];GAME=ROOT/'game'
def main():
 p=argparse.ArgumentParser();p.add_argument('bundle',type=Path);a=p.parse_args()
 rows=json.loads((GAME/'data/b06/a10-v6-payloads.json').read_text());mp=GAME/'manifest.json';tp=GAME/'index.template.html';manifest=json.loads(mp.read_text());template=tp.read_text();pending=[]
 with zipfile.ZipFile(a.bundle) as z:
  for r in rows:
   info=z.getinfo(r['path'])
   if info.file_size!=r['bytes']:raise ValueError('size '+r['key'])
   b=z.read(info)
   if hashlib.sha256(b).hexdigest()!=r['sha'] or gzip.decompress(b)[:4]!=b'glTF':raise ValueError('hash/GLB '+r['key'])
   if r['quarantined']:continue
   target=GAME/'assets/props/a10-v6'/r['path'].removeprefix('production/')
   entry={'path':target.relative_to(GAME).as_posix(),'bytes':len(b),'sha256':r['sha']}
   if target.exists() and hashlib.sha256(target.read_bytes()).hexdigest()!=r['sha']:raise ValueError('Refusing overwrite '+str(target))
   if r['key'] in manifest['assets'] and manifest['assets'][r['key']]!=entry:raise ValueError('Conflicting registry '+r['key'])
   marker='@@B06:ASSET:'+r['key']+'@@'
   if marker not in template:
    anchor='<script type="application/octet-stream" id="pz-actor-adventurer">'
    if template.count(anchor)!=1:raise ValueError('Missing unique asset anchor')
    template=template.replace(anchor,'<script type="application/octet-stream" id="'+r['key']+'">'+marker+'</script>\n'+anchor)
   manifest['assets'][r['key']]=entry;pending.append((target,b))
 for target,b in pending:target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(b)
 mp.write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n');tp.write_text(template)
 print('Verified all 18; installed',len(pending),'non-quarantined candidates. Run build and visual QA before promotion.')
if __name__=='__main__':main()
