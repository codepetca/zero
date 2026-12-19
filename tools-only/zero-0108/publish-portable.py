import argparse
import hashlib
import json
import pathlib
import re
import subprocess
import sys
from zipfile import ZipFile

if not __debug__:
    raise SystemExit("Run without Python optimization so release checks stay enabled.")
root = pathlib.Path(__file__).resolve().parent
version = "0.5.108"
repo = "codepetca/zero"
parser = argparse.ArgumentParser(description="Validate and optionally publish the sealed 0.5.108 Portable releases.")
parser.add_argument("flavor", choices=["small", "complete"])
parser.add_argument("--source-sha", required=True, help="Reviewed candidate commit (40 lowercase hex characters)")
parser.add_argument("--publish", action="store_true", help="Create or resume the draft, verify, and publish it")
args = parser.parse_args()
source = args.source_sha
if not re.fullmatch(r"[a-f0-9]{40}", source):
    parser.error("--source-sha must be a full lowercase Git commit SHA")
flavor = args.flavor
directory = root / f"portable-{flavor}"
complete = flavor == "complete"
manifest = json.loads((directory / ("portable-bundle-candidate.json" if complete else "portable-candidate.json")).read_text())
kit = json.loads((root / "kit" / "release.json").read_text())
assert manifest["kitVersion"] == kit["kitVersion"] == version
assert manifest["sourceRevision"] == source and manifest["kitSha256"] == kit["assets"]["kit"]["sha256"]
assert manifest["publication"]["status"] == "published"
tag_prefix = "windows-portable-bundled-v" if complete else "windows-portable-pilot-v"
expected_tag = tag_prefix + version
expected_asset = f"Zero-{version}-windows-portable-{'bundled' if complete else 'pilot-staging'}-x64.zip"
assert manifest["publication"]["tag"] == expected_tag
assert manifest["asset"]["filename"] == expected_asset
assert manifest["asset"]["url"] == f"https://github.com/{repo}/releases/download/{expected_tag}/{expected_asset}"
kit_source_lines = (root / "kit" / "SOURCE.txt").read_text().splitlines()
assert len(kit_source_lines) == 4 and kit_source_lines[:3] == [
    f"Repository: {repo}", f"Commit: {source}", f"Version: {version}"
]
assert kit_source_lines[3] == "Run: 50520793187"
if args.publish:
    subprocess.run(["git", "merge-base", "--is-ancestor", source, "origin/main"], cwd=root.parents[1], check=True)
asset = manifest["asset"]
archive = directory / asset["filename"]

def digest(file):
    with file.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()

def call(*args):
    return subprocess.check_output(list(args), text=True).strip()

def command(*args):
    return subprocess.run(list(args), check=True)

assert digest(archive) == asset["sha256"] and archive.stat().st_size == asset["size"]
assert (directory / "SHA256SUMS.txt").read_text() == f'{asset["sha256"]}  {archive.name}\n'
assert digest(root / "kit" / "zero-bootstrap.zip") == manifest["kitSha256"]
with ZipFile(archive) as bundle:
    build = json.loads(bundle.read("Zero Portable/BUILD.json"))
    assert build["sourceRevision"] == source and build["sourceDirty"] is False
    assert build["kitSha256"] == manifest["kitSha256"]
    assert (root / "kit" / "zero-bootstrap.zip").read_bytes() in bundle.read("Zero Portable/Zero.exe")

notes = directory / "release-notes.md"
if complete:
    proof = json.loads((root / "portable-proof" / "report.json").read_text(encoding="utf-8-sig"))
    assert proof["cold"] == proof["warm"] == proof["status"] == "passed"
    assert proof["sourceRevision"] == manifest["kitSourceRevision"] == source
    assert proof["version"] == version and proof["bundleSha256"] == asset["sha256"] and proof["kitSha256"] == manifest["kitSha256"]
    command(sys.executable, str(root / "stage-sources.py"), "--source-sha", source, "--verify-only")
    source_dir = root / "sources-verified"
    source_index = json.loads((source_dir / "SOURCE-INDEX.json").read_text())
    assert source_index["bundle"] == archive.name and len(source_index["archives"]) == 68
    versions = source_index["components"]
    assert build["runtimes"]["vscodium"]["version"] == versions["vscodium"]
    assert build["runtimes"]["git"]["version"] == versions["mingit"]
    assert build["runtimes"]["jdk"]["version"] == "jdk-" + versions["temurin"]
    assert build["javaExtension"]["version"] == versions["vscode_java"].split("-", 1)[0]
    files = [archive, *(source_dir / f for f in ["SOURCE-INDEX.json","SOURCE-README.md",f"Zero-{version}-windows-portable-sources.tar"])]
    upload = directory / "upload"
    upload.mkdir(exist_ok=True)
    sums = upload / "SHA256SUMS.txt"
    sums.write_text("".join(f"{digest(f)}  {f.name}\n" for f in files))
    notes.write_text("Use the Complete ZIP for an approved Windows classroom setup. Corresponding source and notices accompany the bundle.\n")
    title = f"Zero {version} Windows Portable Complete ZIP"
