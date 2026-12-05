#!/usr/bin/env node
/**
 * Gera assets/data/fh1..fh6.json a partir da API MediaWiki do Forza Wiki.
 * Uso: node scripts/fetch-games-data.js [gameId ...]
 */
const fs = require('node:fs');
const path = require('node:path');

const API = 'https://forza.fandom.com/api.php';
const USER_AGENT = 'forza-companion-data-fetcher/1.0 (personal project)';
const REQUEST_INTERVAL_MS = 1000;
const IMAGE_WIDTH = 400;
const IMAGE_EXTENSION = /\.(png|jpe?g|webp)$/i;
const OUTPUT_DIR = path.join(__dirname, '..', 'assets', 'data');

const GAMES = {
  fh1: { title: 'Forza Horizon/Cars' },
  fh2: { title: 'Forza Horizon 2/Cars' },
  fh3: { title: 'Forza Horizon 3/Cars' },
  fh4: { title: 'Forza Horizon 4/Cars' },
  fh5: { title: 'Forza Horizon 5/Cars' },
  fh6: { title: 'Forza Horizon 6/Cars' },
};

// Posições dos campos em cada template (índice 0 = nome do template).
const FORMATS = {
  // {{CarListStatsFH4|rarity|name|year|link|acquisition|price|Sp|Ha|Ac|La|Br|PI}}
  fh4: { template: 'CarListStatsFH4', rarity: 1, year: 3, link: 4, acquisition: 5, price: 6, pi: 12 },
  // {{CarListStatsFH5|name|alt|year|rarity|value|acquisition|Sp|Ha|Ac|La|Br|Of|PI|country}}
  fh5: { template: 'CarListStatsFH5', name: 1, alt: 2, year: 3, rarity: 4, price: 5, acquisition: 6, pi: 13 },
  fh6: { template: 'CarListStatsFH6', name: 1, alt: 2, year: 3, rarity: 4, price: 5, acquisition: 6, pi: 13 },
  // {{CarListFH1|year|link|tag|value|PI|Sp|Ha|Ls|Ac|Br|category}}
  fh1: { template: 'CarListFH1', year: 1, link: 2, price: 4, pi: 5 },
  // {{CarListFH2|tag|year|link|value|PI|Sp|Ha|Ac|Ls|Br}}
  fh2: { template: 'CarListFH2', year: 2, link: 3, price: 4, pi: 5 },
  // {{CarListFH3|year|link|value|category|PI|Sp|Ha|Ac|La|Br}}
  fh3: { template: 'CarListFH3', year: 1, link: 2, price: 3, pi: 5 },
};

const RARITY_LABELS = {
  c: 'Common',
  r: 'Rare',
  e: 'Epic',
  l: 'Legendary',
  fe: 'Forza Edition',
};

// Códigos de aquisição não mapeados são mantidos como estão no wikitext.
const ACQUISITION_LABELS = {
  auto: 'Autoshow',
  autoshow: 'Autoshow',
  htf: 'Hard-to-Find',
  wh: 'Wheelspin',
  spin: 'Wheelspin',
  pass: 'Car Pass',
  'car pass': 'Car Pass',
  barn: 'Barn Find',
  life: 'Horizon Life',
};

// Fabricantes com mais de uma palavra; os demais usam a primeira palavra.
const MULTI_WORD_MAKES = [
  'Alfa Romeo',
  'Aston Martin',
  'Land Rover',
  'Rolls-Royce',
  'Mercedes-Benz',
  'Mercedes-AMG',
  'Alumi Craft',
  'AMG Transport Dynamics',
  'De Tomaso',
];

/** Divide os argumentos de um template respeitando [[links|texto]]. */
function splitTemplate(line) {
  const PIPE = '\u0000';
  const body = line
    .trim()
    .replace(/^\{\{/, '')
    .replace(/\}\}$/, '')
    .replace(/<nowiki>\|<\/nowiki>/g, PIPE);
  const parts = [];
  let current = '';
  let depth = 0;
  for (let i = 0; i < body.length; i++) {
    const two = body.slice(i, i + 2);
    if (two === '[[' || two === ']]') {
      depth += two === '[[' ? 1 : -1;
      current += two;
      i++;
    } else if (body[i] === '|' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += body[i];
    }
  }
  parts.push(current);
  return parts.map((p) => p.replaceAll(PIPE, '|').trim());
}

