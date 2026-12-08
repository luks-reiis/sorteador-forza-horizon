const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { assignBatches, planBatches, buildImageBatches } = require('./build-image-batches.js');

test('every image lands in exactly one batch', () => {
  const names = Array.from({ length: 200 }, (_, i) => `fh1-${i}-car.webp`);
  const batches = assignBatches(names, 7);
  assert.deepEqual(batches.flat().sort(), [...names].sort());
});

test('adding an image does not move the others to different batches', () => {
  const names = Array.from({ length: 200 }, (_, i) => `fh1-${i}-car.webp`);
  const before = assignBatches(names, 7);
  const after = assignBatches([...names, 'fh5-new-car.webp'], 7);
  const batchOf = (batches) => new Map(batches.flatMap((batch, index) => batch.map((name) => [name, index])));
  const previous = batchOf(before);
  const next = batchOf(after);
  for (const name of names) assert.equal(next.get(name), previous.get(name));
});

test('batches stay under the jsDelivr size limit', () => {
  const files = Array.from({ length: 300 }, (_, i) => ({ name: `car-${i}.png`, size: 1024 * 1024 }));
  const batches = planBatches(files);
  for (const batch of batches) assert.ok(batch.length * 1024 * 1024 <= 19 * 1024 * 1024);
});

test('batch zips are store-mode and hold the original bytes', () => {
  const sourceDir = fs.mkdtempSync(path.join(os.tmpdir(), 'image-batches-'));
  try {
    const payloads = { 'a.webp': Buffer.from('RIFFaaaa'), 'b.png': Buffer.from('\x89PNGbbbb') };
    for (const [name, data] of Object.entries(payloads)) fs.writeFileSync(path.join(sourceDir, name), data);
    const manifest = buildImageBatches(sourceDir);
    assert.equal(manifest.totalFiles, 2);
    const zipPath = path.join(sourceDir, 'batches', manifest.batches[0].name);
    for (const [name, data] of Object.entries(payloads)) {
      const extracted = execFileSync('unzip', ['-p', zipPath, name]);
      assert.deepEqual(extracted, data);
    }
    assert.match(execFileSync('unzip', ['-v', zipPath]).toString(), /\bStored\b/);
  } finally {
    fs.rmSync(sourceDir, { recursive: true, force: true });
  }
});
