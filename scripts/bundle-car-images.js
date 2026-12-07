/* Baixa as imagens dos carros para assets/car-images/ e gera o índice usado pelo app.
 * Uso: node scripts/bundle-car-images.js
 * Imagens já baixadas são puladas, então pode rodar de novo depois de mudar os dados. */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'assets', 'data');
const OUT_DIR = path.join(ROOT, 'assets', 'car-images');
const CONCURRENCY = 8;
// Repositório com as imagens. Ele precisa ser publicado com `git push` a partir de OUT_DIR.
const CDN_BASE = 'https://cdn.jsdelivr.net/gh/luks-reiis/sorteador-forza-horizon-images@main/';

function loadCars() {
  const files = fs.readdirSync(DATA_DIR).filter((name) => /^fh\d+\.json$/.test(name)).sort();
  return files.flatMap((name) => {
    const data = JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), 'utf8'));
    return Array.isArray(data) ? data : data.cars;
  });
}

// A extensão vem do conteúdo, não da URL: o Android (AAPT2) rejeita arquivos cuja extensão não bate com o formato real.
const EXTENSIONS = ['png', 'jpg', 'webp'];

function extensionFrom(buffer) {
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'webp';
  }
  return null;
}

function findExisting(car) {
  return EXTENSIONS.map((ext) => `${car.id}.${ext}`).find((name) => fs.existsSync(path.join(OUT_DIR, name)));
}

async function download(car) {
  const response = await fetch(car.imageUrl);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  const ext = extensionFrom(buffer);
  if (!ext) throw new Error('formato de imagem não suportado');
  fs.writeFileSync(path.join(OUT_DIR, `${car.id}.${ext}`), buffer);
}

async function main() {
  const cars = loadCars().filter((car) => car.imageUrl);
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const pending = cars.filter((car) => !findExisting(car));
  console.log(`[bundle] ${cars.length} carros com imagem, ${pending.length} para baixar`);

  let next = 0;
  let done = 0;
  const failed = [];
  const worker = async () => {
    while (next < pending.length) {
      const car = pending[next];
      next += 1;
      try {
        await download(car);
      } catch (error) {
        failed.push(`${car.id}: ${error.message}`);
      }
      done += 1;
      if (done % 100 === 0 || done === pending.length) {
        console.log(`[bundle] ${done}/${pending.length} (${failed.length} com falha)`);
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const bundled = cars.filter((car) => findExisting(car));
  const lines = bundled
    .map((car) => `  ${JSON.stringify(car.id)}: ${JSON.stringify(CDN_BASE + findExisting(car))},`)
    .join('\n');
  fs.writeFileSync(
    path.join(OUT_DIR, 'index.ts'),
    `// Gerado por scripts/bundle-car-images.js. Não editar à mão.\nexport const bundledCarImages: Record<string, string> = {\n${lines}\n};\n`,
  );
  console.log(`[bundle] índice com ${bundled.length} imagens; ${failed.length} falhas`);
  failed.slice(0, 20).forEach((line) => console.log(`[bundle] falha ${line}`));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
