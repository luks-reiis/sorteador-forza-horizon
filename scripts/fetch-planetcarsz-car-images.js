const fs = require('node:fs');
const path = require('node:path');
const { slugify } = require('./fetch-labsgg-car-images.js');

const DATA_DIR = path.join(__dirname, '..', 'assets', 'data');
const GAMES = ['fh1', 'fh2', 'fh3', 'fh4', 'fh5', 'fh6'];
const SITEMAPS = [
  'https://www.planetcarsz.com/sitemap-carros-1.xml',
  'https://www.planetcarsz.com/sitemap-carros-2.xml',
];
const USER_AGENT = 'Mozilla/5.0 (compatible; forza-companion-image-fetch)';
const DELAY_MS = 1000;
const APPLY = process.argv.includes('--apply');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function log(message) {
  console.log(`[planetcarsz] ${message}`);
}

async function fetchText(url) {
  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!response.ok) throw new Error(`HTTP ${response.status} ${url}`);
  return response.text();
}

async function loadSitemapUrls() {
  const urls = new Set();
  for (const sitemap of SITEMAPS) {
    log(`lendo ${sitemap}`);
    const xml = await fetchText(sitemap);
    for (const match of xml.matchAll(/<loc>([^<]+\/carros\/[^<]+)<\/loc>/g)) {
      urls.add(match[1]);
    }
    await sleep(DELAY_MS);
  }
  log(`${urls.size} páginas de carros no índice`);
  return urls;
}

function baseModel(model) {
  return model.replace(/\s*\(\d{4}\)\s*$/, '');
}

function parseSlug(slug, year) {
  const yearText = String(year);
  if (slug.startsWith(`${yearText}-`)) return slug.slice(yearText.length + 1);
  if (slug.endsWith(`-${yearText}`)) return slug.slice(0, -(yearText.length + 1));
  return null;
}

const EDITION_WORDS = new Set([
  'horizon', 'edition', 'lce', 'concept', 'version', 'uk', 'by', 'special', 'limited', 'champion', 'pringles',
  'preorder', 'car', 'forza', 'welcome', 'pack', 'rockstar', 'energy', 'drink', 'fast', 'furious',
  'barrett', 'jackson', 'bond', 'hot', 'wheels', 'racing', 'team', 'motorsport', 'motorsports',
]);
// Pares aproximados revisados à mão e rejeitados (modelo diferente no site).
const REJECTED_APPROXIMATE = new Set([
  '1975 Citroën DS 23',
  '2012 Honda HPD Fit',
  '2007 Renault Clio RS 197',
  '2010 Renault Clio R.S. Forza Edition',
  '1967 Ford Falcon XR GT',
  '1953 Ferrari 500 Mondial',
  '2013 Jeep Wrangler Unlimited Fast & Furious Edition',
  '1970 Plymouth Road Runner Fast & Furious Edition',
]);

function parseYearSlug(slug) {
  const prefix = slug.match(/^(\d{4})-(.+)$/);
  if (prefix) return { year: Number(prefix[1]), rest: prefix[2] };
  const suffix = slug.match(/^(.+)-(\d{4})$/);
  if (suffix) return { year: Number(suffix[2]), rest: suffix[1] };
  return null;
}

function compactModel(model) {
  const tokens = model.split('-').filter((token) => token && !EDITION_WORDS.has(token));
  while (tokens.length > 1 && /^\d+$/.test(tokens[0])) tokens.shift();
  return tokens.join('');
}

function findCompactMatch(urlsBySlug, car, make, target) {
  // O site às vezes escreve "ccxr" onde o jogo usa "ccx-r" e pode datar o carro em outro ano.
  // Entre os anos disponíveis, pega o mais próximo do carro.
  const compact = compactModel(target);
  let best = null;
  for (const [slug, url] of urlsBySlug) {
    const parsed = parseYearSlug(slug);
    if (!parsed || !parsed.rest.startsWith(`${make}-`)) continue;
    const siteModel = parsed.rest.slice(make.length + 1);
    if (compactModel(siteModel) !== compact) continue;
    const distance = Math.abs(parsed.year - car.year);
    if (!best || distance < best.distance) best = { pageUrl: url, exact: false, siteModel, distance };
  }
  return best && { pageUrl: best.pageUrl, exact: false, siteModel: best.siteModel };
}