else:
    files = [archive]
    sums = directory / "SHA256SUMS.txt"
    notes.write_text("Small setup ZIP for school IT staging. Extract the ZIP and follow the included setup instructions.\n")
    title = f"Zero {version} Windows Portable staging ZIP"

tag = manifest["publication"]["tag"]
expected = {p.name:(p.stat().st_size,digest(p)) for p in [*files,sums]}
assert set(expected) == {p.name for p in files} | {"SHA256SUMS.txt"}
for name, (size, sha256) in sorted(expected.items()):
    print(f"{size:>12} {sha256} {name}", flush=True)
if not args.publish:
    print(f"Verified local {flavor} Portable files for {tag}.", flush=True)
    raise SystemExit(0)
response = subprocess.run(["gh","release","view",tag,"--repo",repo,"--json","isDraft,isPrerelease,targetCommitish,assets,url"],capture_output=True,text=True)
if response.returncode:
    found = subprocess.run(["git","ls-remote","--exit-code","--tags",f"https://github.com/{repo}.git",f"refs/tags/{tag}"],capture_output=True,text=True)
    assert found.returncode == 2, "Existing or unverifiable tag"
    command("gh","release","create",tag,*map(str,files),str(sums),"--repo",repo,"--target",source,
            "--title",title,"--notes-file",str(notes),"--draft","--prerelease","--latest=false")
    response = subprocess.run(["gh","release","view",tag,"--repo",repo,"--json","isDraft,isPrerelease,targetCommitish,assets,url"],capture_output=True,text=True,check=True)
draft = json.loads(response.stdout)
assert draft["isPrerelease"] and draft["targetCommitish"] == source
assert draft["url"] == f"https://github.com/{repo}/releases/tag/{tag}" or draft["isDraft"]
assert set(row["name"] for row in draft["assets"]) == set(expected)
for row in draft["assets"]:
    size, sha256 = expected[row["name"]]
    assert row["size"] == size
    if row.get("digest"):
        assert row["digest"] == "sha256:" + sha256

if draft["isDraft"]:
    downloaded = directory / "draft-verification"
    downloaded.mkdir(exist_ok=True)
    command("gh","release","download",tag,"--repo",repo,"--pattern","*","--dir",str(downloaded),"--skip-existing")
    assert {x.name for x in downloaded.iterdir()} == set(expected)
    for name, (size, sha256) in expected.items():
        assert (downloaded / name).stat().st_size == size and digest(downloaded / name) == sha256, name
    ref = f"refs/tags/{tag}"
    current = subprocess.run(["git","ls-remote","--exit-code","--tags",f"https://github.com/{repo}.git",ref],capture_output=True,text=True)
    if not (current.returncode == 2 and not current.stdout or current.returncode == 0 and current.stdout.strip() == f"{source}\t{ref}"):
        raise SystemExit("Public release tag conflicts with the verified source or cannot be checked")
    command("gh","release","edit",tag,"--repo",repo,"--draft=false","--latest=false")

public = directory / "public-verification"
public.mkdir(exist_ok=True)
for name, (size, sha256) in expected.items():
    assert re.fullmatch(r"[A-Za-z0-9._-]+", name)
    url = f"https://github.com/{repo}/releases/download/{tag}/{name}"
    file = public / name
    # Use a temporary file so an interrupted retried download cannot corrupt a good receipt.
    if not file.exists() or file.stat().st_size != size or digest(file) != sha256:
        partial = public / f"{name}.partial"
        command("curl","--fail","--location","--silent","--show-error","--retry","2","--max-time","600","--proto","=https","--proto-redir","=https","--output",str(partial),url)
        assert partial.stat().st_size == size and digest(partial) == sha256, name
        partial.replace(file)
    assert file.stat().st_size == size and digest(file) == sha256, name
assert call("git","ls-remote","--tags",f"https://github.com/{repo}.git",f"refs/tags/{tag}").split()[0] == source
print(f"Verified every public asset for https://github.com/{repo}/releases/tag/{tag}",flush=True)
