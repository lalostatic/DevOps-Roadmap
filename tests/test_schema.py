import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "course"))

import build
import schema


class ChapterSchemaTests(unittest.TestCase):
    def test_all_13_chapters_pass_schema_validation(self):
        chapters = schema.load_chapters_dir(ROOT / "course" / "chapters")
        expected_ids = [f"{i:02d}" for i in range(1, 14)]
        self.assertEqual(sorted(chapters.keys()), expected_ids)
        self.assertEqual(len(chapters["01"]["lessons"]), 5)
        self.assertTrue(chapters["01"]["lessons"][2]["stage"].get("guidedSteps"))
        for cid in expected_ids:
            blob = (ROOT / "course" / "chapters" / f"{cid}-{chapters[cid]['slug']}.json").read_text(encoding="utf-8").lower()
            self.assertNotIn("niños de primaria", blob)
            self.assertNotIn("modo primaria", blob)
            self.assertEqual(chapters[cid]["lessons"][0]["stage"].get("kind"), "visual-analogy")
            self.assertTrue(chapters[cid]["lessons"][0]["stage"].get("visualTheme"))
        for cid in expected_ids[1:]:
            self.assertEqual(len(chapters[cid]["lessons"]), 4)
            stage_kinds = [lesson["stage"]["kind"] for lesson in chapters[cid]["lessons"]]
            self.assertIn("mission-3d", stage_kinds)
            mission_lesson = next(l for l in chapters[cid]["lessons"] if l["stage"]["kind"] == "mission-3d")
            self.assertTrue(mission_lesson["stage"].get("guidedSteps"))

    def test_schema_rejects_missing_required_keys(self):
        with self.assertRaises(schema.ChapterSchemaError):
            schema.validate_chapter_data({"schemaVersion": 1, "id": "99"}, source="bad.json")

    def test_build_renders_3d_campus_and_all_13_interactive_chapters(self):
        build.main()
        index_html = (ROOT / "docs" / "index.html").read_text(encoding="utf-8")
        self.assertIn('id="campus-3d-root"', index_html)
        self.assertIn("assets/game/campus-3d.mjs", index_html)
        self.assertEqual(index_html.count("<h1"), 1)

        for i in range(1, 14):
            html = (ROOT / "docs" / f"semana-{i:02d}.html").read_text(encoding="utf-8")
            self.assertIn("data-chapter-workspace", html)
            self.assertIn("assets/styles/workspace.css", html)
            self.assertIn("assets/styles/game3d.css", html)
            self.assertIn('id="chapter-data"', html)
            self.assertEqual(html.count("<h1"), 1)

        worker = (ROOT / "docs" / "service-worker.js").read_text(encoding="utf-8")
        self.assertIn("./assets/game/campus-3d.mjs", worker)
        self.assertIn("./assets/game/mission-scene-3d.mjs", worker)
        self.assertIn("./assets/vendor/three/three.module.js", worker)
        self.assertTrue((ROOT / "docs" / "assets" / "vendor" / "three" / "three.core.js").is_file())


if __name__ == "__main__":
    unittest.main()