/** Extrai o alvo de um link [[Alvo|Texto]] ou devolve o texto simples. */
function linkTarget(value) {
  const match = /^\[\[([^|\]]+)(?:\|[^\]]*)?\]\]$/.exec(value || '');
  return (match ? match[1] : value || '').trim();
}

function parseNumber(value) {
  const digits = (value || '').replace(/[^\d]/g, '');
  return digits ? Number(digits) : null;
}

/** Classe derivada do PI (limites padrão da franquia). */
function classFromPi(pi) {
  if (pi >= 900) return 'X';
  if (pi >= 800) return 'S2';
  if (pi >= 700) return 'S1';
  if (pi >= 600) return 'A';
  if (pi >= 500) return 'B';
  if (pi >= 400) return 'C';
  return 'D';
}

function splitMakeModel(fullName) {
  const make = MULTI_WORD_MAKES.find((m) => fullName.toLowerCase().startsWith(m.toLowerCase() + ' '));
  if (make) return { make, model: fullName.slice(make.length + 1).trim() || fullName };
  const [first, ...rest] = fullName.split(' ');
  return { make: first, model: rest.join(' ') || fullName };
}

function slugify(text) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Só letras e números em minúsculo, para comparar nomes de carro com nomes de arquivo. */
function normalizeName(text) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

/**
 * Associa cada carro a um único arquivo do wiki nomeado "<JOGO> <Marca> <Modelo>".
 * Aceita também "<JOGO> <Marca> <Modelo> Front" quando não há arquivo exato.
 * Carros com nome repetido no jogo, ou com mais de um arquivo candidato, ficam sem imagem.
 * Devolve um Map de car.id para o nome do arquivo.
 */
function matchCarImages(gameId, cars, files) {
  const prefix = gameId.toUpperCase();
  const filesByName = new Map();
  for (const file of files) {
    const key = normalizeName(file.name.replace(IMAGE_EXTENSION, ''));
    filesByName.set(key, [...(filesByName.get(key) || []), file.name]);
  }
  const nameCounts = new Map();
  for (const car of cars) {
    const key = normalizeName(car.fullName);
    nameCounts.set(key, (nameCounts.get(key) || 0) + 1);
  }
  const matches = new Map();
  for (const car of cars) {
    if (nameCounts.get(normalizeName(car.fullName)) > 1) continue;
    const candidates =
      filesByName.get(normalizeName(`${prefix} ${car.fullName}`)) ||
      filesByName.get(normalizeName(`${prefix} ${car.fullName} Front`)) ||
      [];
    if (candidates.length === 1) matches.set(car.id, candidates[0]);
  }
  return matches;
}

/** Converte uma linha de template em um carro, ou null se não for uma linha de carro. */
function parseCarLine(line, gameId) {
  const format = FORMATS[gameId];
  if (!line.startsWith('{{' + format.template)) return null;
  // Argumentos nomeados (other=, life=, lvl=) não são posicionais e deslocariam os índices.
  const args = splitTemplate(line).filter((a) => /^image\s*=/i.test(a) || !/^[a-z_]+\s*=/i.test(a));
  const get = (index) => (index !== undefined && index < args.length ? args[index] : '');

  const linkName = format.link !== undefined ? linkTarget(get(format.link)) : '';
  const altName = format.alt !== undefined ? get(format.alt) : '';
  const fullName = linkName || altName || get(format.name);
  const year = parseNumber(get(format.year));
  const pi = parseNumber(get(format.pi));
  if (!fullName || !year || !pi || pi < 100) return null;

  const rarityCode = format.rarity !== undefined ? get(format.rarity).toLowerCase() : '';
  const acquisitionCode = format.acquisition !== undefined ? get(format.acquisition) : '';
  const { make, model } = splitMakeModel(fullName);

  return {
    gameId,
    year,
    make,
    model,
    fullName,
    pi,
    carClass: classFromPi(pi),
    rarity: RARITY_LABELS[rarityCode] || null,
    price: format.price !== undefined ? parseNumber(get(format.price)) : null,
    acquisition: acquisitionCode
      ? ACQUISITION_LABELS[acquisitionCode.toLowerCase()] || acquisitionCode
      : null,
    imageUrl: null,
  };
}

