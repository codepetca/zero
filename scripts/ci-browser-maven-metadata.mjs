import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

// GWT's Eclipse/OSGi dependencies use Maven ranges. Central can publish new
// versions between identical CI runs. Resolve those ranges against each
// builder's reviewed POM inventory while testing that builder in CI.
export async function seedMavenRangeMetadata(repository, {schemaVersion, artifacts}) {
  assert.equal(schemaVersion, 1, 'Unsupported browser compiler artifact catalogue');
  const coordinates = new Map();
  for (const {path: filename} of artifacts) {
    const match = /^(org\/eclipse\/platform|org\/osgi)\/([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9][a-zA-Z0-9_.-]*)\/([^/]+)\.pom$/.exec(filename);
    if (!match) continue;
    const [, group, artifact, version, basename] = match;
    if (basename !== artifact + '-' + version || version.endsWith('-SNAPSHOT')) continue;
    const key = group + '/' + artifact;
    if (!coordinates.has(key)) coordinates.set(key, {group, artifact, versions: new Set()});
    coordinates.get(key).versions.add(version);
  }
  assert.ok(coordinates.size, 'No reviewed Eclipse or OSGi POMs for browser compiler tests');

  const metadata = 'maven-metadata-central.xml';
  // The Resolver bundled with Maven 3.9.11 uses this tracking entry for
  // Central's daily metadata policy. Refresh it just before the real build.
  const timestamp = Date.now();
  await Promise.all([...coordinates].map(async ([coordinate, {group, artifact, versions}]) => {
    const folder = path.join(repository, coordinate);
    const tracking = path.join(folder, 'resolver-status.properties');
    const properties = await fs.readFile(tracking, 'utf8').catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return '';
    });
    const otherEntries = properties.split(/\r?\n/).filter(line => line && !line.startsWith(metadata + '.'));
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<metadata>',
      '  <groupId>' + group.replaceAll('/', '.') + '</groupId>',
      '  <artifactId>' + artifact + '</artifactId>',
      '  <versioning>',
      '    <versions>',
      ...[...versions].sort().map(version => '      <version>' + version + '</version>'),
      '    </versions>',
      '  </versioning>',
      '</metadata>',
      '',
    ].join('\n');
    await fs.mkdir(folder, {recursive: true});
    await fs.writeFile(path.join(folder, metadata), xml);
    await fs.writeFile(tracking, [...otherEntries, metadata + '.lastUpdated=' + timestamp, ''].join('\n'));
  }));
}
