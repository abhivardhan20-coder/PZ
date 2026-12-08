import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from urllib.parse import urljoin
from build_web import module_urls, startup_preloads, release_version, host_module_url
from extract_b06 import module_path, write

class CacheTests(unittest.TestCase):
    def test_one_change_does_not_invalidate_others(self):
        a = {'three': ('vendor/three.mjs', b'export const n=1'), 'pz/a': ('src/a.mjs', b'import "three";')}
        b = {**a, 'pz/a': ('src/a.mjs', b'import "three"; export const x=2;')}
        first, mode = module_urls(a, 'first')
        second, mode2 = module_urls(b, 'second')
        self.assertTrue(mode and mode2)
        self.assertEqual(first['three'], second['three'])
        self.assertNotEqual(first['pz/a'], second['pz/a'])
    def test_preloads_reuse_only_known_import_map_urls(self):
        links = startup_preloads({'three': './pz-modules/abc/three.mjs', 'unrelated': './other.mjs'})
        self.assertEqual(links, b'<link rel="modulepreload" href="./pz-modules/abc/three.mjs">')

    def test_relative_import_conservatively_preserves_layout(self):
        urls, mode = module_urls({'a': ('src/a.mjs', b'import "./b.mjs";'), 'b': ('src/b.mjs', b'export const b=1')}, 'release')
        self.assertFalse(mode)
        self.assertEqual(urls['a'], 'pz-modules/release/src/a.mjs')
        self.assertEqual(urls['b'], 'pz-modules/release/src/b.mjs')
        self.assertFalse(module_urls({'a': ('a.mjs', b'export {}')}, 'release', [b'import("../a.mjs")'])[1])

    def test_host_only_change_invalidates_release_wide_cache_and_preserves_layout(self):
        modules = {'dep': ('src/runtime/dep.mjs', b'export const value=1;')}
        path = 'src/host/hillview-host.mjs'
        old = b'import "../runtime/dep.mjs";'
        new = old + b'export const changed=1;'
        first = release_version(modules, [(path, old)])
        second = release_version(modules, [(path, new)])
        self.assertNotEqual(first, second)
        self.assertEqual(first, release_version(modules, [(path, old)]))
        urls, independent = module_urls(modules, first, [old])
        self.assertFalse(independent)
        host = host_module_url(path, old, first, independent)
        self.assertEqual(urljoin(host, '../runtime/dep.mjs'), urls['dep'])
        self.assertNotEqual(host, host_module_url(path, new, second, False))
        self.assertEqual(host_module_url(path, old, first, True), host_module_url(path, old, second, True))

class ExtractSafetyTests(unittest.TestCase):
    def test_module_paths_reject_traversal_for_all_prefixes(self):
        for spec in ('three/addons/../../../../escape.js', 'hvr/../../escape', 'pz/../escape.mjs', 'hvr//escape', 'three/addons/./escape.js', 'hvr/..\\escape'):
            with self.subTest(spec=spec), self.assertRaises(ValueError):
                module_path(spec)
        self.assertEqual(module_path('three/addons/controls/OrbitControls.js'), 'src/vendor/three-addons/controls/OrbitControls.js')
        self.assertEqual(module_path('hvr/gltf'), 'src/vendor/gltf.mjs')
        self.assertEqual(module_path('pz/deps/road-core.js'), 'src/runtime/deps/road-core.js')

    def test_extraction_writer_cannot_escape_game_directory(self):
        with TemporaryDirectory() as temp:
            root = Path(temp) / 'game'
            root.mkdir()
            with patch('extract_b06.GAME', root):
                with self.assertRaises(ValueError):
                    write('../escaped.txt', b'no')
                write('src/example.mjs', b'yes')
            self.assertFalse((root.parent / 'escaped.txt').exists())
            self.assertEqual((root / 'src/example.mjs').read_bytes(), b'yes')

if __name__ == '__main__':
    unittest.main()
