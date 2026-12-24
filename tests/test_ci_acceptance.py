"""Offline acceptance proof tests; failed or draft runs cannot be promoted."""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location(
    "ci_acceptance", Path(__file__).resolve().parents[1] / "tools" / "ci-acceptance.py")
ci = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ci)


class AcceptanceTests(unittest.TestCase):
    def jobs(self):
        return [{"name": name, "status": "completed", "conclusion": "success"}
                for name in sorted(ci.REQUIRED_JOBS)]

    def test_complete_matrix_required(self):
        jobs = self.jobs()
        self.assertTrue(ci.full_success(jobs))
        self.assertFalse(ci.full_success(jobs[:3]))
        for result in ("skipped", "failure", "cancelled"):
            partial = self.jobs()
            partial[-1]["conclusion"] = result
            self.assertFalse(ci.full_success(partial))
        incomplete = self.jobs()
        incomplete[0]["status"] = "in_progress"
        self.assertFalse(ci.full_success(incomplete))

    def test_exact_merge_association(self):
        repo = "eristavi/DJRoxyPlayer"
        pr = {"merged_at": "2026-12-12", "merge_commit_sha": "merge",
              "head": {"sha": "head", "repo": {"full_name": repo}},
              "base": {"ref": "main", "repo": {"full_name": repo}}}
        self.assertTrue(ci.matching_pr(pr, repo, "merge", "head"))
        self.assertFalse(ci.matching_pr(pr, repo, "different", "head"))
        self.assertFalse(ci.matching_pr(pr, repo, "merge", "stale"))
        pr["head"]["repo"]["full_name"] = "other/fork"
        self.assertFalse(ci.matching_pr(pr, repo, "merge", "head"))

    def test_run_must_be_successful_pr(self):
        repo = "eristavi/DJRoxyPlayer"
        run = {"event": "pull_request", "status": "completed", "conclusion": "success",
               "head_sha": "head", "path": ci.WORKFLOW,
               "head_repository": {"full_name": repo}}
        self.assertTrue(ci.matching_run(run, repo, "head"))
        self.assertFalse(ci.matching_run(run, repo, "other"))
        run["event"] = "push"
        self.assertFalse(ci.matching_run(run, repo, "head"))

    def test_exact_tree_and_artifact(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            local = root / "djroxyplayer-lite-0.0.2.zip"
            local.write_bytes(b"fixture package")
            accepted = root / "accepted"
            accepted.mkdir()
            zip_path = accepted / local.name
            zip_path.write_bytes(local.read_bytes())
            info = {"pr": 3, "head": "head", "run_id": 123, "attempt": 1}
            proof = ci.manifest(info, "tree", local)
            (accepted / "ci-acceptance.json").write_text(json.dumps(proof))
            ci.verify_artifact(info, "tree", local, accepted)
            with self.assertRaises(ValueError):
                ci.verify_artifact(info, "changed-tree", local, accepted)
            with self.assertRaises(ValueError):
                ci.verify_artifact({**info, "attempt": 2}, "tree", local, accepted)
            zip_path.write_bytes(b"changed package")
            with self.assertRaises(ValueError):
                ci.verify_artifact(info, "tree", local, accepted)


if __name__ == "__main__":
    unittest.main()
