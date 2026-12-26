"""离线包边界及可复现性。直接运行 python3 tests/package_test.py。"""
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "tools/package.py"
verify = runpy.run_path(str(SCRIPT))["verify"]


class PackageTest(unittest.TestCase):
    def test_offline_only(self):
        minimal = {"index.html": b'<script src="run.js"></script>', "run.js": b""}
        verify(minimal)
        for extra in ("../demo.js", ".env", "assets/../secret.png", "save.json",
                      "tests/demo.js", "debug.js", "assets/.git/id.png", "extra.zip"):
            with self.subTest(extra=extra), self.assertRaises(SystemExit):
                verify({**minimal, extra: b""})
        for src in ("missing.js", "../old/run.js", "https://example.invalid/a.js"):
            with self.subTest(src=src), self.assertRaises(SystemExit):
                verify({"index.html": f'<script src="{src}"></script>'.encode()})

    def test_reproducible(self):
        with tempfile.TemporaryDirectory() as tmp:
            one, two = (Path(tmp, f"{i}.zip") for i in (1, 2))
            for dest in (one, two):
                subprocess.run([sys.executable, str(SCRIPT), "--output", str(dest)], check=True)
            self.assertEqual(one.read_bytes(), two.read_bytes())
            with zipfile.ZipFile(one) as archive:
                names = set(archive.namelist())
                self.assertIn("index.html", names)
                self.assertTrue(any(f.startswith("assets/") for f in names))
                expected = {f.relative_to(ROOT / "game").as_posix(): f for f in
                            (ROOT / "game").rglob("*") if f.is_file() and f.name != ".DS_Store"}
                self.assertEqual(names, set(expected))
                for name, f in expected.items():
                    self.assertEqual(archive.read(name), f.read_bytes())


if __name__ == "__main__":
    unittest.main()
