import { createPublicKey, verify } from "node:crypto";

// The bridge is pinned independently of the current Complete ZIP and update feed.
export function windowsPortableUpgrade(envelope, config) {
  const xml = config.publicKeyXml;
  const [, modulus, exponent] = /^<RSAKeyValue><Modulus>([^<]+)<\/Modulus><Exponent>([^<]+)<\/Exponent><\/RSAKeyValue>$/.exec(xml) ?? [];
  if (!config.enabled || !modulus || !exponent) throw new Error("Missing Windows update key");
  const n = Buffer.from(modulus, "base64").toString("base64url");
  const e = Buffer.from(exponent, "base64").toString("base64url");
  const key = createPublicKey({ format: "jwk", key: { kty: "RSA", n, e } });
  const bytes = Buffer.from(envelope.payload, "base64");
  if (!verify("sha256", bytes, key, Buffer.from(envelope.signature, "base64"))) {
    throw new Error("Invalid Portable upgrade signature");
  }
  const asset = JSON.parse(bytes.toString("utf8"));
  const tag = "windows-portable-upgrade-v1";
  const fileName = "Zero-Portable-Upgrade.exe";
  const url = "https://github.com/codepetca/zero/releases/download/" + tag + "/" + fileName;
  if (asset.schema !== 1 || asset.channel !== "zero-portable-complete-upgrade-x64" ||
      asset.tag !== tag || asset.fileName !== fileName || asset.url !== url ||
      asset.version !== "0.5.108" || JSON.stringify(asset.from) !== '["0.5.106","0.5.107","0.5.108"]' ||
      !/^[a-f0-9]{40}$/.test(asset.source) || !/^[0-9]+$/.test(asset.run) ||
      !/^[a-f0-9]{64}$/.test(asset.sha256) || !Number.isSafeInteger(asset.size) || asset.size <= 0) {
    throw new Error("Invalid Portable upgrade metadata");
  }
  return { url, size: asset.size };
}
