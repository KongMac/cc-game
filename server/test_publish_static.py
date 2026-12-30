import hashlib
import io
import json
from pathlib import Path
import tarfile
import tempfile
import unittest
from unittest.mock import patch
from server import publish_static as pub


class Publisher(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        self.rev = '5' * 40
        self.entry = 'assets/index-A1.js'
        self.files = {
            'index.html': f'<script src="./{self.entry}"></script>'.encode(),
            self.entry: ' '.join(pub.MARKERS).encode(),
        }

    def extract(self, extra=None, symlink=False):
        archive = self.root / 'dist.tgz'
        meta = {'source': '6' * 40, 'format': 1, 'files': {
            k: hashlib.sha256(v).hexdigest() for k, v in self.files.items()}}
        with tarfile.open(archive, 'w:gz') as out:
            for key, val in {**self.files, pub.MANIFEST: json.dumps(meta).encode(), **(extra or {})}.items():
                item = tarfile.TarInfo('cc-game-' + self.rev + '/' + key)
                if symlink and key == self.entry:
                    item.type = tarfile.SYMTYPE
                    item.linkname = '/tmp/other'
                else:
                    item.size = len(val)
                out.addfile(item, io.BytesIO(val))
        with tempfile.TemporaryDirectory(dir=self.root) as dest:
            return pub.unpack(archive, Path(dest), self.rev)

    def test_valid(self):
        self.assertEqual(self.extract(), ('6' * 40, self.entry))

    def test_pages_domain_is_metadata_only(self):
        self.assertEqual(self.extract({'CNAME': b'ccgame.zhuamax.com\n'}), ('6' * 40, self.entry))
        with self.assertRaisesRegex(ValueError, 'Unexpected Pages domain'):
            self.extract({'CNAME': b'wrong.example.org\n'})

    def test_static_only(self):
        for name in ['api/index.js', 'assets/../index.js', 'server/vault.db', '.env', 'assets/.key.js']:
            with self.subTest(name=name), self.assertRaises(ValueError):
                self.extract({name: b''})
        with self.assertRaises(ValueError):
            self.extract(symlink=True)

    def test_changed_or_missing_login(self):
        with self.assertRaisesRegex(ValueError, 'checksum'):
            self.extract({self.entry: b'unexpected'})
        self.files[self.entry] = self.files[self.entry].replace(b'/auth/login', b'')
        with self.assertRaisesRegex(ValueError, 'account'):
            self.extract()

    def test_stale_branch_keeps_live_site(self):
        old = self.root / 'old'
        old.mkdir()
        with patch.object(pub, 'ROOT', self.root), patch.object(pub, 'CURRENT', self.root / 'current'), \
                patch.object(pub, 'head', side_effect=[self.rev, '7' * 40]), patch.object(pub, 'curl'), \
                patch.object(pub, 'unpack', return_value=('6' * 40, self.entry)), patch.object(pub, 'activate') as activate:
            pub.switch(old)
            with self.assertRaisesRegex(ValueError, 'Stale release'):
                pub.main()
            self.assertEqual(pub.CURRENT.resolve(), old)
            activate.assert_not_called()

    def test_rollback(self):
        old, new = self.root / 'old', self.root / 'new'
        old.mkdir()
        new.mkdir()
        (new / 'index.html').write_bytes(b'new')
        with patch.object(pub, 'ROOT', self.root), patch.object(pub, 'CURRENT', self.root / 'current'), \
                patch.object(pub, 'healthy'), patch.object(pub, 'local', return_value=b'bad response'):
            pub.switch(old)
            with self.assertRaisesRegex(ValueError, 'Wrong live page'):
                pub.activate(new, self.entry)
            self.assertEqual(pub.CURRENT.resolve(), old)
