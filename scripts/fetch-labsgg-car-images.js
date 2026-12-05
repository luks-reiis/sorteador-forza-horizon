/**
 * Preenche imagens dos carros de FH1–FH6 usando a galeria do forza.labsgg.com.
 * Só usa a imagem quando o nome do arquivo do site bate com ano, marca e modelo do carro.
 * Uso autorizado pelo autor do site. Requisições em série, com intervalo de 1 s.
 *
 * Uso: node scripts/fetch-labsgg-car-images.js [fh1 fh2 ...]
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const OUTPUT_DIR = path.join(__dirname, '..', 'assets', 'data');
const CACHE_FILE = path.join(os.tmpdir(), 'forza-labsgg-cache.json');
const BASE_URL = 'https://forza.labsgg.com';
const GAME_IDS = ['fh1', 'fh2', 'fh3', 'fh4', 'fh5', 'fh6'];
const REQUEST_INTERVAL_MS = 1000;
const USER_AGENT = 'Mozilla/5.0 (forza-companion personal use)';
const CREDIT = 'ForzaLabs (forza.labsgg.com): imagem usada com autorização do autor do site';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function slugify(text) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function carSlug(car) {
  return slugify(`${car.year} ${car.make} ${car.model.replace(/\s*\(\d{4}\)\s*$/, '')}`);
}

async function fetchPage(url) {
  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!response.ok) throw new Error(`HTTP ${response.status} em ${url}`);
  return response.text();
}

async function loadSitemapSlugs(sitemapName, prefix) {
  const xml = await fetchPage(`${BASE_URL}/${sitemapName}`);
  await sleep(REQUEST_INTERVAL_MS);
  const slugs = new Map();
  for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    if (match[1].startsWith(BASE_URL + prefix)) {
      slugs.set(match[1].slice((BASE_URL + prefix).length), match[1]);
    }
  }
  return slugs;
}

/** Encontra a imagem cujo nome de arquivo (FH6) ou pasta (FH5) corresponde ao slug do carro. */
function pickImageFromPage(html, slug) {
  const fh6 = /https:\/\/res\.cloudinary\.com\/nba2klab\/image\/upload\/f_auto,q_auto,w_330\/FH6\/CAR_ICON\/([^"\s)]+)\.png/g;
  for (const match of html.matchAll(fh6)) {
    if (slugify(decodeURIComponent(match[1])) === slug) {
      return match[0].replace('w_330', 'w_400');
    }
  }
  const fh5 = /https:\/\/res\.cloudinary\.com\/nba2klab\/image\/upload\/f_auto,q_85,w_800\/(?:v\d+\/)?FH5\/FULL_CARS\/[^"\s)]+\/([^"\s)/]+)\/0\.png/g;
  for (const match of html.matchAll(fh5)) {
    if (slugify(decodeURIComponent(match[1])) === slug) {
      return match[0].replace('w_800', 'w_400');
    }
  }
  return null;
}

async function resolveSlug(slug, sites) {
  for (const site of sites) {
    const detailUrl = site.slugs.get(slug);
    if (!detailUrl) continue;
    const html = await fetchPage(detailUrl);
    await sleep(REQUEST_INTERVAL_MS);
    const imageUrl = pickImageFromPage(html, slug);
    if (imageUrl) return { imageUrl, imagePage: detailUrl };
  }
  return null;
}

function loadCache() {
  if (!fs.existsSync(CACHE_FILE)) return {};
  return JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
}

function saveCache(cache) {
  fs.writeFileSync(CACHE_FILE, JSON.stringify(cache));
}

