"""Verify retained Portable runtimes and rebuild the corresponding-source companion."""
import argparse
from datetime import date
import hashlib
import io
import json
import re
from pathlib import Path, PurePosixPath
import tarfile
from zipfile import ZipFile

VERSION = "0.5.104"
PRIOR_VERSION = "0.5.101"
ROOT = Path(__file__).resolve().parent
REFERENCE = ROOT / "previous-public"
PRIOR_PUBLISHED_HASHES = {
    "SHA256SUMS.txt": "916ca0aae5eda3c8139464ca1e3d1aa66610ebb8dd2440c570517ca7af6625a8",
    "SOURCE-INDEX.json": "1b03897fa37bdc27db77388fba617910884b831ed3af8732fcf1e3244d2036d5",
    "SOURCE-README.md": "4a3df76c181bf5184c6dc847899d1643cd9c4bd97c2de0c7007b80a9e5b4702c",
    f"Zero-{PRIOR_VERSION}-windows-portable-bundled-x64.zip": "dc5b56ef71df09b669ebf67fe5b0a56537e7af56993b65aa981a4357d0c48ec4",
    f"Zero-{PRIOR_VERSION}-windows-portable-sources.tar": "be8aa99b166260ee9449fa9634cc68044ef899715d10e1fbd268ebb3fbdeae70",
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def stream_digest(stream):
    return hashlib.file_digest(stream, "sha256").hexdigest()


def runtime_files(archive):
    names = archive.namelist()
    require(len(names) == len(set(names)), "Duplicate ZIP paths")
    files = {name for name in names if name.startswith("Zero Portable/tools/") and not name.endswith("/")}
    extras = {"Zero Portable/Newtonsoft.Json.LICENSE.txt", "Zero Portable/Newtonsoft.Json.dll", "Zero Portable/THIRD-PARTY.md"}
    require(files and extras.issubset(names), "Missing bundled tools, license, or notice")
    return files | extras


def compare_runtime(prior_path, current_path):
    notice = "Zero Portable/THIRD-PARTY.md"
    prior_tag = f"windows-portable-bundled-v{PRIOR_VERSION}".encode()
    tag = f"windows-portable-bundled-v{VERSION}".encode()
    with ZipFile(prior_path) as prior, ZipFile(current_path) as current:
        files = runtime_files(prior)
        require(files == runtime_files(current), "Bundled runtime and license inventory changed")
        original = prior.read(notice)
        require(prior_tag in original and current.read(notice) == original.replace(prior_tag, tag),
                "Bundled notice changed beyond its corresponding-source link")
        for name in sorted(files - {notice}):
            with prior.open(name) as old, current.open(name) as new:
                require(stream_digest(old) == stream_digest(new), f"Bundled third-party file changed: {name}")
        return len(files) - 1


def archive_records(index):
    records = {}
    for row in index["archives"]:
        relative = row["file"].removeprefix("./")
        path = PurePosixPath(relative)
        require(path.parts[0] == "archives" and ".." not in path.parts and relative not in records,
                f"Invalid or duplicated source record: {relative}")
        records[relative] = row
    require(len(records) == 68, "Expected 68 pinned corresponding-source archives")
    return records


SOURCE_COMPANIONS = {
    "package-versions.txt", "GPL-2.0.txt", "java-source-links.md", "electron-DEPS.txt",
    "chromium-DEPS.txt", "EPL-2.0.txt", "sources-manifest.json", "SHA256SUMS.txt",
    "java-jar-inventory.json",
}


def check_sources(source, expected_metadata, records, *, destination=None, replacement=None):
    verified = set()
    seen = set()
    with tarfile.open(source, "r:") as archive:
        for member in archive:
            path = PurePosixPath(member.name)
            name = path.as_posix()
            require(not path.is_absolute() and ".." not in path.parts and name not in seen and
                    (member.isfile() or member.isdir()), f"Unsafe source archive member: {member.name}")
            seen.add(name)
            if name in expected_metadata:
                with archive.extractfile(member) as stream:
                    require(stream.read() == expected_metadata[name], f"Source metadata differs: {name}")
                if destination is not None:
                    content = replacement[name]
                    member.size = len(content)
                    destination.addfile(member, io.BytesIO(content))
            elif member.isfile() and name in SOURCE_COMPANIONS:
                if name == "SHA256SUMS.txt":
                    with archive.extractfile(member) as stream:
                        checksums = {line.split("  ", 1)[1]: line.split("  ", 1)[0]
                                     for line in stream.read().decode().splitlines()}
                    require(checksums == {key: value["sha256"] for key, value in records.items()},
                            "Internal checksum inventory differs from the source index")
                if destination is not None:
                    with archive.extractfile(member) as stream:
                        destination.addfile(member, stream)
            elif member.isfile():
                require(name in records and name not in verified, f"Unexpected source file: {name}")
                row = records[name]
                with archive.extractfile(member) as stream:
                    require(member.size == row["size"] and stream_digest(stream) == row["sha256"],
                            f"Source archive differs: {name}")
                verified.add(name)
                if destination is not None:
                    with archive.extractfile(member) as stream:
                        destination.addfile(member, stream)
            elif destination is not None:
                destination.addfile(member)
    require(verified == records.keys() and expected_metadata.keys() | SOURCE_COMPANIONS <= seen,
            "Source archive inventory is incomplete")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-sha", required=True, help="Reviewed candidate commit (40 lowercase hex characters)")
    parser.add_argument("--prior-dir", type=Path, default=REFERENCE)
    parser.add_argument("--complete-dir", type=Path, default=ROOT / "portable-complete")
    parser.add_argument("--output-dir", type=Path, default=ROOT / "sources-verified")
    parser.add_argument("--created", type=date.fromisoformat, default=date.today())
    parser.add_argument("--verify-only", action="store_true", help="Verify already staged files without writing")
    args = parser.parse_args()
    if not re.fullmatch(r"[a-f0-9]{40}", args.source_sha):
        parser.error("--source-sha must be a full lowercase Git commit SHA")

    old_zip = args.prior_dir / f"Zero-{PRIOR_VERSION}-windows-portable-bundled-x64.zip"
    old_tar = args.prior_dir / f"Zero-{PRIOR_VERSION}-windows-portable-sources.tar"
    for name, expected in PRIOR_PUBLISHED_HASHES.items():
        require(digest(args.prior_dir / name) == expected, f"Previous published asset differs: {name}")
    expected_sums = {line.split("  ", 1)[1]: line.split("  ", 1)[0]
                     for line in (args.prior_dir / "SHA256SUMS.txt").read_text().splitlines()}
    require(expected_sums == {name: value for name, value in PRIOR_PUBLISHED_HASHES.items()
                             if name != "SHA256SUMS.txt"}, "Previous checksum file inventory differs")
    current = args.complete_dir / f"Zero-{VERSION}-windows-portable-bundled-x64.zip"
    receipt = json.loads((args.complete_dir / "portable-bundle-candidate.json").read_text())
    require(receipt["kitVersion"] == VERSION and receipt["sourceRevision"] == receipt["kitSourceRevision"] == args.source_sha,
            "Current Portable receipt is for a different release source")
    asset = receipt["asset"]
    require(current.name == asset["filename"] and current.stat().st_size == asset["size"] and
            digest(current) == asset["sha256"], "Current Complete ZIP differs from its sealed receipt")
    count = compare_runtime(old_zip, current)
    print(f"Verified {count:,} unchanged third-party files and the updated source link.", flush=True)

    prior_index = (args.prior_dir / "SOURCE-INDEX.json").read_bytes()
    prior_readme = (args.prior_dir / "SOURCE-README.md").read_bytes()
    index = json.loads(prior_index)
    require(index["bundle"] == old_zip.name, "Prior source index points to a different bundle")
    records = archive_records(index)
    old_metadata = {"SOURCE-INDEX.json": prior_index, "README.md": prior_readme}
    new_tar = args.output_dir / f"Zero-{VERSION}-windows-portable-sources.tar"
    if args.verify_only:
        staged_index = (args.output_dir / "SOURCE-INDEX.json").read_bytes()
        staged = json.loads(staged_index)
        require(staged["bundle"] == current.name, "Staged source index points to a different bundle")
        date.fromisoformat(staged["created"])
        index.update(bundle=current.name, created=staged["created"])
        require(staged == index, "Staged source index changes the verified archive records")
        replacement = {"SOURCE-INDEX.json": staged_index, "README.md": (args.output_dir / "SOURCE-README.md").read_bytes()}
        require(replacement["README.md"] == prior_readme.replace(PRIOR_VERSION.encode(), VERSION.encode()),
                "Staged source README differs from the versioned prior README")
    else:
        index.update(bundle=current.name, created=args.created.isoformat())
        replacement = {"SOURCE-INDEX.json": (json.dumps(index, indent=2) + "\n").encode(),
                       "README.md": prior_readme.replace(PRIOR_VERSION.encode(), VERSION.encode())}
        args.output_dir.mkdir(parents=True, exist_ok=True)
        files = [new_tar, args.output_dir / "SOURCE-INDEX.json", args.output_dir / "SOURCE-README.md"]
        require(not any(path.exists() for path in files), "Output exists. Use --verify-only or a new output directory.")
        staging = new_tar.with_suffix(".tar.partial")
        with tarfile.open(staging, "x:", format=tarfile.PAX_FORMAT) as output:
            check_sources(old_tar, old_metadata, records, destination=output, replacement=replacement)
        check_sources(staging, replacement, records)
        (args.output_dir / "SOURCE-INDEX.json").write_bytes(replacement["SOURCE-INDEX.json"])
        (args.output_dir / "SOURCE-README.md").write_bytes(replacement["README.md"])
        staging.rename(new_tar)
        print(f"Staged and verified all {len(records)} indexed source archives in {new_tar}")
        return

    check_sources(new_tar, replacement, records)
    print(f"Verified all {len(records)} indexed source archives in {new_tar}")


if __name__ == "__main__":
    main()
