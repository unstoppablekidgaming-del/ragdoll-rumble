#!/usr/bin/env python3
"""Uploads the game's own sound effects (sounds/*.ogg) to Roblox as Audio assets through Open Cloud and writes
their asset IDs to src/shared/SoundIds.luau. Only new or changed files are uploaded (ids.json remembers them).
Run by the publish workflow with API_KEY and UNIVERSE_ID set. Never fails the build: without permission
it leaves the game on its fallback sounds and says what to change."""
import hashlib, json, os, sys, time, urllib.request, urllib.error, uuid

HERE = os.path.dirname(os.path.abspath(__file__))
IDS = os.path.join(HERE, 'ids.json')
LUAU = os.path.join(HERE, '..', 'src', 'shared', 'SoundIds.luau')
KEY = os.environ.get('API_KEY', '')
UNI = os.environ.get('UNIVERSE_ID', '')

def warn(msg): print('::warning::' + msg)

def req(url, data=None, headers=None, method=None):
    r = urllib.request.Request(url, data=data, headers=headers or {}, method=method)
    try:
        with urllib.request.urlopen(r, timeout=60) as resp:
            return resp.status, json.loads(resp.read() or b'{}')
    except urllib.error.HTTPError as e:
        body = e.read().decode('utf-8', 'replace')
        return e.code, {'error': body}

def write_luau(ids):
    lines = ['--!nocheck', '-- Asset IDs of the game\'s own sound effects (made by roblox/sounds/make_sounds.py).',
             '-- Written by roblox/sounds/upload.py during publishing; missing ones fall back to built-in sounds.', 'return {']
    for n in sorted(ids):
        if ids[n].get('id'):
            lines.append('\t%s = "rbxassetid://%s",' % (n, ids[n]['id']))
    if lines[-1] == 'return {':
        lines[-1] = 'return {}'
    else:
        lines.append('}')
    with open(LUAU, 'w') as f:
        f.write('\n'.join(lines) + '\n')

def main():
    ids = json.load(open(IDS)) if os.path.exists(IDS) else {}
    files = sorted(f for f in os.listdir(HERE) if f.endswith('.ogg'))
    todo = []
    for f in files:
        n = f[:-4]
        sha = hashlib.sha1(open(os.path.join(HERE, f), 'rb').read()).hexdigest()
        if ids.get(n, {}).get('sha') != sha or not ids.get(n, {}).get('id'):
            todo.append((n, f, sha))
    if not todo:
        print('All %d sounds already uploaded.' % len(files)); write_luau(ids); return
    if not KEY or not UNI:
        warn('Sound upload skipped (no API key / universe id).'); write_luau(ids); return
    creator = None
    if os.environ.get('CREATOR_ID'):
        creator = {('groupId' if os.environ.get('CREATOR_TYPE', '').lower() == 'group' else 'userId'): os.environ['CREATOR_ID']}
    if not creator:
        code, g = req('https://develop.roblox.com/v1/universes/' + UNI)
        print('develop.roblox.com:', code, {k: g.get(k) for k in ('creatorType', 'creatorTargetId', 'error')})
        if code == 200 and g.get('creatorTargetId'):
            creator = {('groupId' if g.get('creatorType') == 'Group' else 'userId'): str(g['creatorTargetId'])}
    if not creator:
        code, g = req('https://games.roblox.com/v1/games?universeIds=' + UNI)
        try:
            cr = g['data'][0]['creator']
            print('games.roblox.com creator:', cr)
            if int(cr.get('id') or 0) > 0:
                creator = {'groupId': str(cr['id'])} if cr.get('type') == 'Group' else {'userId': str(cr['id'])}
        except Exception:
            print('games.roblox.com:', code, str(g)[:300])
    if not creator:
        warn('Could not find who owns the game, so the sounds were not uploaded. Add a repository variable '
             'ROBLOX_CREATOR_ID with your Roblox user ID (the number in your profile link).')
        write_luau(ids); return
    print('Uploading %d sound(s) as %s' % (len(todo), creator))
    for n, f, sha in todo:
        meta = {'assetType': 'Audio', 'displayName': 'RR ' + n, 'description': 'Ragdoll Rumble sound effect',
                'creationContext': {'creator': creator}}
        b = uuid.uuid4().hex
        body = (('--%s\r\nContent-Disposition: form-data; name="request"\r\nContent-Type: application/json\r\n\r\n' % b).encode()
                + json.dumps(meta).encode()
                + ('\r\n--%s\r\nContent-Disposition: form-data; name="fileContent"; filename="%s"\r\nContent-Type: audio/ogg\r\n\r\n' % (b, f)).encode()
                + open(os.path.join(HERE, f), 'rb').read() + ('\r\n--%s--\r\n' % b).encode())
        code, r = req('https://apis.roblox.com/assets/v1/assets', body,
                      {'x-api-key': KEY, 'Content-Type': 'multipart/form-data; boundary=' + b}, 'POST')
        if code in (401, 403):
            warn('Roblox refused the sound upload (HTTP %d). To use the game\'s own sounds, edit the Open Cloud API key at '
                 'create.roblox.com > Open Cloud > API Keys: add the "assets" API with Read and Write. %s' % (code, r.get('error', '')[:200]))
            break
        if code != 200:
            warn('Upload of %s failed (HTTP %d): %s' % (n, code, str(r)[:300])); continue
        op = r.get('path') or ('operations/' + str(r.get('operationId')))
        aid = r.get('response', {}).get('assetId') if r.get('done') else None
        for _ in range(30):
            if aid: break
            time.sleep(2)
            c2, o = req('https://apis.roblox.com/assets/v1/' + op, headers={'x-api-key': KEY})
            if c2 == 200 and o.get('done'):
                aid = o.get('response', {}).get('assetId')
                if not aid: warn('%s: %s' % (n, str(o)[:300]))
                break
        if aid:
            ids[n] = {'sha': sha, 'id': str(aid)}
            print('  %-12s -> %s' % (n, aid))
            json.dump(ids, open(IDS, 'w'), indent=1, sort_keys=True)
        time.sleep(0.5)
    write_luau(ids)

if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        warn('Sound upload error: %s' % e)
        if not os.path.exists(LUAU):
            open(LUAU, 'w').write('--!nocheck\nreturn {}\n')
    sys.exit(0)
