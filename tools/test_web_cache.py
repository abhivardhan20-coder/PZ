import unittest
from build_web import module_urls, startup_preloads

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

if __name__ == '__main__':
    unittest.main()
