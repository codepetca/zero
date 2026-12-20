"""Reject archive entries that must never enter the offline migration helper."""
import io
from pathlib import Path
import runpy
import stat
import unittest
from zipfile import ZipFile, ZipInfo

build = runpy.run_path(str(Path(__file__).with_name("build-portable-upgrade.py")))
APP = build["APP"]
BASE = sorted(APP | {"tools/jdk/bin/java.exe", "tools/jdk/bin/javac.exe", "tools/vscodium/VSCodium.exe",
                     "tools/git/cmd/git.exe", "tools/node/node.exe", "tools/java.vsix"})


class Inventory(unittest.TestCase):
    def archive(self, extra=(), skip=None):
        stream = io.BytesIO()
        with ZipFile(stream, "w") as archive:
            for name in BASE:
                if name != skip:
                    archive.writestr("Zero Portable/" + name, b"fixture")
            for name in extra:
                archive.writestr(name, b"additional")
        # zipfile rewrites backslashes to slashes on Windows during creation.
        # Preserve the raw invalid name in both directory and local header.
        if "Zero Portable/tools\\file" in extra:
            stream = io.BytesIO(stream.getvalue().replace(b"Zero Portable/tools/file", b"Zero Portable/tools\\file"))
        stream.seek(0)
        return ZipFile(stream)

    def test_inventory_is_content_hash_and_size(self):
        with self.archive() as archive:
            actual = build["entries"](archive)
        self.assertEqual(len(BASE), len(actual))
        self.assertEqual(("f16d05ec6b29248d2c61adb1e9263f78e4f7bace1b955014a2d17872cfe4064d", 7), actual["Zero.exe"])

    def test_unsafe_and_unexpected_entries_are_rejected(self):
        for path in ("elsewhere/Zero.exe", "Zero Portable/../outside", "Zero Portable/tools/jdk/../bin/java.exe",
                     "Zero Portable/tools/CON:stream", "Zero Portable/zero.EXE", "Zero Portable/unexpected.exe",
                     "Zero Portable/tools/space. /file", "Zero Portable/tools\\file"):
            with self.subTest(path=path), self.archive([path]) as archive:
                with self.assertRaises(ValueError):
                    build["entries"](archive)

    def test_missing_compiler_and_symlink_are_rejected(self):
        with self.archive(skip="tools/jdk/bin/javac.exe") as archive:
            with self.assertRaises(ValueError):
                build["entries"](archive)
        stream = io.BytesIO()
        with ZipFile(stream, "w") as archive:
            link = ZipInfo("Zero Portable/tools/node/link")
            link.create_system = 3
            link.external_attr = (stat.S_IFLNK | 0o777) << 16
            archive.writestr(link, b"../../outside")
        stream.seek(0)
        with ZipFile(stream) as archive, self.assertRaises(ValueError):
            build["entries"](archive)


if __name__ == "__main__":
    unittest.main()
