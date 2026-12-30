"""Read-only fetch from GitHub. No API deployment, DB access, or execution of release files."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tarfile
import tempfile
import time

ROOT = Path('/opt/cc-game/web')
CURRENT = ROOT / 'current'
REPO = 'KongMac/cc-game'
HOST = os.environ.get('CCGAME_WEB_HOST', 'ccgame.bykong.top')
if HOST not in ('ccgame.zhuamax.com', 'ccgame.bykong.top'):
    raise ValueError('Unexpected release host')
MANIFEST = 'ccgame-release.json'
MAX = 128 * 1024 * 1024
SHA = re.compile('[a-f0-9]{40}')
STATIC = re.compile(r'index\.html|[\w-]+\.svg|(?:assets|audio|models|textures)/(?:[\w.-]+/)*[\w.-]+\.(?:js|css|json|glb|gltf|bin|mp3|ogg|wav|webp|avif|jpe?g|png|svg|woff2?)', re.ASCII)
MARKERS = ('/auth/register', '/auth/login', '/auth/logout', '/vault/pull',
           '/vault/push', 'current-password', 'new-password', 'ccgame.bykong.top', 'ccgame.zhuamax.com')


def check(ok, message):
    if not ok:
        raise ValueError(message)


def curl(url, *flags, timeout=18):
    return subprocess.check_output(['curl', '-sS', '--proto', '=https',
        '--connect-timeout', '8', '--max-time', str(timeout), *flags, url])


def head(branch):
    # A cached branch tip can lag behind the other branch during successive builds.
    # Each timer interval must see a fresh ref. Archive URLs stay immutable.
    sha = curl(f'https://api.github.com/repos/{REPO}/commits/{branch}?check={int(time.time())}',
               '-f', '-H', 'Accept: application/vnd.github.sha').decode().strip()
    check(SHA.fullmatch(sha), 'Invalid branch revision')
    return sha


def read_manifest(path):
    meta = json.loads((path / MANIFEST).read_bytes())
    check(meta['format'] == 1 and SHA.fullmatch(meta['source']), 'Invalid manifest')
    return meta


def unpack(archive, dest, rev):
    prefix = f'cc-game-{rev}/'
    found, total = {}, 0
    with tarfile.open(archive, 'r|gz') as tar:
        for item in tar:
            if item.isdir():
                continue
            check(item.isfile() and item.name.startswith(prefix), 'Invalid tar entry')
            key = item.name[len(prefix):]
            if key == 'CNAME':
                check(item.size <= 255 and tar.extractfile(item).read().strip() == b'ccgame.zhuamax.com', 'Unexpected Pages domain')
                continue
            if key == '.nojekyll':
                continue
            check(key == MANIFEST or STATIC.fullmatch(key), 'Not a public asset: ' + key)
            check(all(not part.startswith('.') for part in key.split('/')), 'Unsafe path')
            path = dest / key
            total += item.size
            check(total <= MAX and len(found) < 5000 and not path.exists(), 'Duplicate or too large')
            path.parent.mkdir(exist_ok=True, parents=True)
            with tar.extractfile(item) as src, path.open('xb') as out:
                shutil.copyfileobj(src, out)
            if key != MANIFEST:
                found[key] = hashlib.sha256(path.read_bytes()).hexdigest()
    meta = read_manifest(dest)
    check(found == meta['files'], 'File list or checksum mismatch')
    html = (dest / 'index.html').read_text()
    refs = re.findall(r'(?:src|href)="\./(assets/[^"]+)"', html)
    entry = re.search(r'<script [^>]*src="\./(assets/index-[\w-]+\.js)"', html)
    check(entry and all(key in found for key in refs), 'Missing entry or preload')
    code = '\n'.join((dest / key).read_text() for key in found if key.endswith('.js'))
    check(all(s in code for s in MARKERS), 'Missing account integration')
    check(not re.search(r'/auth/(?:reset|forgot|recover|parent-reset)', code), 'Recovery forbidden')
    return meta['source'], entry[1]


def local(path, *flags):
    return curl(f'https://{HOST}/{path}', '--noproxy', '*', '--resolve', HOST + ':443:127.0.0.1', *flags, timeout=6)


def healthy():
    check(json.loads(local('api/health', '-f'))['ok'], 'Account service unavailable')
    check(local('api/vault/pull', '-o', '/dev/null', '-w', '%{http_code}') == b'401', 'Vault not guarded')


def switch(path):
    link = ROOT / '.next'
    link.unlink(missing_ok=True)
    link.symlink_to(path)
    link.replace(CURRENT)


def activate(dest, entry):
    old = CURRENT.resolve(strict=True)
    healthy()
    switch(dest)
    try:
        check(local('', '-f') == (dest / 'index.html').read_bytes(), 'Wrong live page')
        check(local(entry, '-f') == (dest / entry).read_bytes(), 'Wrong live bundle')
        healthy()
    except BaseException:
        switch(old)
        raise
    print('Published', dest.name, flush=True)
    # Only purge old static directories created here, always retain the previous one.
    for child in ROOT.iterdir():
        if (child not in (dest, old) and not child.is_symlink()
                and re.fullmatch(r'web-[0-9a-f]{40}-[\w-]{8}', child.name)
                and (child / MANIFEST).is_file()):
            shutil.rmtree(child)


def main():
    rev = head('gh-pages')
    if CURRENT.resolve().name.startswith('web-' + rev + '-'):
        return
    with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
        archive = Path(tmp) / 'dist.tgz'
        curl(f'https://codeload.github.com/{REPO}/tar.gz/{rev}', '-f', '-o', str(archive),
             '--max-filesize', str(MAX), timeout=95)
        stage = Path(tmp) / 'build'
        stage.mkdir()
        source, entry = unpack(archive, stage, rev)
        check(source == head('main'), 'Stale release, waiting for current main')
        # Keep a single generation of content-hashed chunks for open sessions.
        if (CURRENT / MANIFEST).exists():
            for key in read_manifest(CURRENT)['files']:
                if re.fullmatch(r'assets/[\w.-]+-[\w-]+\.(?:js|css)', key) and not (stage / key).exists():
                    os.link(CURRENT / key, stage / key)
        dest = ROOT / ('web-' + rev + '-' + os.urandom(4).hex())
        stage.rename(dest)
        activate(dest, entry)


if __name__ == '__main__':
    main()
