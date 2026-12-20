"""Build the offline Portable upgrade helper from three immutable Complete ZIPs.

Requires Python 3.11+. No downloads, credentials or signing operations are used.
Preparation verifies all input archives and writes deterministic embedded files.
Compilation additionally needs dotnet's Roslyn compiler and .NET Framework 4.8
reference assemblies (Mono's reference pack is supported for local checks).
"""
import argparse
import gzip
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parent.parent
# Public download records committed after each release was measured and tested.
PINS = (
    ("0.5.106", "d2e5f598b", 605927387, "5b09f0384ecda8eb766cffe96c2f46a4a47cb6db45f4e692b08e5afaed38545d"),
    ("0.5.107", "b32364ca3", 605939177, "3c64aff92da06b8ce94912f5292460c2340af95f0f721ae55a10d2b89333de08"),
    ("0.5.108", "f778ca08d", 605939223, "d8b80e032e1f94be72e92fee551de743aa6359eef83909a47afc7b4a6ac6266a"),
)
APP = {"BUILD.json", "LICENSE.txt", "Newtonsoft.Json.LICENSE.txt", "Newtonsoft.Json.dll",
       "READ-ME.md", "THIRD-PARTY.md", "Zero.exe", "Zero.exe.config"}
PREFIX = "Zero Portable/"


def digest(path):
    with Path(path).open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def entries(archive):
    result = {}
    seen = set()
    for entry in archive.infolist():
        if entry.orig_filename != entry.filename or not entry.filename.startswith(PREFIX):
            raise ValueError("Unexpected archive root")
        name = entry.filename[len(PREFIX):]
        parts = name.split("/")
        if (not name or entry.is_dir() or stat.S_IFMT(entry.external_attr >> 16) not in (0, stat.S_IFREG)
                or any(part in ("", ".", "..") or part.endswith((".", " ")) for part in parts)
                or re.search(r'[\\:"<>|?*\x00-\x1f]', name) or name.casefold() in seen
                or (len(parts) == 1 and name not in APP) or (len(parts) > 1 and parts[0] != "tools")):
            raise ValueError("Unsafe or unexpected archive entry " + name)
        seen.add(name.casefold())
        with archive.open(entry) as stream:
            value = hashlib.file_digest(stream, "sha256").hexdigest()
        result[name] = (value, entry.file_size)
    if {name for name in result if "/" not in name} != APP:
        raise ValueError("Incomplete application files")
    for required in ("tools/jdk/bin/java.exe", "tools/jdk/bin/javac.exe", "tools/vscodium/VSCodium.exe",
                     "tools/git/cmd/git.exe", "tools/node/node.exe", "tools/java.vsix"):
        if required not in result:
            raise ValueError("Missing tool " + required)
    return result


def checked_inventory(path, version, pin):
    _, revision, size, sha = pin
    # Verify the literal pins against the retained public release record as well.
    manifest = json.loads(subprocess.check_output(
        ["git", "show", revision + ":release/windows-portable-bundle.json"], cwd=ROOT))
    if (manifest["kitVersion"], manifest["asset"]["size"], manifest["asset"]["sha256"]) != (version, size, sha):
        raise ValueError("Public release record differs from pinned inputs")
    if path.stat().st_size != size or digest(path) != sha:
        raise ValueError("Complete ZIP differs from public " + version)
    with zipfile.ZipFile(path) as archive:
        inventory = entries(archive)
        build = json.loads(archive.read(PREFIX + "BUILD.json"))
    if (build["kitVersion"] != version or build["sourceRevision"] != manifest["sourceRevision"]
            or build["kitSourceRevision"] != manifest["kitSourceRevision"]
            or build["kitSha256"] != manifest["kitSha256"] or build["sourceDirty"] is not False
            or build["toolDistribution"] != "bundled" or build["launcherSha256"] != inventory["Zero.exe"][0]):
        raise ValueError("Complete ZIP build identity differs from the public release")
    return inventory


