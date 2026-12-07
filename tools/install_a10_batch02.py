#!/usr/bin/env python3
"""Install the six hash-verified assets from the two original ZIPs or a payload bundle.
Run only in the integration branch checkout. No replacement engine or HTML is copied.
"""
import argparse,base64,gzip,hashlib,json,re,zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
GAME=ROOT/'game'
sha=lambda b:hashlib.sha256(b).hexdigest()
def payload(html):
    m=re.search(rb'<script id="mesh" type="application/octet-stream">(.*?)</script>',html,re.S)
    if not m:raise ValueError('Missing mesh script')
    return base64.b64decode(m[1],validate=True)
def main():
    p=argparse.ArgumentParser();p.add_argument('archives',nargs='*',type=Path);p.add_argument('--payload-dir',type=Path);a=p.parse_args()
    if bool(a.archives)==bool(a.payload_dir) or a.archives and len(a.archives)!=2:p.error('supply both original ZIPs or --payload-dir')
    source=json.loads((GAME/'data/b06/a10-batch02-source.json').read_text());records=source['assets'];byhash={r['htmlSha256']:r for r in records};inputs={}
    if a.payload_dir:
        for r in records:inputs[r['key']]=(a.payload_dir/(r['key']+'.gz')).read_bytes()
    else:
        for path in a.archives:
            with zipfile.ZipFile(path) as z:
                if sha(z.read('manifest.json'))!=source['sourceManifestSha256'] or sha(z.read('README.md'))!=source['sourceReadmeSha256']:raise ValueError('Source documentation mismatch')
                for n in z.namelist():
                    if not n.endswith('.html'):continue
                    h=z.read(n);r=byhash.get(sha(h))
                    if not r or r['key'] in inputs:raise ValueError('Unexpected or duplicate HTML '+n)
                    inputs[r['key']]=payload(h)
    if set(inputs)!={r['key'] for r in records}:raise ValueError('Missing source payload')
    manifest_path=GAME/'manifest.json';template_path=GAME/'index.template.html';manifest=json.loads(manifest_path.read_text());template=template_path.read_text()
    pending=[]
    for r in records:
        key=r['key'];b=inputs[key];raw=gzip.decompress(b)
        if len(b)!=r['gzipBytes'] or sha(b)!=r['gzipSha256'] or len(raw)!=r['glbBytes'] or sha(raw)!=r['glbSha256'] or raw[:4]!=b'glTF':raise ValueError('Payload integrity mismatch '+key)
        target=GAME/'assets/props/a10-b02'/(key+'.gz');row={'path':target.relative_to(GAME).as_posix(),'sha256':r['gzipSha256'],'bytes':len(b)}
        if key in manifest['assets'] and manifest['assets'][key]!=row:raise ValueError('Refusing to replace differing manifest entry '+key)
        if target.exists() and sha(target.read_bytes())!=r['gzipSha256']:raise ValueError('Refusing to overwrite differing file '+key)
        manifest['assets'][key]=row;marker='@@B06:ASSET:'+key+'@@'
        if marker not in template:
            anchor='<script type="application/octet-stream" id="pz-actor-adventurer">'
            if template.count(anchor)!=1:raise ValueError('Missing unique insertion anchor')
            template=template.replace(anchor,f'<script type="application/octet-stream" id="{key}">{marker}</script>\n'+anchor)
        pending.append((target,b))
    for target,b in pending:target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(b)
    manifest_path.write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n');template_path.write_text(template)
    print(f'Installed {len(pending)} exact compressed GLBs ({sum(len(b) for _,b in pending):,} bytes).')
if __name__=='__main__':main()
