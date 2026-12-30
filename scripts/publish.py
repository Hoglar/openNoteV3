#!/usr/bin/env python3
"""Publiser siste versjon på GitHub main til opennote.no."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time

from backup_reminder import warn_if_due

ROOT = Path(__file__).resolve().parents[1]
REPO = "Hoglar/openNoteV3"
SITE = "https://opennote.no"
SSH_OPTIONS = ["-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=yes"]
FILES = ["COMMIT", "source.tar.gz", "images.tar.gz"]


def output(*args):
    return subprocess.check_output(args, text=True).strip()


def gh(*args):
    binary = shutil.which("gh") or ROOT / ".local/tools/github-cli/gh"
    return output(binary, *args)


def main_commit():
    commit = gh("api", f"repos/{REPO}/commits/main", "--jq", ".sha")
    if not re.fullmatch("[0-9a-f]{40}", commit):
        raise ValueError("GitHub returnerte en ugyldig commit-ID.")
    return commit


def latest_run(workflow, commit):
    rows = json.loads(gh("run", "list", "-R", REPO, "-w", workflow, "-b", "main",
                         "--event", "push" if workflow == "ci.yml" else "workflow_dispatch",
                         "--commit", commit, "--limit", "1", "--json", "databaseId"))
    return rows[0]["databaseId"] if rows else 0


def wait_green(workflow, run, commit):
    print(f"{workflow}  https://github.com/{REPO}/actions/runs/{run}", flush=True)
    for _ in range(180):
        info = json.loads(gh("run", "view", str(run), "-R", REPO,
                             "--json", "headSha,status,conclusion"))
        if info["headSha"] != commit:
            raise ValueError(f"{workflow} kjører på en annen commit. Start på nytt.")
        if info["status"] == "completed":
            if info["conclusion"] != "success":
                raise ValueError(f"{workflow} endte med {info['conclusion']}.")
            return
        time.sleep(10)
    raise ValueError(f"Tidsgrensen for {workflow} ble nådd.")


def dispatch(workflow, commit):
    previous = latest_run(workflow, commit)
    result = gh("workflow", "run", workflow, "-R", REPO, "--ref", "main")
    match = re.search(r"/actions/runs/(\d+)", result)
    if match:
        return int(match[1])
    for _ in range(24):
        run = latest_run(workflow, commit)
        if run > previous:
            return run
        time.sleep(5)
    raise ValueError(f"Fant ingen ny {workflow} for {commit}.")


def check_path(name):
    parts = name.split("/")
    if (any(p in {"", ".", "..", ".git"} for p in parts)
            or parts[0] in {".env.production", ".local", ".release-commit"}):
        raise ValueError(f"Reservert filsti i kildekopien: {name!r}")


def verify_package(directory, commit):
    if (directory / "COMMIT").read_text().strip() != commit:
        raise ValueError("Pakken har feil commit-ID.")
    manifest = (directory / "SHA256SUMS").read_text().splitlines()
    if sorted(line[66:] for line in manifest) != sorted(FILES) or not all(
        re.fullmatch(r"[a-f0-9]{64}  .+", line) for line in manifest
    ):
        raise ValueError("Uventet innhold i SHA256SUMS.")
    subprocess.run(["sha256sum", "-c", "SHA256SUMS"], check=True, cwd=directory)

    entries = subprocess.check_output(["git", "ls-tree", "-rz", commit]).split(b"\0")
    expected = {}
    directories = set()
    for entry in filter(None, entries):
        meta, path = entry.split(b"\t", 1)
        mode, kind, oid = meta.decode().split()
        name = os.fsdecode(path)
        check_path(name)
        if kind != "blob" or mode not in {"100644", "100755"}:
            raise ValueError(f"Uventet filtype i Git: {name}")
        expected[name] = (mode, oid)
        directories.update(str(p) for p in Path(name).parents)
    with tarfile.open(directory / "source.tar.gz", "r:gz") as archive:
        for member in archive:
            check_path(member.name)
            if member.isdir() and member.name in directories:
                continue
            if not member.isfile() or member.name not in expected:
                raise ValueError(f"Uventet fil i kildekopien: {member.name}")
            mode, oid = expected.pop(member.name)
            data = archive.extractfile(member).read()
            digest = hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()
            if digest != oid or bool(member.mode & 0o111) != (mode == "100755") or member.mode & 0o7000:
                raise ValueError(f"Kildekopien avviker fra Git: {member.name}")
    if expected:
        raise ValueError("Kildekopien mangler filer fra Git.")


def verify_live(server, commit):
    command = f"""set -eu
