#!/bin/bash
# Builds Ragdoll Rumble (RR-only copy kept for the GitHub repo) and the combined local page with the FPV drone game + game picker.
set -e
S=/tmp/claude-0/s/470786727703/scratchpad
bash $S/rr/build.sh
cp /home/user/ragdoll-rumble.html $S/rr_only.html          # <- the ONLY file that may go to the repo's index.html
(cd $S/fpv && npx esbuild src/main.js --bundle --minify --format=iife --target=es2020 --outfile=dist/fpv.js --log-level=warning)
python3 - <<'PY'
S='/tmp/claude-0/s/470786727703/scratchpad'
rr=open(S+'/rr_only.html').read()
fpv=open(S+'/fpv/dist/fpv.js').read()
assert '</script' not in fpv
glue=open(S+'/combo/glue.html').read()
inj='<script>/* FPV Drones (three.js r170, MIT) */\n'+fpv+'\n</script>\n'+glue+'\n'
i=rr.rindex('</body>')
out=rr[:i]+inj+rr[i:]
open('/home/user/ragdoll-rumble.html','w').write(out)
open('/home/user/ragdoll-rumble.txt','w').write(out)
print('combined', len(out)//1024, 'KB')
PY
