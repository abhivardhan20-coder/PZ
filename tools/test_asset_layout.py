"""Verify the canonical runtime asset layout without modifying the source."""
import json
import re
import unittest

from extract_b06 import GAME, ROOT, asset_path, module_path


class AssetLayoutTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.manifest = json.loads((GAME / "manifest.json").read_text(encoding="utf8"))

    def test_manifest_paths_exist_and_are_unique(self):
        paths = []
        for group in ("modules", "scripts", "assets"):
            for key, row in self.manifest[group].items():
                with self.subTest(group=group, key=key):
                    path = (GAME / row["path"]).resolve()
                    self.assertTrue(path.is_relative_to(GAME.resolve()))
                    self.assertTrue(path.is_file(), row["path"])
                    paths.append(row["path"])
                    if group == "assets":
                        self.assertEqual(path.stat().st_size, row["bytes"])
        self.assertEqual(len(paths), len(set(paths)))

    def test_extractor_matches_current_module_locations(self):
        for key, row in self.manifest["modules"].items():
            with self.subTest(key=key):
                self.assertEqual(module_path(key), row["path"])

    def test_extractor_matches_hvr_and_actor_payload_locations(self):
        for key, row in self.manifest["assets"].items():
            if not re.match(r"^(?:hvr-|pz-actor-)", key):
                continue  # Other installed asset families have separate installers.
            with self.subTest(key=key):
                extension = "." + row["path"].rsplit(".", 1)[1]
                self.assertEqual(asset_path(key, extension), row["path"])

    def test_legacy_layout_replaced(self):
        for old in ("V0", "Characters", "Props", "Vegetation"):
            self.assertFalse((ROOT / old).exists(), old)
        self.assertTrue((ROOT / "archive/hillview-builds").is_dir())
        self.assertTrue((ROOT / "asset-sources/simulations/water").is_dir())
        self.assertTrue((ROOT / "playable" / self.manifest["source"]).is_file())


if __name__ == "__main__":
    unittest.main()
