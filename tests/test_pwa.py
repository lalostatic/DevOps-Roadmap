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
            (output / "assets" / "labs" / "engine").mkdir()
            (output / "assets" / "labs" / "engine" / "git-engine.mjs").write_text("engine", encoding="utf-8")
            (output / "assets" / "labs" / "missions").mkdir()
            (output / "assets" / "labs" / "missions" / "git-missions.mjs").write_text("missions", encoding="utf-8")
            (output / "assets" / "labs" / "lab-core" / "components").mkdir(parents=True)
            (output / "assets" / "labs" / "lab-core" / "components" / "mission-panel.mjs").write_text("core", encoding="utf-8")
            with patch.object(build, "OUT", output):
                build.write_pwa()
                worker = (output / "service-worker.js").read_text(encoding="utf-8")
                urls = json.loads(worker.split("const PRECACHE_URLS = ", 1)[1].split(";", 1)[0])
                self.assertIn("./index.html", urls)
                self.assertIn("./semana-02.html", urls)
                self.assertIn("./assets/labs/code-lab.js", urls)
                self.assertIn("./assets/labs/engine/git-engine.mjs", urls)
                self.assertIn("./assets/labs/missions/git-missions.mjs", urls)
                self.assertIn("./assets/labs/lab-core/components/mission-panel.mjs", urls)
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


class ThemeBuildTests(unittest.TestCase):
    def test_theme_bootstrap_precedes_stylesheet_and_toggle_is_accessible(self):
        page = build.layout("Prueba", "inicio", "<p>Contenido</p>")
        self.assertLess(page.index("document.documentElement.dataset.theme"), page.index("assets/app.css"))
        self.assertIn('window.matchMedia("(prefers-color-scheme: dark)")', page)
        self.assertIn('localStorage.getItem("devops-roadmap-theme")', page)
        self.assertIn('data-theme-toggle aria-pressed="false" aria-label="Cambiar tema de color"', page)
        self.assertIn('class="icon-sun"', page)
        self.assertIn('class="icon-moon"', page)
        self.assertIn("assets/app.css?v=8", page)


if __name__ == "__main__":
    unittest.main()
