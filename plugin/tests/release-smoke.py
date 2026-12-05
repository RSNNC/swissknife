#!/usr/bin/env python3
"""Release version advancement and immutable publication regressions."""
import importlib.util
import json
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("swissknife_release", ROOT / "tools/release.py")
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)


def fixture(root, version="0.41.0"):
    for relative, value in ((release.PLUGIN, {"name": "swissknife", "version": version}),
                            (release.MARKETPLACE, {"plugins": [{"name": "foreign", "version": "1.0.0"},
                              {"name": "swissknife", "version": version}]})):
        path = root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(value))


class Release(unittest.TestCase):
    def test_prepare_advances_both_manifests_and_preserves_other_plugins(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            fixture(root)
            notes = root / "notes.md"
            notes.write_text("Concrete release notes\n")
            self.assertEqual(release.prepare("0.42.0", notes, root), "0.42.0")
            self.assertEqual(release.validate(root), "0.42.0")
            market = json.loads((root / release.MARKETPLACE).read_text())
            self.assertEqual(market["plugins"][0], {"name": "foreign", "version": "1.0.0"})
            for version in ("0.42.0", "0.40.0", "0.43.0-rc1", "01.0.0"):
                with self.assertRaises(ValueError):
                    release.prepare(version, notes, root)

    def test_mismatched_versions_and_missing_notes_are_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            fixture(root)
            with self.assertRaisesRegex(ValueError, "Missing release notes"):
                release.validate(root)
            plugin = root / release.PLUGIN
            plugin.write_text(json.dumps({"name": "swissknife", "version": "0.42.0"}))
            with self.assertRaisesRegex(ValueError, "versions differ"):
                release.validate(root)

    def test_real_git_runtime_change_without_version_bump_fails(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            fixture(root)
            notes = root / "notes.md"
            notes.write_text("New version\n")
            release.prepare("0.42.0", notes, root)
            def git(*args):
                return release.run("git", *args, cwd=root).stdout.strip()
            git("init", "-q")
            git("config", "user.name", "Release Test")
            git("config", "user.email", "test@example.invalid")
            git("add", ".")
            git("commit", "-qm", "baseline")
            before = git("rev-parse", "HEAD")
            (root / "plugin/runtime.py").write_text("changed = True\n")
            git("add", ".")
            git("commit", "-qm", "forgot version")
            with self.assertRaisesRegex(ValueError, "require a version bump"):
                release.validate(root, before)
            release.prepare("0.43.0", notes, root)
            git("add", ".")
            git("commit", "-qm", "advance version")
            self.assertEqual(release.validate(root, before), "0.43.0")

    def test_existing_tag_with_different_content_is_never_moved(self):
        commands = []
        def run(*args, **kwargs):
            commands.append(args)
            stdout = ""
            if args[:2] == ("git", "rev-parse"):
                stdout = ("b" if "--verify" in args else "a") * 40
            if args[:2] == ("git", "diff"):
                stdout = "plugin/changed.py\n"
            return subprocess.CompletedProcess(args, 0, stdout, "")
        with patch.object(release, "validate", return_value="0.42.0"), patch.object(release, "run", side_effect=run):
            with self.assertRaisesRegex(ValueError, "different release content"):
                release.publish()
        self.assertFalse(any(args[:2] in (("git", "push"), ("git", "tag")) for args in commands))

    def test_existing_release_is_idempotent_but_lookup_failure_is_not_success(self):
        for failure in (False, True):
            commands = []
            def run(*args, **kwargs):
                commands.append(args)
                if args[:3] == ("gh", "release", "view"):
                    return subprocess.CompletedProcess(args, 1 if failure else 0,
                        "" if failure else json.dumps({"url": "https://example.invalid/release", "isDraft": False, "isPrerelease": False}),
                        "authentication failed" if failure else "")
                return subprocess.CompletedProcess(args, 0, "a" * 40 if args[:2] == ("git", "rev-parse") else "", "")
            with patch.object(release, "validate", return_value="0.42.0"), patch.object(release, "run", side_effect=run):
                if failure:
                    with self.assertRaises(RuntimeError):
                        release.publish()
                else:
                    self.assertEqual(release.publish(), "https://example.invalid/release")
            self.assertFalse(any(args[:3] == ("gh", "release", "create") for args in commands))


    def test_distribution_moves_to_the_released_commit_not_a_later_docs_commit(self):
        calls = []
        def run(*args, **kwargs):
            calls.append(args)
            stdout = ""
            if args[:2] == ("git", "rev-parse"):
                stdout = ("b" if "--verify" in args else "a") * 40
            if args[:3] == ("gh", "release", "view"):
                stdout = json.dumps({"url": "https://example.invalid/release", "isDraft": False, "isPrerelease": False})
            return subprocess.CompletedProcess(args, 0, stdout, "")
        with patch.object(release, "validate", return_value="0.42.0"), patch.object(release, "run", side_effect=run):
            release.publish()
        self.assertIn(("git", "push", "origin", "b" * 40 + ":refs/heads/stable"), calls)
        self.assertNotIn(("git", "push", "origin", "a" * 40 + ":refs/heads/stable"), calls)

    def test_distribution_does_not_advance_when_release_creation_fails(self):
        calls = []
        def run(*args, **kwargs):
            calls.append(args)
            if args[:3] == ("gh", "release", "view"):
                return subprocess.CompletedProcess(args, 1, "", "release not found")
            if args[:3] == ("gh", "release", "create"):
                raise subprocess.CalledProcessError(1, args, stderr="publication failed")
            return subprocess.CompletedProcess(args, 0, "a" * 40 if args[:2] == ("git", "rev-parse") else "", "")
        with patch.object(release, "validate", return_value="0.42.0"), patch.object(release, "run", side_effect=run):
            with self.assertRaises(subprocess.CalledProcessError):
                release.publish()
        self.assertFalse(any("refs/heads/stable" in " ".join(args) for args in calls))


if __name__ == "__main__":
    unittest.main(verbosity=2)
