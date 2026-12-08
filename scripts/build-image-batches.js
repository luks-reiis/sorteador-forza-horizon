/* Empacota as imagens em lotes ZIP sem compressão (store) e gera batches/manifest.json dentro do repositório de imagens.
 * Uso: node scripts/build-image-batches.js <pasta-do-repo-de-imagens>
 * Requer o comando `zip` no PATH. Depois de gerar, publique com git commit e git push no repositório de imagens. */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const BATCH_TARGET_BYTES = 15 * 1024 * 1024;
// O jsDelivr só serve arquivos até 20 MB; deixamos uma folga.
const BATCH_MAX_BYTES = 19 * 1024 * 1024;
const IMAGE_PATTERN = /\.(webp|png|jpe?g)$/i;
const BATCHES_DIR = 'batches';

function batchCountFor(totalBytes) {
  return Math.max(1, Math.ceil(totalBytes / BATCH_TARGET_BYTES));
}

function hashName(name) {
  return crypto.createHash('sha256').update(name).digest().readUInt32BE(0);
}

/** Distribui os nomes em `count` lotes por hash do nome: o mesmo nome sempre cai no mesmo lote com a mesma contagem. */
function assignBatches(names, count) {
  const batches = Array.from({ length: count }, () => []);
  for (const name of names) batches[hashName(name) % count].push(name);
  return batches.map((batch) => batch.sort());
}

/** Escolhe a quantidade de lotes e aumenta se algum lote passar do limite do jsDelivr. */
function planBatches(files) {
  const total = files.reduce((sum, file) => sum + file.size, 0);
  const sizes = new Map(files.map((file) => [file.name, file.size]));
  const names = files.map((file) => file.name);
  for (let count = batchCountFor(total); count <= files.length; count += 1) {
    const batches = assignBatches(names, count);
    const largest = Math.max(...batches.map((batch) => batch.reduce((sum, name) => sum + sizes.get(name), 0)));
    if (largest <= BATCH_MAX_BYTES) return batches;
  }
  throw new Error('Não foi possível dividir as imagens em lotes abaixo de 19 MB.');
}

function batchFileName(index) {
  return `batch-${String(index).padStart(2, '0')}.zip`;
}

function listImages(sourceDir) {
  return fs
    .readdirSync(sourceDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && IMAGE_PATTERN.test(entry.name))
    .map((entry) => ({ name: entry.name, size: fs.statSync(path.join(sourceDir, entry.name)).size }))
    .sort((a, b) => (a.name < b.name ? -1 : 1));
}

/** Cria um ZIP sem compressão com os arquivos na raiz (sem pastas). */
function writeStoreZip(sourceDir, zipPath, names) {
  fs.rmSync(zipPath, { force: true });
  execFileSync('zip', ['-0', '-j', '-q', zipPath, ...names], { cwd: sourceDir, stdio: 'inherit' });
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function buildImageBatches(sourceDir) {
  const files = listImages(sourceDir);
  if (files.length === 0) throw new Error(`Nenhuma imagem encontrada em ${sourceDir}`);
  const batches = planBatches(files);
  const outDir = path.join(sourceDir, BATCHES_DIR);
  fs.mkdirSync(outDir, { recursive: true });

  const manifest = {
    totalFiles: files.length,
    batches: batches.map((names, index) => {
      const name = batchFileName(index);
      const zipPath = path.join(outDir, name);
      writeStoreZip(sourceDir, zipPath, names);
      return { name, sha256: sha256File(zipPath), size: fs.statSync(zipPath).size, files: names };
    }),
  };
  fs.writeFileSync(path.join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

module.exports = { assignBatches, batchCountFor, planBatches, buildImageBatches };

if (require.main === module) {
  const sourceDir = process.argv[2];
  if (!sourceDir) {
    console.error('Uso: node scripts/build-image-batches.js <pasta-do-repo-de-imagens>');
    process.exit(1);
  }
  const manifest = buildImageBatches(path.resolve(sourceDir));
  for (const batch of manifest.batches) {
    console.log(`${batch.name}: ${batch.files.length} arquivos, ${(batch.size / 1024 / 1024).toFixed(2)} MB`);
  }
  console.log(`Total: ${manifest.totalFiles} imagens em ${manifest.batches.length} lotes.`);
}