cd ~/opennote
test "$(cat .release-commit)" = {commit}
test ! -e .local/publish-pending
for service in web backend; do
    id=$(sudo -n bash scripts/production.sh ps -q "$service")
    image=$(sudo -n docker inspect -f '{{{{.Config.Image}}}} {{{{.State.Running}}}}' "$id")
    test "$image" = "opennote-$service:{commit} true"
done"""
    subprocess.run(["ssh", *SSH_OPTIONS, server, command], check=True)
    health = output("curl", "--fail", "--silent", "--show-error", "--retry", "5",
                    "--retry-connrefused", "--max-time", "15", SITE + "/api/health/")
    if json.loads(health).get("status") != "ok":
        raise ValueError("Helsesjekken ga uventet svar.")
    browser_check = subprocess.check_output(["git", "show", f"{commit}:scripts/login-browser-check.mjs"])
    env = {**os.environ, "OPENNOTE_CHECK_URL": SITE}
    libraries = ROOT / ".local/playwright-libs/runtime/usr/lib/x86_64-linux-gnu"
    if libraries.is_dir():
        env["LD_LIBRARY_PATH"] = os.pathsep.join(filter(None, [str(libraries), env.get("LD_LIBRARY_PATH")]))
    subprocess.run(["node", "--input-type=module", "-"], input=browser_check, check=True, env=env)
    print(f"Verifisert på {SITE}: {commit}. Prøv også funksjonen du endret.")


def publish():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--vis", action="store_true", help="vis hva som vil bli publisert")
    args = parser.parse_args()
    os.chdir(ROOT)
    warn_if_due()
    server = os.environ.get("OPENNOTE_SSH_HOST", "administrator@185.117.250.140")
    if not re.fullmatch(r"[a-zA-Z0-9_][a-zA-Z0-9_@.\-]*", server):
        raise ValueError("Bruk et SSH-alias eller bruker@vertsnavn.")
    commit = main_commit()
    active = output("ssh", *SSH_OPTIONS, server, "cat ~/opennote/.release-commit")
    if not re.fullmatch("[0-9a-f]{40}", active):
        raise ValueError("Ukjent aktiv versjon på serveren.")
    subprocess.run(["git", "fetch", "--quiet", "--no-tags", "origin", commit], check=True)
    subprocess.run(["git", "merge-base", "--is-ancestor", active, commit], check=True)
    print(f"På serveren: {active}\nPå GitHub main: {commit}", flush=True)
    subprocess.run(["git", "--no-pager", "log", "--oneline", f"{active}..{commit}"], check=True)
    if args.vis:
        return
    if active == commit:
        print("Versjonen er allerede publisert. Kontrollerer nettstedet.", flush=True)
        verify_live(server, commit)
        return

    ci = latest_run("ci.yml", commit)
    if not ci:
        raise ValueError("CI for siste push er ikke synlig ennå. Se Actions og prøv igjen.")
    wait_green("ci.yml", ci, commit)
    production = dispatch("production-check.yml", commit)
    wait_green("production-check.yml", production, commit)
    with tempfile.TemporaryDirectory(prefix="opennote-release-") as tmp:
        directory = Path(tmp)
        gh("run", "download", str(production), "-R", REPO, "-n", f"opennote-release-{commit}", "-D", tmp)
        verify_package(directory, commit)
        removed = subprocess.check_output(["git", "diff", "--no-renames", "--diff-filter=D",
                                           "--name-only", "-z", active, commit])
        for name in filter(None, removed.split(b"\0")):
            check_path(os.fsdecode(name))
        (directory / "removed").write_bytes(removed)
        remote = output("ssh", *SSH_OPTIONS, server, "umask 077 && mkdir -p opennote-incoming && "
                        f"mktemp -d opennote-incoming/{commit}.XXXXXXXX")
        if not re.fullmatch(rf"opennote-incoming/{commit}\.[A-Za-z0-9]+", remote):
            raise ValueError("Uventet mappe for overføring.")
        subprocess.run(["scp", *SSH_OPTIONS, *(directory / f for f in [*FILES, "SHA256SUMS", "removed"]),
                        ROOT / "scripts/publish-server.sh", f"{server}:{remote}/"], check=True)
        if main_commit() != commit:
            raise ValueError("main ble oppdatert under kontrollene. Start publiseringen på nytt.")
        # Run a file so Compose cannot consume the remaining shell commands on stdin.
        subprocess.run(["ssh", *SSH_OPTIONS, server, f"bash {remote}/publish-server.sh {commit} {active} {remote}"],
                       stdin=subprocess.DEVNULL, check=True)
    verify_live(server, commit)


if __name__ == "__main__":
    try:
        publish()
    except (OSError, ValueError, subprocess.CalledProcessError, tarfile.TarError) as error:
        sys.exit(f"Publiseringen stoppet. {error}")
