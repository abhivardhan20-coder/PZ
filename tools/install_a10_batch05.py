#!/usr/bin/env python3
"""Install the exact verified Batch05 payload bundle into this checkout.
The quarantined heavy donors are verified but never registered in the runtime.
"""
import argparse,hashlib,json,gzip,zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];GAME=ROOT/'game'
def sha(b):return hashlib.sha256(b).hexdigest()
def verify(r,b):
 if len(b)!=r['bytes'] or sha(b)!=r['sha']:raise ValueError('Compressed hash mismatch '+r['key'])
 raw=gzip.decompress(b)
 if len(raw)!=r['glbBytes'] or sha(raw)!=r['glbSha256'] or raw[:4]!=b'glTF':raise ValueError('Decoded GLB mismatch '+r['key'])
def main():
 p=argparse.ArgumentParser();p.add_argument('bundle',nargs='?',type=Path);p.add_argument('--verify-installed',action='store_true');a=p.parse_args()
 rows=json.loads((GAME/'data/b06/a10-batch05-payloads.json').read_text());mp=GAME/'manifest.json';tp=GAME/'index.template.html';manifest=json.loads(mp.read_text());template=tp.read_text();pending=[]
 if a.verify_installed:
  for r in rows:
   if r['disposition'].startswith('quarantined'):
    if r['key'] in manifest['assets']:raise ValueError('Quarantined payload registered '+r['key'])
    continue
   path=ROOT/r['path'];verify(r,path.read_bytes());assert manifest['assets'][r['key']]=={'path':path.relative_to(GAME).as_posix(),'bytes':r['bytes'],'sha256':r['sha']};assert template.count('@@B06:ASSET:'+r['key']+'@@')==1
  print('10 non-quarantined candidate payloads verified. Visual/gameplay acceptance still separate.');return
 if not a.bundle:p.error('Supply the verified bundle ZIP or --verify-installed')
 with zipfile.ZipFile(a.bundle) as z:
  for r in rows:
   info=z.getinfo(r['path'])
   if info.file_size!=r['bytes']:raise ValueError('ZIP entry size mismatch '+r['key'])
   b=z.read(info);verify(r,b)
   if r['disposition'].startswith('quarantined'):continue
   path=ROOT/r['path'];entry={'path':path.relative_to(GAME).as_posix(),'bytes':len(b),'sha256':r['sha']}
   if path.exists() and sha(path.read_bytes())!=r['sha']:raise ValueError('Refusing to overwrite different payload '+str(path))
   if r['key'] in manifest['assets'] and manifest['assets'][r['key']]!=entry:raise ValueError('Conflicting manifest entry '+r['key'])
   marker='@@B06:ASSET:'+r['key']+'@@'
   if marker not in template:
    anchor='<script type="application/octet-stream" id="pz-actor-adventurer">'
    if template.count(anchor)!=1:raise ValueError('Missing unique asset insertion anchor')
    template=template.replace(anchor,'<script type="application/octet-stream" id="'+r['key']+'">'+marker+'</script>\n'+anchor)
   manifest['assets'][r['key']]=entry;pending.append((path,b))
 for path,b in pending:path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(b)
 mp.write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n');tp.write_text(template)
 print('Installed',len(pending),'verified candidate GLBs;',sum(len(b) for _,b in pending),'bytes. Quarantined donors excluded.')
if __name__=='__main__':main()
