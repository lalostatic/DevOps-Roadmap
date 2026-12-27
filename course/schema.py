"""Validador del esquema declarativo para capítulos interactivos (JSON)."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

REQUIRED_CHAPTER_KEYS = {
    "schemaVersion",
    "id",
    "num",
    "title",
    "hours",
    "goal",
    "why",
    "skills",
    "glossary",
    "liveProject",
    "lessons",
    "feynman",
    "flash",
    "resources",
    "rubric",
}

VALID_STAGE_KINDS = {
    "visual-analogy",
    "arch-diagram",
    "terminal-sandbox",
    "troubleshoot-lab",
    "live-project",
    "mission-3d",
}

VALID_CHECKPOINT_KINDS = {
    "single-choice",
    "block-builder",
}


class ChapterSchemaError(ValueError):
    """Error lanzado cuando un archivo JSON de capítulo incumple el contrato."""


def validate_chapter_data(data: dict[str, Any], source: str = "<chapter>") -> dict[str, Any]:
    if not isinstance(data, dict):
        raise ChapterSchemaError(f"{source}: la raíz debe ser un objeto JSON.")

    missing = sorted(REQUIRED_CHAPTER_KEYS - set(data.keys()))
    if missing:
        raise ChapterSchemaError(f"{source}: faltan claves obligatorias: {', '.join(missing)}.")

    if data["schemaVersion"] != 1:
        raise ChapterSchemaError(f"{source}: schemaVersion debe ser 1.")

    if not isinstance(data["lessons"], list) or not data["lessons"]:
        raise ChapterSchemaError(f"{source}: 'lessons' debe ser una lista no vacía.")

    seen_ids: set[str] = set()
    for index, lesson in enumerate(data["lessons"]):
        if not isinstance(lesson, dict):
            raise ChapterSchemaError(f"{source}: lessons[{index}] debe ser un objeto.")
        for key in ("id", "title", "duration", "summary", "standard", "hacker", "stage", "checkpoint"):
            if key not in lesson:
                raise ChapterSchemaError(f"{source}: lessons[{index}] requiere '{key}'.")
        lid = lesson["id"]
        if not isinstance(lid, str) or not lid or lid in seen_ids:
            raise ChapterSchemaError(f"{source}: id de micro-lección duplicado o inválido: {lid!r}.")
        seen_ids.add(lid)

        for route in ("standard", "hacker"):
            if not isinstance(lesson[route], dict) or "blocks" not in lesson[route]:
                raise ChapterSchemaError(f"{source}: lessons[{index}].{route} requiere 'blocks'.")

        stage = lesson["stage"]
        if not isinstance(stage, dict) or stage.get("kind") not in VALID_STAGE_KINDS:
            raise ChapterSchemaError(
                f"{source}: lessons[{index}].stage.kind inválido: {stage.get('kind') if isinstance(stage, dict) else stage!r}."
            )

        checkpoint = lesson["checkpoint"]
        if not isinstance(checkpoint, dict) or checkpoint.get("kind") not in VALID_CHECKPOINT_KINDS:
            raise ChapterSchemaError(
                f"{source}: lessons[{index}].checkpoint.kind inválido."
            )

    if not isinstance(data["glossary"], dict):
        raise ChapterSchemaError(f"{source}: 'glossary' debe ser un mapa término -> definición.")

    if not isinstance(data["liveProject"], dict) or "chapterTitle" not in data["liveProject"]:
        raise ChapterSchemaError(f"{source}: 'liveProject' requiere 'chapterTitle'.")

    return data


def load_chapters_dir(chapters_dir: Path) -> dict[str, dict[str, Any]]:
    chapters: dict[str, dict[str, Any]] = {}
    if not chapters_dir.is_dir():
        return chapters
    for path in sorted(chapters_dir.glob("*.json")):
        raw = json.loads(path.read_text(encoding="utf-8"))
        validated = validate_chapter_data(raw, source=path.name)
        chapters[validated["id"]] = validated
    return chapters
