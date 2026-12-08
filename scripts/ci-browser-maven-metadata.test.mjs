import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {seedMavenRangeMetadata} from './ci-browser-maven-metadata.mjs';

test('browser CI supplies only reviewed release POM versions for Eclipse and OSGi ranges', async t => {
  const repository = await fs.mkdtemp(path.join(os.tmpdir(), 'zero-maven-ranges-'));
  t.after(() => fs.rm(repository, {recursive: true, force: true}));
  const coordinate = 'org/eclipse/platform/org.eclipse.core.contenttype';
  const osgi = 'org/osgi/org.osgi.service.prefs';
  const eclipseFolder = path.join(repository, coordinate);
  const metadata = 'maven-metadata-central.xml';
  const tracking = path.join(eclipseFolder, 'resolver-status.properties');
  const otherEntry = 'maven-metadata-webfx-snapshots.xml.lastUpdated=1';
  await fs.mkdir(eclipseFolder, {recursive: true});
  await fs.writeFile(tracking, metadata + '.lastUpdated=1\n' + metadata + '.error=failed\n' + otherEntry + '\n');
  await fs.writeFile(path.join(eclipseFolder, metadata), '<version>3.9.1000</version>');
  const unknownPom = path.join(eclipseFolder, '3.9.1000', 'org.eclipse.core.contenttype-3.9.1000.pom');
  await fs.mkdir(path.dirname(unknownPom));
  await fs.writeFile(unknownPom, 'unreviewed bytes');

  const artifacts = [
    coordinate + '/3.9.1000/org.eclipse.core.contenttype-3.9.1000.jar',
    coordinate + '/3.9.900/org.eclipse.core.contenttype-3.9.900.pom',
    coordinate + '/3.9.800/org.eclipse.core.contenttype-3.9.800.pom',
    coordinate + '/3.9.800/org.eclipse.core.contenttype-3.9.800.pom',
    coordinate + '/3.9.800/org.eclipse.core.contenttype-tests-3.9.800.pom',
    coordinate + '/4.0-SNAPSHOT/org.eclipse.core.contenttype-4.0-SNAPSHOT.pom',
    osgi + '/1.1.2/org.osgi.service.prefs-1.1.2.pom',
    'dev/webfx/webfx-platform/1.0/webfx-platform-1.0.pom',
  ].map(filename => ({path: filename}));
  await seedMavenRangeMetadata(repository, {schemaVersion: 1, artifacts});

  const eclipseXml = await fs.readFile(path.join(eclipseFolder, metadata), 'utf8');
  assert.match(eclipseXml, /<groupId>org\.eclipse\.platform<\/groupId>/);
  assert.match(eclipseXml, /<artifactId>org\.eclipse\.core\.contenttype<\/artifactId>/);
  assert.deepEqual([...eclipseXml.matchAll(/<version>([^<]+)<\/version>/g)].map(match => match[1]), ['3.9.800', '3.9.900']);
  const osgiXml = await fs.readFile(path.join(repository, osgi, metadata), 'utf8');
  assert.match(osgiXml, /<version>1\.1\.2<\/version>/);
  const properties = await fs.readFile(tracking, 'utf8');
  assert.match(properties, /maven-metadata-central\.xml\.lastUpdated=\d{13}/);
  assert.ok(properties.includes(otherEntry));
  assert.doesNotMatch(properties, /\.error=/);
  await assert.rejects(fs.stat(path.join(repository, 'dev')), {code: 'ENOENT'});
  assert.equal(await fs.readFile(unknownPom, 'utf8'), 'unreviewed bytes');
});
