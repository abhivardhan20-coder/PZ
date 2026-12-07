#!/usr/bin/env python3
"""Fail closed if the exact six production payloads aren't present and registered."""
import hashlib,json,gzip
from pathlib import Path
GAME=Path(__file__).resolve().parents[1]/'game'
source=json.loads((GAME/'data/b06/a10-batch02-source.json').read_text())
manifest=json.loads((GAME/'manifest.json').read_text())
template=(GAME/'index.template.html').read_text()
errors=[]
sha=lambda b:hashlib.sha256(b).hexdigest()
for r in source['assets']:
    key=r['key'];row=manifest['assets'].get(key)
    expected={'path':'assets/props/a10-b02/'+key+'.gz','bytes':r['gzipBytes'],'sha256':r['gzipSha256']}
    if row!=expected:
        errors.append(key+': missing or mismatched manifest entry');continue
    path=GAME/row['path']
    if not path.is_file():
        errors.append(key+': missing binary');continue
    b=path.read_bytes()
    if len(b)!=r['gzipBytes'] or sha(b)!=r['gzipSha256']:
        errors.append(key+': binary hash mismatch');continue
    raw=gzip.decompress(b)
    if len(raw)!=r['glbBytes'] or sha(raw)!=r['glbSha256'] or raw[:4]!=b'glTF':
        errors.append(key+': GLB hash mismatch')
    if template.count('@@B06:ASSET:'+key+'@@')!=1:
        errors.append(key+': template marker missing or duplicate')
if errors:
    raise SystemExit('BATCH02 PRODUCTION BLOCKED:\n'+'\n'.join(errors))
print('All six exact Batch02 payloads verified. Binary gate only; visual/gameplay acceptance remains separate.')
