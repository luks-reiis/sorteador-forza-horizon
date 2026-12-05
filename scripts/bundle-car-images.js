/* Baixa as imagens dos carros para assets/car-images/ e gera o índice usado pelo app.
 * Uso: node scripts/bundle-car-images.js
 * Imagens já baixadas são puladas, então pode rodar de novo depois de mudar os dados. */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'assets', 'data');
const OUT_DIR = path.join(ROOT, 'assets', 'car-images');
const CONCURRENCY = 8;

function loadCars() {
  const files = fs.readdirSync(DATA_DIR).filter((name) => /^fh\d+\.json$/.test(name)).sort();
  return files.flatMap((name) => {
    const data = JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), 'utf8'));
    return Array.isArray(data) ? data : data.cars;
  });
}

function extensionOf(url) {
  return /\.(png|jpe?g|webp)(?=\/|\?|$)/i.exec(url)?.[1].toLowerCase().replace('jpeg', 'jpg') ?? 'jpg';
}

function fileNameFor(car) {
  return `${car.id}.${extensionOf(car.imageUrl)}`;
}

async function download(url, target) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  fs.writeFileSync(target, Buffer.from(await response.arrayBuffer()));
}

async function main() {
  const cars = loadCars().filter((car) => car.imageUrl);
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const pending = cars.filter((car) => !fs.existsSync(path.join(OUT_DIR, fileNameFor(car))));
  console.log(`[bundle] ${cars.length} carros com imagem, ${pending.length} para baixar`);

  let next = 0;
  let done = 0;
  const failed = [];
  const worker = async () => {
    while (next < pending.length) {
      const car = pending[next];
      next += 1;
      try {
        await download(car.imageUrl, path.join(OUT_DIR, fileNameFor(car)));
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

  const bundled = cars.filter((car) => fs.existsSync(path.join(OUT_DIR, fileNameFor(car))));
  const lines = bundled
    .map((car) => `  ${JSON.stringify(car.id)}: require('./${fileNameFor(car)}'),`)
    .join('\n');
  fs.writeFileSync(
    path.join(OUT_DIR, 'index.ts'),
    `// Gerado por scripts/bundle-car-images.js. Não editar à mão.\nexport const bundledCarImages: Record<string, number> = {\n${lines}\n};\n`,
  );
  console.log(`[bundle] índice com ${bundled.length} imagens; ${failed.length} falhas`);
  failed.slice(0, 20).forEach((line) => console.log(`[bundle] falha ${line}`));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