/** Converte o wikitext completo da página de carros em uma lista de carros base. */
function parseCarsFromWikitext(wikitext, gameId) {
  if (!FORMATS[gameId]) throw new Error(`Formato desconhecido: ${gameId}`);
  const cars = [];
  const idCounts = new Map();
  for (const rawLine of wikitext.split('\n')) {
    const car = parseCarLine(rawLine.trim(), gameId);
    if (!car) continue;
    const baseId = `${gameId}-${car.year}-${slugify(car.fullName)}`;
    const count = (idCounts.get(baseId) || 0) + 1;
    idCounts.set(baseId, count);
    cars.push({ id: count === 1 ? baseId : `${baseId}-${count}`, ...car });
  }
  return cars;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Chamada à API MediaWiki, respeitando o intervalo entre requisições. */
async function apiGet(params) {
  await sleep(REQUEST_INTERVAL_MS);
  const url = `${API}?${new URLSearchParams({ format: 'json', ...params })}`;
  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!response.ok) throw new Error(`HTTP ${response.status} para ${url}`);
  const data = await response.json();
  if (data.error) throw new Error(data.error.info || data.error.code);
  return data;
}

async function fetchWikitext(title) {
  const data = await apiGet({ action: 'parse', prop: 'wikitext', page: title });
  return data.parse.wikitext['*'];
}

/** Lista todos os arquivos de imagem do wiki cujo nome começa com o código do jogo. */
async function fetchGameFiles(gameId) {
  const files = [];
  let continueParams = {};
  do {
    const data = await apiGet({
      action: 'query',
      list: 'allimages',
      aiprefix: `${gameId.toUpperCase()} `,
      ailimit: '500',
      aiprop: 'mime',
      ...continueParams,
    });
    files.push(...data.query.allimages.filter((f) => f.mime.startsWith('image/')));
    continueParams = data.continue || null;
  } while (continueParams);
  return files;
}

/** Miniaturas de IMAGE_WIDTH px, em lotes de 50 títulos (limite da API). */
async function fetchThumbUrls(fileNames) {
  const thumbs = new Map();
  const titles = fileNames.map((name) => `File:${name.replaceAll('_', ' ')}`);
  for (let i = 0; i < titles.length; i += 50) {
    const data = await apiGet({
      action: 'query',
      prop: 'imageinfo',
      iiprop: 'url',
      iiurlwidth: String(IMAGE_WIDTH),
      titles: titles.slice(i, i + 50).join('|'),
    });
    for (const page of Object.values(data.query.pages)) {
      const info = page.imageinfo && page.imageinfo[0];
      if (info) thumbs.set(page.title.replace(/^File:/, ''), info.thumburl);
    }
  }
  return thumbs;
}

/** Preenche car.imageUrl com a miniatura do arquivo correspondente, ou deixa null. */
async function attachImages(gameId, cars) {
  const files = await fetchGameFiles(gameId);
  const matches = matchCarImages(gameId, cars, files);
  const thumbs = await fetchThumbUrls([...new Set(matches.values())]);
  for (const car of cars) {
    const fileName = matches.get(car.id);
    car.imageUrl = fileName ? thumbs.get(fileName.replaceAll('_', ' ')) || null : null;
  }
  return cars.filter((car) => car.imageUrl).length;
}

async function main() {
  const requested = process.argv.slice(2);
  const gameIds = requested.length ? requested : Object.keys(GAMES);
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  for (const gameId of gameIds) {
    const game = GAMES[gameId];
    if (!game) throw new Error(`Jogo desconhecido: ${gameId}`);

    const wikitext = await fetchWikitext(game.title);
    const cars = parseCarsFromWikitext(wikitext, gameId);
    const withImage = await attachImages(gameId, cars);
    const output = {
      gameId,
      source: `https://forza.fandom.com/wiki/${game.title.replace(/ /g, '_')}`,
      carCount: cars.length,
      cars,
    };
    fs.writeFileSync(path.join(OUTPUT_DIR, `${gameId}.json`), JSON.stringify(output, null, 2) + '\n');
    console.log(`${gameId}: ${cars.length} carros, ${withImage} com imagem`);
  }
}

module.exports = {
  parseCarsFromWikitext,
  parseCarLine,
  splitTemplate,
  classFromPi,
  splitMakeModel,
  matchCarImages,
  normalizeName,
};

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