async function main() {
  const requested = process.argv.slice(2);
  const gameIds = requested.length ? requested : GAME_IDS;
  const sites = [
    { slugs: await loadSitemapSlugs('sitemap-cars.xml', '/cars/') },
    { slugs: await loadSitemapSlugs('sitemap-fh5-cars.xml', '/forza-horizon-5/cars/') },
  ];
  console.log(`Sitemaps: FH6 ${sites[0].slugs.size} carros, FH5 ${sites[1].slugs.size} carros`);
  const cache = loadCache();

  for (const gameId of gameIds) {
    const file = path.join(OUTPUT_DIR, `${gameId}.json`);
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    const missing = data.cars.filter((car) => !car.imageUrl);
    const slugs = [...new Set(missing.map(carSlug))].filter((slug) => sites.some((s) => s.slugs.has(slug)));
    console.log(`== ${gameId}: ${missing.length} sem imagem, ${slugs.length} slugs no site`);

    let i = 0;
    for (const slug of slugs) {
      i += 1;
      if (!(slug in cache)) {
        cache[slug] = await resolveSlug(slug, sites);
        saveCache(cache);
      }
      console.log(`[${gameId} ${i}/${slugs.length}] ${slug}: ${cache[slug] ? 'imagem' : 'sem imagem no site'}`);
    }

    let filled = 0;
    for (const car of missing) {
      const hit = cache[carSlug(car)];
      if (!hit) continue;
      car.imageUrl = hit.imageUrl;
      car.imageCredit = CREDIT;
      car.imagePage = hit.imagePage;
      filled += 1;
    }
    for (const car of data.cars) {
      car.imageCredit ??= null;
      car.imagePage ??= null;
    }
    fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
    console.log(`${gameId}: ${filled} preenchidos, gravado em ${file}`);
  }

  const games = GAME_IDS.map((gameId) => {
    const file = path.join(OUTPUT_DIR, `${gameId}.json`);
    return { file, data: JSON.parse(fs.readFileSync(file, 'utf8')) };
  });
  const changed = applyCreditsAndReuse(games);
  for (const { file, data } of games) {
    if (changed.has(file)) fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
  }
  console.log(`Reaproveitamento entre jogos: ${changed.size} arquivo(s) atualizado(s)`);
}

const WIKI_CREDIT = 'Forza Wiki (forza.fandom.com): imagem da wiki';

/**
 * Dá crédito às imagens da wiki e copia imagem de um carro já ilustrado em outro jogo,
 * só quando ano, marca e modelo são iguais.
 */
function applyCreditsAndReuse(games) {
  const changed = new Set();
  for (const { file, data } of games) {
    for (const car of data.cars) {
      if (car.imageUrl && !car.imageCredit) {
        car.imageCredit = WIKI_CREDIT;
        changed.add(file);
      }
    }
  }

  const byIdentity = new Map();
  for (const { data } of games) {
    for (const car of data.cars) {
      if (car.imageUrl && !byIdentity.has(carSlug(car))) byIdentity.set(carSlug(car), car);
    }
  }
  for (const { file, data } of games) {
    for (const car of data.cars) {
      const source = car.imageUrl ? null : byIdentity.get(carSlug(car));
      if (!source) continue;
      car.imageUrl = source.imageUrl;
      car.imageCredit = source.imageCredit;
      car.imagePage = source.imagePage;
      changed.add(file);
    }
  }

  const byModel = new Map();
  for (const { data } of games) {
    for (const car of data.cars) {
      if (!car.imageUrl) continue;
      const key = modelKey(car);
      if (!byModel.has(key)) byModel.set(key, []);
      byModel.get(key).push(car);
    }
  }
  for (const { file, data } of games) {
    for (const car of data.cars) {
      if (car.imageUrl) continue;
      const candidates = byModel.get(modelKey(car)) ?? [];
      if (candidates.length === 0) continue;
      const source = candidates.reduce((best, candidate) =>
        Math.abs(candidate.year - car.year) < Math.abs(best.year - car.year) ? candidate : best,
      );
      car.imageUrl = source.imageUrl;
      car.imageCredit = source.imageCredit;
      car.imagePage = source.imagePage;
      changed.add(file);
    }
  }
  return changed;
}

function modelKey(car) {
  return slugify(`${car.make} ${car.model.replace(/\s*\(\d{4}\)\s*$/, '')}`);
}

module.exports = { slugify, carSlug, pickImageFromPage, applyCreditsAndReuse };

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