function findPageUrl(car, urlsBySlug) {
  const make = slugify(car.make);
  const target = slugify(baseModel(car.model));
  const tokens = target.split('-').filter((token) => !EDITION_WORDS.has(token));
  const approximate = [];
  for (const [slug, url] of urlsBySlug) {
    const rest = parseSlug(slug, car.year);
    if (!rest || !rest.startsWith(`${make}-`)) continue;
    const siteModel = rest.slice(make.length + 1);
    if (siteModel === target) return { pageUrl: url, exact: true, siteModel };
    const siteTokens = new Set(siteModel.split('-'));
    if (!tokens.length || !siteTokens.has(tokens[0])) continue;
    const score = tokens.filter((token) => siteTokens.has(token)).length / tokens.length;
    if (score >= 0.5) approximate.push({ pageUrl: url, score, siteModel });
  }
  approximate.sort((a, b) => b.score - a.score);
  const [best, second] = approximate;
  if (REJECTED_APPROXIMATE.has(`${car.year} ${car.make} ${car.model}`)) return null;
  if (best && !(second && second.score === best.score)) return { ...best, exact: false };
  return findCompactMatch(urlsBySlug, car, make, target);
}

function extractCapa(html) {
  const ogImage = html.match(/property="og:image" content="([^"]+)"/);
  if (!ogImage) return null;
  return ogImage[1].endsWith('-capa.jpg') ? ogImage[1] : null;
}

function extractTitle(html) {
  const title = html.match(/<title>([^<]+)<\/title>/);
  return title ? title[1].trim() : '';
}

async function main() {
  const urls = await loadSitemapUrls();
  const urlsBySlug = new Map();
  for (const url of urls) {
    urlsBySlug.set(decodeURIComponent(url.split('/carros/')[1].replace(/\/$/, '')), url);
  }

  const gameFiles = GAMES.map((game) => ({
    game,
    file: path.join(DATA_DIR, `${game}.json`),
    data: JSON.parse(fs.readFileSync(path.join(DATA_DIR, `${game}.json`), 'utf8')),
  }));
  const pending = gameFiles.flatMap(({ data }) => data.cars.filter((car) => !car.imageUrl));
  log(`${pending.length} carros sem imagem`);

  const candidates = pending
    .map((car) => ({ car, match: findPageUrl(car, urlsBySlug) }))
    .filter((entry) => entry.match);
  log(`${candidates.length} com página candidata`);

  const found = new Map();
  for (const [index, { car, match }] of candidates.entries()) {
    const { pageUrl, exact, siteModel } = match;
    const label = `${index + 1}/${candidates.length} ${car.year} ${car.make} ${car.model}`;
    const kind = exact ? 'OK  ' : 'APROX';
    try {
      const html = await fetchText(pageUrl);
      const imageUrl = extractCapa(html);
      if (imageUrl) {
        found.set(car.id, { imageUrl, imagePage: pageUrl, title: extractTitle(html) });
        log(`${kind} ${label} [site: ${siteModel}] -> ${imageUrl}`);
      } else {
        log(`SEM  ${label} (sem capa em ${pageUrl})`);
      }
    } catch (error) {
      log(`ERRO ${label}: ${error.message}`);
    }
    await sleep(DELAY_MS);
  }

  log(`${found.size} imagens encontradas`);
  if (!APPLY) {
    log('dry-run: nada gravado. Rode com --apply para gravar.');
    return;
  }

  let applied = 0;
  for (const { file, data } of gameFiles) {
    for (const car of data.cars) {
      const hit = found.get(car.id);
      if (!hit || car.imageUrl) continue;
      car.imageUrl = hit.imageUrl;
      car.imagePage = hit.imagePage;
      car.imageCredit = 'Imagem: Planet Carz (uso autorizado pelo proprietário do site)';
      applied += 1;
    }
    fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
  }
  log(`${applied} carros atualizados em assets/data`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