def prepare(archives, output):
    if output.exists():
        raise ValueError("Output directory must be new")
    inventories = [checked_inventory(path, pin[0], pin) for path, pin in zip(archives, PINS, strict=True)]
    tools = [{name: value for name, value in row.items() if name.startswith("tools/")} for row in inventories]
    if tools[0] != tools[1] or tools[1] != tools[2]:
        raise ValueError("These versions do not have identical tools")
    output.mkdir(parents=True)
    with zipfile.ZipFile(archives[2]) as source, zipfile.ZipFile(output / "app.zip", "x", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for name in sorted(APP):
            entry = zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = (stat.S_IFREG | 0o644) << 16
            entry.compress_type = zipfile.ZIP_DEFLATED
            archive.writestr(entry, source.read(PREFIX + name), compresslevel=9)
    lines = []
    for pin, inventory in zip(PINS, inventories, strict=True):
        names = sorted(inventory if pin[0] == "0.5.108" else APP)
        lines.extend(f"{pin[0]}\t{inventory[name][0]}\t{inventory[name][1]}\t{name}\n" for name in names)
    data = "".join(lines).encode("utf-8")
    (output / "inventory.txt").write_bytes(data)
    compressed = bytearray(gzip.compress(data, compresslevel=9, mtime=0))
    # Python 3.11/3.12 delegate the OS byte to zlib for mtime=0. Make it
    # platform-neutral, matching Python 3.13+ and the embedded text bytes.
    compressed[9] = 255
    (output / "inventory.gz").write_bytes(compressed)
    receipt = {"schema": 1, "targetVersion": "0.5.108", "inputArchives": [
        {"version": pin[0], "recordCommit": pin[1], "size": pin[2], "sha256": pin[3]} for pin in PINS],
        "toolFiles": len(tools[0]), "inventoryRows": len(lines), "prepared": {
            name: {"size": (output / name).stat().st_size, "sha256": digest(output / name)}
            for name in ("app.zip", "inventory.txt", "inventory.gz")}}
    (output / "preparation.json").write_text(json.dumps(receipt, indent=2) + "\n")
    return receipt


def compiler():
    dotnet = shutil.which("dotnet")
    if not dotnet:
        raise ValueError("dotnet SDK is required for compilation")
    sdks = subprocess.check_output([dotnet, "--list-sdks"], text=True).splitlines()
    # dotnet emits installed SDKs in version order. Pin the selected exact path
    # in the local build receipt so the compilation can be reproduced.
    matches = [re.fullmatch(r"([^ ]+) \[(.+)\]", row) for row in sdks]
    candidates = [Path(m[2]) / m[1] / "Roslyn/bincore/csc.dll" for m in matches if m]
    csc = next((p for p in reversed(candidates) if p.is_file()), None)
    if not csc:
        raise ValueError("Roslyn csc.dll was not found in the installed SDKs")
    return dotnet, csc


def reference_pack():
    candidates = [Path("/Library/Frameworks/Mono.framework/Versions/Current/lib/mono/4.8-api")]
    for key in ("ProgramFiles(x86)", "ProgramFiles"):
        if os.environ.get(key):
            candidates.append(Path(os.environ[key]) / "Reference Assemblies/Microsoft/Framework/.NETFramework/v4.8")
    pack = next((p for p in candidates if (p / "mscorlib.dll").is_file()), None)
    if not pack:
        raise ValueError("Install .NET Framework 4.8 reference assemblies or Mono 4.8-api")
    return pack


def compile_helpers(output):
    dotnet, csc = compiler()
    refs = reference_pack()
    sources = [ROOT / "native-installer/windows" / f for f in ("PortableUpgrade.cs", "WindowsRuntimeFiles.cs")]
    for source in sources:
        if not source.is_file():
            raise ValueError("Missing helper source " + str(source))
    libraries = ("mscorlib", "System", "System.Core", "System.IO.Compression", "System.IO.Compression.FileSystem",
                 "System.Security", "System.Windows.Forms", "System.Drawing", "System.Web.Extensions", "System.Xml",
                 "System.Runtime.Serialization", "Microsoft.CSharp")
    commands = []
    for name, target, define in (("Zero-Portable-Upgrade.exe", "winexe", None), ("UpgradeFixture.exe", "exe", "TEST_UPGRADE")):
        command = [dotnet, str(csc), "/nologo", "/noconfig", "/nostdlib+", "/deterministic+", "/optimize+",
                   "/langversion:7.3", "/target:" + target, "/out:" + str(output / name),
                   "/pathmap:" + str(ROOT) + "=/src," + str(output) + "=/prepared",
                   "/win32manifest:" + str(ROOT / "native-installer/windows/app.manifest"),
                   "/resource:" + str(output / "app.zip") + ",PortableApp",
                   "/resource:" + str(output / "inventory.gz") + ",PortableInventory"]
        if define:
            command.append("/define:" + define)
        command += ["/reference:" + str(refs / (lib + ".dll")) for lib in libraries]
        command += list(map(str, sources))
        commands.append(command)
    (output / "compile-commands.json").write_text(json.dumps(commands, indent=2) + "\n")
    for command in commands:
        subprocess.run(command, cwd=ROOT, check=True)
    receipt = {"sourceRevision": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
               "compiler": str(csc), "referenceAssemblies": str(refs), "files": {
        name: {"size": (output / name).stat().st_size, "sha256": digest(output / name)}
        for name in ("Zero-Portable-Upgrade.exe", "UpgradeFixture.exe")}}
    (output / "build.json").write_text(json.dumps(receipt, indent=2) + "\n")
    print(json.dumps(receipt))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("complete106", type=Path)
    parser.add_argument("complete107", type=Path)
    parser.add_argument("complete108", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--prepare-only", action="store_true")
    args = parser.parse_args()
    if sys.version_info < (3, 11):
        parser.error("Python 3.11 or later is required")
    archives = [p.resolve() for p in (args.complete106, args.complete107, args.complete108)]
    output = args.output.resolve()
    print(json.dumps(prepare(archives, output)))
    if not args.prepare_only:
        compile_helpers(output)


if __name__ == "__main__":
    main()
