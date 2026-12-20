import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { windowsPortableUpgrade } from "../lib/windows-portable-upgrade.mjs";

const config = JSON.parse(await readFile(new URL("../../release/windows-updater.json", import.meta.url)));
const envelope = JSON.parse(await readFile(new URL("../../release/windows-portable-upgrade.json", import.meta.url)));

test("the signed Complete upgrader points at the separate Windows download", () => {
  const result = windowsPortableUpgrade(envelope, config);
  assert.equal(result.url, "https://github.com/codepetca/zero/releases/download/windows-portable-upgrade-v1/Zero-Portable-Upgrade.exe");
  assert.ok(result.size > 0 && result.size < 10_000_000);
});

test("modified Portable upgrade metadata cannot supply a download", () => {
  const payload = JSON.parse(Buffer.from(envelope.payload, "base64"));
  payload.size++;
  const modified = { ...envelope, payload: Buffer.from(JSON.stringify(payload)).toString("base64") };
  assert.throws(() => windowsPortableUpgrade(modified, config), /signature/);
  assert.throws(() => windowsPortableUpgrade({ ...envelope, signature: "" }, config), /signature/);
});
