#!/usr/bin/env python3
"""Run the lightweight, repository-local Trellis consistency checks.

This check intentionally validates only durable structure.  It does not make
historical task state, workspace indexes, generated-file hashes, or release
secrets into a permanent CI contract.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parent.parent

# These are the local-state boundaries that must never become tracked project
# content.  Keep this list small and explicit; it is not a denylist scanner.
REQUIRED_IGNORE_RULES = (
    ".developer",
    "hooks.local.json",
    ".current-task",
    ".runtime/",
    ".ralph-state.json",
    ".agents/",
    ".agent-log",
    ".session-id",
    ".plan-log",
    "*.tmp",
    ".backup-*",
    "*.new",
    "**/__pycache__/",
    "**/*.pyc",
)

MARKDOWN_LINK_RE = re.compile(r"\]\(\s*(?:<([^>]+)>|([^\s)]+))")
NOTICE_PACKAGE_RE = re.compile(
    r"^\s*(?P<package>@mindfoldhq/trellis(?:-core)?)\s+(?P<version>\S+)\s*$"
)


class Checker:
    def __init__(self, root: Path) -> None:
        self.root = root
        self.tasks_root = root / ".trellis" / "tasks"
        self.spec_root = root / ".trellis" / "spec"
        self.errors: list[str] = []
        self.spec_links = 0
        self.task_json_files = 0
        self.jsonl_files = 0
        self.jsonl_entries = 0
        self.jsonl_seed_rows = 0

    def error(self, message: str) -> None:
        self.errors.append(message)

    def check_spec_links(self) -> None:
        """Check relative links in every spec index without crawling history."""
        if not self.spec_root.is_dir():
            self.error(f"missing spec directory: {self.relative(self.spec_root)}")
            return

        for source in sorted(self.spec_root.rglob("index.md")):
            try:
                lines = source.read_text(encoding="utf-8").splitlines()
            except OSError as exc:
                self.error(f"cannot read {self.relative(source)}: {exc}")
                continue

            for line_number, line in enumerate(lines, start=1):
                for match in MARKDOWN_LINK_RE.finditer(line):
                    destination = match.group(1) or match.group(2)
                    if self.is_external_or_anchor(destination):
                        continue

                    target = self.resolve_link(source, destination)
                    self.spec_links += 1
                    if target is None:
                        self.error(
                            f"{self.relative(source)}:{line_number}: "
                            f"link escapes repository: {destination}"
                        )
                    elif not target.exists():
                        self.error(
                            f"{self.relative(source)}:{line_number}: "
                            f"missing link target: {destination}"
                        )

    def check_task_json(self) -> None:
        if not self.tasks_root.is_dir():
            self.error(f"missing tasks directory: {self.relative(self.tasks_root)}")
            return

        for path in sorted(self.tasks_root.rglob("task.json")):
            self.task_json_files += 1
            try:
                value = json.loads(path.read_text(encoding="utf-8"))
            except (OSError, json.JSONDecodeError) as exc:
                self.error(f"invalid task JSON {self.relative(path)}: {exc}")
                continue
            if not isinstance(value, dict):
                self.error(
                    f"invalid task JSON {self.relative(path)}: top level must be an object"
                )

    def check_jsonl_context(self) -> None:
        if not self.tasks_root.is_dir():
            return

        for path in sorted(self.tasks_root.rglob("*.jsonl")):
            if path.name not in {"implement.jsonl", "check.jsonl"}:
                continue
            self.jsonl_files += 1
            try:
                lines = path.read_text(encoding="utf-8").splitlines()
            except OSError as exc:
                self.error(f"cannot read {self.relative(path)}: {exc}")
                continue

            for line_number, line in enumerate(lines, start=1):
                if not line.strip():
                    continue
                try:
                    value = json.loads(line)
                except json.JSONDecodeError as exc:
                    self.error(
                        f"invalid JSONL {self.relative(path)}:{line_number}: {exc}"
                    )
                    continue

                if not isinstance(value, dict):
                    self.error(
                        f"invalid JSONL {self.relative(path)}:{line_number}: "
                        "top level must be an object"
                    )
                    continue

                file_value = value.get("file")
                if not file_value:
                    # Trellis creates a self-describing _example seed row.  It
                    # is intentionally allowed in archived and planning tasks.
                    self.jsonl_seed_rows += 1
                    continue
                self.jsonl_entries += 1

                if not isinstance(file_value, str):
                    self.error(
                        f"invalid JSONL path {self.relative(path)}:{line_number}: "
                        "file must be a string"
                    )
                    continue

                target = self.resolve_repo_path(file_value)
                if target is None:
                    self.error(
                        f"invalid JSONL path {self.relative(path)}:{line_number}: "
                        f"path escapes repository: {file_value}"
                    )
                    continue

                entry_type = value.get("type", "file")
                if entry_type == "directory":
                    valid = target.is_dir()
                else:
                    valid = target.is_file()
                if not valid:
                    expected = "directory" if entry_type == "directory" else "file"
                    self.error(
                        f"missing JSONL {expected} {self.relative(path)}:{line_number}: "
                        f"{file_value}"
                    )

    def check_version_and_notice(self) -> None:
        version_path = self.root / ".trellis" / ".version"
        notice_path = self.root / "NOTICE"
        try:
            version = version_path.read_text(encoding="utf-8").strip()
        except OSError as exc:
            self.error(f"cannot read {self.relative(version_path)}: {exc}")
            return
        if not version:
            self.error(f"empty Trellis version: {self.relative(version_path)}")
            return

        try:
            notice_lines = notice_path.read_text(encoding="utf-8").splitlines()
        except OSError as exc:
            self.error(f"cannot read {self.relative(notice_path)}: {exc}")
            return

        found: dict[str, set[str]] = {}
        for line in notice_lines:
            match = NOTICE_PACKAGE_RE.match(line)
            if match:
                found.setdefault(match.group("package"), set()).add(
                    match.group("version")
                )

        for package in ("@mindfoldhq/trellis", "@mindfoldhq/trellis-core"):
            versions = found.get(package, set())
            if not versions:
                self.error(f"NOTICE is missing {package} version")
            elif versions != {version}:
                listed = ", ".join(sorted(versions))
                self.error(
                    f"Trellis version mismatch for {package}: "
                    f".trellis/.version={version}, NOTICE={listed}"
                )

    def check_ignore_rules(self) -> None:
        path = self.root / ".trellis" / ".gitignore"
        try:
            lines = path.read_text(encoding="utf-8").splitlines()
        except OSError as exc:
            self.error(f"cannot read {self.relative(path)}: {exc}")
            return

        rules = {line.strip() for line in lines if line.strip() and not line.lstrip().startswith("#")}
        for required in REQUIRED_IGNORE_RULES:
            if required not in rules:
                self.error(
                    f"missing local Trellis ignore rule in {self.relative(path)}: {required}"
                )

    def resolve_link(self, source: Path, destination: str) -> Path | None:
        parsed = urlsplit(destination)
        path_text = unquote(parsed.path)
        if not path_text:
            return source
        if path_text.startswith("/"):
            candidate = self.root / path_text.lstrip("/")
        else:
            candidate = source.parent / path_text
        return self.confined(candidate)

    def resolve_repo_path(self, path_text: str) -> Path | None:
        candidate = self.root / path_text
        return self.confined(candidate)

    def confined(self, candidate: Path) -> Path | None:
        root = self.root.resolve()
        resolved = candidate.resolve(strict=False)
        try:
            resolved.relative_to(root)
        except ValueError:
            return None
        return resolved

    def is_external_or_anchor(self, destination: str) -> bool:
        parsed = urlsplit(destination)
        return not parsed.path or bool(parsed.scheme or parsed.netloc) or destination.startswith("#")

    def relative(self, path: Path) -> str:
        try:
            return str(path.resolve(strict=False).relative_to(self.root.resolve()))
        except ValueError:
            return str(path)

    def run(self) -> int:
        self.check_spec_links()
        self.check_task_json()
        self.check_jsonl_context()
        self.check_version_and_notice()
        self.check_ignore_rules()

        print(
            "Trellis context: "
            f"{self.spec_links} spec links, "
            f"{self.task_json_files} task JSON files, "
            f"{self.jsonl_files} JSONL files, "
            f"{self.jsonl_entries} path entries, "
            f"{self.jsonl_seed_rows} seed rows"
        )
        if self.errors:
            for error in self.errors:
                print(f"error: {error}", file=sys.stderr)
            return 1
        print("Trellis context OK")
        return 0


if __name__ == "__main__":
    sys.exit(Checker(ROOT).run())
