import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseChangelog } from '../src/lib/changelog';

const notes = readFileSync('CHANGELOG.md', 'utf8');
const releases = parseChangelog(notes);

test('the About dialog, package and lockfile identify the same release', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
  assert.equal(releases[0].version, pkg.version);
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  const { title } = releases[0];
  assert.match(title, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(new Date(title).toISOString().slice(0, 10), title);
});

test('the changelog reader includes every release and bullet, including the original history', () => {
  const versions = releases.map(r => r.version);
  assert.equal(new Set(versions).size, versions.length);
  assert.equal(versions.length, notes.match(/^## /gm)?.length);
  assert.ok(versions.includes('3.2.0'));
  assert.ok(versions.includes('2.3.0'));
  assert.ok(releases.every(release => release.changes.length > 0));
  assert.equal(releases.flatMap(r => r.changes).length, notes.match(/^- /gm)?.length);
});

test('Windows line endings and introductory text do not affect release notes', () => {
  const markdown = '- **Intro** ignored\r\n## v1.2.3 · Example\r\n\r\n- **Clock** São Paulo · 12:00\r\n';
  assert.deepEqual(parseChangelog(markdown), [
    { version: '1.2.3', title: 'Example', changes: [['Clock', 'São Paulo · 12:00']] },
  ]);
});
