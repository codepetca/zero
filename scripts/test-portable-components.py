"""Exercise the release split with a small, inert Portable ZIP."""
import hashlib
import json
from pathlib import Path
import runpy
import tempfile
import unittest
from zipfile import ZipFile

split = runpy.run_path(str(Path(__file__).with_name("portable-components.py")))["split"]
sha = lambda data: hashlib.sha256(data).hexdigest()


class Components(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.receipt = dict(kitVersion="0.5.107", sourceRevision="a"*40,
                            kitSourceRevision="a"*40, kitSha256="b"*64)
        self.files = {f: f.encode() for f in (
            "Zero.exe", "Zero.exe.config", "Newtonsoft.Json.dll", "Newtonsoft.Json.LICENSE.txt",
            "LICENSE.txt", "READ-ME.md", "THIRD-PARTY.md", "tools/jdk/bin/java.exe",
            "tools/vscodium/Code.exe", "tools/java.vsix", "tools/git/cmd/git.exe",
            "tools/node/node.exe", "tools/node/.zero-asset.sha256")}
        build = dict(self.receipt, sourceDirty=False, toolDistribution="bundled",
                     launcherSha256=sha(self.files["Zero.exe"]))
        self.files["BUILD.json"] = json.dumps(build).encode()

    def bundle(self):
        path = self.root / "complete.zip"
        with ZipFile(path, "w") as archive:
            for name, data in self.files.items():
                archive.writestr("Zero Portable/" + name, data)
        self.receipt["asset"] = dict(size=path.stat().st_size, sha256=sha(path.read_bytes()))
        return path

    def test_partition(self):
        payload = split(self.bundle(), self.receipt, self.root / "out")
        self.assertEqual(payload["channel"], "zero-portable-x64-v1")
        self.assertEqual(len(payload["components"]), 6)
        for part in payload["components"]:
            path = self.root / "out" / f"Zero-0.5.107-{part['name']}.zip"
            self.assertEqual(sha(path.read_bytes()), part["sha256"])
            self.assertEqual(path.stat().st_size, part["size"])
            with ZipFile(path) as archive:
                lines = []
                for name in sorted(archive.namelist()):
                    data = archive.read(name)
                    self.assertEqual(self.files.pop(name), data)
                    lines.append(sha(data) + "  " + name + "\n")
                self.assertEqual(sha("".join(lines).encode()), part["tree"])
        self.assertEqual(self.files, {})

    def test_reject_changed_or_unexpected_inputs(self):
        for i, name in enumerate(("tools/git/../foo", "tools/other/x", "tools/node/NODE.EXE", "extra.exe")):
            self.files[name] = b"x"
            with self.assertRaises(ValueError):
                split(self.bundle(), self.receipt, self.root / str(i))
            del self.files[name]
        path = self.bundle()
        path.write_bytes(path.read_bytes() + b"changed")
        with self.assertRaisesRegex(ValueError, "checksum"):
            split(path, self.receipt, self.root / "drift")
        self.files["Zero.exe"] = b"another launcher"
        with self.assertRaisesRegex(ValueError, "sealed"):
            split(self.bundle(), self.receipt, self.root / "launcher")


if __name__ == "__main__":
    unittest.main()
