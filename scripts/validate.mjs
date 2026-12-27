import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

// The SDK CLI resolves the project through Git. Use the same SDK parser in source archives.
const require = createRequire(import.meta.url);
const { parseManifest } = require('@remnote/plugin-sdk/dist/lib');
const sdk = require('@remnote/plugin-sdk/package.json');
const pkg = require('../package.json');
const manifest = require('../public/manifest.json');
const result = parseManifest(manifest);
assert.ok(result.success, JSON.stringify(result.errors));
assert.equal(pkg.dependencies[sdk.name], sdk.version);
assert.equal(manifest.id, pkg.name);
const { major, minor, patch } = manifest.version;
assert.equal(`${major}.${minor}.${patch}`, pkg.version);
assert.equal(manifest.requestNative, false);
assert.deepEqual(manifest.requiredScopes, [{ type: 'All', level: 'Read' }]);
assert.ok(readFileSync('README.md', 'utf8').includes(manifest.name));
assert.ok(readFileSync('public/logo.svg', 'utf8').includes('<svg'));
assert.equal(readFileSync('public/logo.png').subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'Expected a PNG marketplace logo');
const notices = readFileSync('THIRD-PARTY-NOTICES.txt', 'utf8');
for (const credit of ['TJ Holowaychuk', 'Josh Junon', 'Zeit, Inc.', 'Vercel, Inc.']) {
  assert.ok(notices.includes(credit), `Missing bundled dependency credit for ${credit}`);
}
console.log(`${sdk.name} ${sdk.version} parseManifest: OK; README, logo and notices: OK`);
