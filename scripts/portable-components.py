"""Split an already measured Complete ZIP without executing anything inside it."""
import hashlib
import json
import pathlib
import re
import stat
import sys
import zipfile

NAMES = ("app", "jdk", "git", "node", "vscodium", "java")
APP = {"BUILD.json", "LICENSE.txt", "Newtonsoft.Json.LICENSE.txt", "Newtonsoft.Json.dll",
       "READ-ME.md", "THIRD-PARTY.md", "Zero.exe", "Zero.exe.config"}


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def component(name):
    if name in APP:
        return "app"
    if name == "tools/java.vsix":
        return "java"
    parts = name.split("/")
    if len(parts) < 3 or parts[0] != "tools" or parts[1] not in NAMES[1:5]:
        raise ValueError(f"Unexpected Portable file: {name}")
    return parts[1]


def split(bundle, receipt, output):
    version = receipt["kitVersion"]
    if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version):
        raise ValueError("Invalid version")
    if bundle.stat().st_size != receipt["asset"]["size"] or digest(bundle) != receipt["asset"]["sha256"]:
        raise ValueError("Complete ZIP checksum drift")
    output.mkdir()
    groups = {key: [] for key in NAMES}
    components = []
    with zipfile.ZipFile(bundle) as source:
        seen = set()
        for entry in source.infolist():
            rel = entry.filename.removeprefix("Zero Portable/")
            if (rel == entry.filename or rel.casefold() in seen or
                    stat.S_IFMT(entry.external_attr >> 16) not in (0, stat.S_IFREG) or
                    any(part in ("", ".", "..") or part.endswith((".", " ")) or
                        re.search(r'[\\:"<>|?*\x00-\x1f]', part) for part in rel.split("/"))):
                raise ValueError(f"Unsafe or duplicate Portable entry: {rel}")
            seen.add(rel.casefold())
            groups[component(rel)].append(rel)
        if set(groups["app"]) != APP or not all(groups.values()):
            raise ValueError("Incomplete Portable archive")
        build = json.loads(source.read("Zero Portable/BUILD.json"))
        for field in ("kitVersion", "sourceRevision", "kitSourceRevision", "kitSha256"):
            if build[field] != receipt[field]:
                raise ValueError(f"Different build: {field}")
        if (build["sourceDirty"] is not False or build["toolDistribution"] != "bundled" or
                hashlib.sha256(source.read("Zero Portable/Zero.exe")).hexdigest() != build["launcherSha256"]):
            raise ValueError("Expected the sealed Complete launcher")
        for name, files in groups.items():
            tree = hashlib.sha256()
            path = output / f"Zero-{version}-{name}.zip"
            with zipfile.ZipFile(path, "x", zipfile.ZIP_DEFLATED, compresslevel=3) as archive:
                for rel in sorted(files, key=lambda p: p.encode("utf-16-be")):
                    data = source.read("Zero Portable/" + rel)
                    tree.update(f"{hashlib.sha256(data).hexdigest()}  {rel}\n".encode())
                    archive.writestr(rel, data)
            components.append(dict(name=name, size=path.stat().st_size, sha256=digest(path), tree=tree.hexdigest()))
    return dict(channel="zero-portable-x64-v1", version=version, components=components)


if __name__ == "__main__":
    archive, manifest, destination = map(pathlib.Path, sys.argv[1:])
    print(json.dumps(split(archive, json.loads(manifest.read_text()), destination)))
