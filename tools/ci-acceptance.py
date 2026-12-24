#!/usr/bin/env python3
"""Bind a successful full PR test run and its package to the exact merged tree.

No website secrets are read. Only trusted merged code performs the promotion
check. PR artifacts are data, never executed. Mismatch or missing proof fails
closed instead of silently running a second expensive matrix.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
ACCEPTED = ROOT / "accepted-dist"
SELECTION = ROOT / ".ci-selection.json"
WORKFLOW = ".github/workflows/foundation-ci.yml"
REQUIRED_JOBS = {
    "Design integrity and code quality",
    "WP 6.9 / PHP 8.3 / mysql-8.4",
    "WP 6.9 / PHP 8.4 / mariadb-10.11",
    "WP latest / PHP 8.5 / mysql-8.4",
    "WP latest / PHP 8.3 / mariadb-10.11",
    "Native playlist browser / chromium",
    "Native playlist browser / firefox",
    "Native playlist browser / webkit",
    "Build tested plugin ZIP",
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()


def api(path):
    return json.loads(subprocess.check_output(
        ["gh", "api", path], text=True, cwd=ROOT))


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def package(directory):
    matches = list(directory.glob("djroxyplayer-lite-*.zip"))
    require(len(matches) == 1 and matches[0].is_file()
            and re.fullmatch(r"djroxyplayer-lite-\d+\.\d+\.\d+\.zip", matches[0].name),
            "Expected exactly one versioned plugin ZIP.")
    return matches[0]


def manifest(selection, tree, zip_path):
    return {
        "schema": 1,
        "pr": selection["pr"],
        "head": selection["head"],
        "run_id": selection["run_id"],
        "attempt": selection["attempt"],
        "tree": tree,
        "zip": zip_path.name,
        "sha256": digest(zip_path),
    }


def full_success(jobs):
    successful = {job["name"] for job in jobs
                  if job.get("status") == "completed" and job.get("conclusion") == "success"}
    return REQUIRED_JOBS <= successful


def matching_pr(pr, repo, merge, head):
    return (
        pr.get("merged_at") is not None
        and pr.get("merge_commit_sha") == merge
        and pr.get("head", {}).get("sha") == head
        and (pr.get("head", {}).get("repo") or {}).get("full_name") == repo
        and pr.get("base", {}).get("ref") == "main"
        and (pr.get("base", {}).get("repo") or {}).get("full_name") == repo
    )


def matching_run(run, repo, head):
    return (
        run.get("event") == "pull_request"
        and run.get("status") == "completed"
        and run.get("conclusion") == "success"
        and run.get("head_sha") == head
        and run.get("path", "").split("@", 1)[0] == WORKFLOW
        and (run.get("head_repository") or {}).get("full_name") == repo
    )


def record():
    event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text())
    pr = event["pull_request"]
    require(os.environ["GITHUB_EVENT_NAME"] == "pull_request" and not pr["draft"],
            "A draft or non-PR run cannot issue acceptance evidence.")
    info = {
        "pr": int(pr["number"]),
        "head": pr["head"]["sha"],
        "run_id": int(os.environ["GITHUB_RUN_ID"]),
        "attempt": int(os.environ["GITHUB_RUN_ATTEMPT"]),
    }
    tree = git("rev-parse", "HEAD^{tree}")
    proof = manifest(info, tree, package(DIST))
    (DIST / "ci-acceptance.json").write_text(json.dumps(proof, sort_keys=True) + "\n")
    print("Full acceptance recorded for Git tree " + tree)


def select():
    repo = os.environ["GITHUB_REPOSITORY"]
    merge = git("rev-parse", "HEAD")
    require(os.environ["GITHUB_EVENT_NAME"] == "push"
            and os.environ["GITHUB_REF"] == "refs/heads/main"
            and merge == os.environ["GITHUB_SHA"],
            "Promotion requires the exact trusted main push.")
    parents = git("show", "-s", "--format=%P", merge).split()
    require(len(parents) == 2,
            "Use a tested PR merge commit, not direct push, squash or rebase.")
    head = parents[1]
    matches = []
    for attempt in range(3):
        associated = api(f"repos/{repo}/commits/{merge}/pulls?per_page=100")
        matches = [pr for pr in associated if matching_pr(pr, repo, merge, head)]
        if matches:
            break
        if attempt < 2:
            time.sleep(2)
    require(len(matches) == 1, "Could not identify the exact merged in-repository PR.")
    pr = matches[0]
    runs = api(f"repos/{repo}/actions/workflows/foundation-ci.yml/runs"
               f"?event=pull_request&head_sha={head}&status=success&per_page=100")
    for run in runs["workflow_runs"]:
        if not matching_run(run, repo, head):
            continue
        run_id = int(run["id"])
        attempt = int(run["run_attempt"])
        jobs = api(f"repos/{repo}/actions/runs/{run_id}/jobs?filter=latest&per_page=100")
        if not full_success(jobs["jobs"]):
            continue
        name = f"djroxyplayer-lite-acceptance-{attempt}"
        artifacts = api(f"repos/{repo}/actions/runs/{run_id}/artifacts?name={name}&per_page=100")
        if not any(a["name"] == name and not a["expired"] for a in artifacts["artifacts"]):
            continue
        info = {"pr": int(pr["number"]), "head": head, "run_id": run_id, "attempt": attempt}
        SELECTION.write_text(json.dumps(info, sort_keys=True) + "\n")
        with Path(os.environ["GITHUB_OUTPUT"]).open("a") as out:
            out.write(f"run_id={run_id}\nartifact_name={name}\n")
        print(f"Found full acceptance run {run_id}, attempt {attempt}, PR {pr['number']}.")
        return
    raise ValueError("No complete successful full acceptance with an available ZIP. "
                     "Do not deploy; complete acceptance of the exact source first.")


def verify_artifact(selection, tree, local, accepted_dir):
    accepted = package(accepted_dir)
    expected = manifest(selection, tree, local)
    actual = json.loads((accepted_dir / "ci-acceptance.json").read_text())
    require(actual == expected, "Acceptance manifest differs from merged tree, run or ZIP.")
    require(accepted.name == local.name and digest(accepted) == expected["sha256"]
            and accepted.read_bytes() == local.read_bytes(),
            "Accepted package differs from the deterministic merged build.")


def verify():
    selection = json.loads(SELECTION.read_text())
    tree = git("rev-parse", "HEAD^{tree}")
    local = package(DIST)
    verify_artifact(selection, tree, local, ACCEPTED)
    print(f"PASS: accepted run {selection['run_id']} matches exact merged tree {tree}.")
    print("PASS: verified plugin ZIP is byte-identical; no duplicate compatibility run.")


if __name__ == "__main__":
    try:
        require(len(sys.argv) == 2 and sys.argv[1] in {"record", "select", "verify"},
                "Usage: ci-acceptance.py record|select|verify")
        {"record": record, "select": select, "verify": verify}[sys.argv[1]]()
    except (ValueError, KeyError, OSError, subprocess.SubprocessError) as error:
        raise SystemExit("CI acceptance refused: " + str(error)) from None
