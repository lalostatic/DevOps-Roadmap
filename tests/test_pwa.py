import json
import struct
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "course"))
import build


class PwaBuildTests(unittest.TestCase):
    def test_manifest_and_precache_are_scoped_and_versioned(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            (output / "assets" / "labs").mkdir(parents=True)
            (output / "index.html").write_text("home", encoding="utf-8")
            (output / "semana-02.html").write_text("chapter", encoding="utf-8")
            (output / "assets" / "labs" / "code-lab.js").write_text("lab", encoding="utf-8")
            with patch.object(build, "OUT", output):
                build.write_pwa()
                worker = (output / "service-worker.js").read_text(encoding="utf-8")
                urls = json.loads(worker.split("const PRECACHE_URLS = ", 1)[1].split(";", 1)[0])
                self.assertIn("./index.html", urls)
                self.assertIn("./semana-02.html", urls)
                self.assertIn("./assets/labs/code-lab.js", urls)
                self.assertNotIn("./service-worker.js", urls)
                self.assertTrue(all((output / url[2:]).is_file() for url in urls))
                manifest = json.loads((output / "manifest.webmanifest").read_text(encoding="utf-8"))
                self.assertEqual(manifest["scope"], "./")
                self.assertEqual(manifest["start_url"], "./index.html")
                for icon in manifest["icons"]:
                    data = (output / icon["src"]).read_bytes()
                    width, height = struct.unpack(">II", data[16:24])
                    self.assertEqual(icon["sizes"], f"{width}x{height}")
                    self.assertEqual(data[:8], b"\x89PNG\r\n\x1a\n")
                build.write_pwa()
                self.assertEqual(worker, (output / "service-worker.js").read_text(encoding="utf-8"))
                (output / "assets" / "labs" / "code-lab.js").write_text("updated", encoding="utf-8")
                build.write_pwa()
                self.assertNotEqual(worker, (output / "service-worker.js").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
