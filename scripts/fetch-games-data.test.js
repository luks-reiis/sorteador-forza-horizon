const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCarLine, classFromPi, matchCarImages } = require('./fetch-games-data.js');
const { carSlug, applyCreditsAndReuse } = require('./fetch-labsgg-car-images.js');

test('car slug ignores the "(year)" suffix used in some model names', () => {
  assert.equal(carSlug({ year: 2013, make: 'Audi', model: 'RS 4 Avant (2013)' }), carSlug({ year: 2013, make: 'Audi', model: 'RS 4 Avant' }));
});

test('image is reused across games for the same year, make and model', () => {
  const car = (overrides) => ({ id: 'x', year: 2010, make: 'Abarth', model: '500', imageUrl: null, imageCredit: null, imagePage: null, ...overrides });
  const games = [
    { file: 'fh1.json', data: { cars: [car({ id: 'fh1-a', imageUrl: 'https://img/a.png', imageCredit: 'ForzaLabs (x)', imagePage: 'https://page/a' })] } },
    { file: 'fh2.json', data: { cars: [car({ id: 'fh2-a' }), car({ id: 'fh2-b', year: 2011 })] } },
  ];
  const changed = applyCreditsAndReuse(games);
  assert.deepEqual([...changed].sort(), ['fh2.json']);
  assert.equal(games[1].data.cars[0].imageUrl, 'https://img/a.png');
  assert.equal(games[1].data.cars[0].imagePage, 'https://page/a');
  assert.equal(games[1].data.cars[1].imageUrl, 'https://img/a.png');
});

test('same-model image from another year is used, preferring the closest year', () => {
  const car = (overrides) => ({ id: 'x', year: 2010, make: 'Audi', model: 'R8', imageUrl: null, imageCredit: null, imagePage: null, ...overrides });
  const games = [
    { file: 'fh1.json', data: { cars: [car({ id: 'a', year: 2007, imageUrl: 'https://img/2007' }), car({ id: 'b', year: 2012, imageUrl: 'https://img/2012' })] } },
    { file: 'fh2.json', data: { cars: [car({ id: 'c', year: 2010 })] } },
  ];
  applyCreditsAndReuse(games);
  assert.equal(games[1].data.cars[0].imageUrl, 'https://img/2012');
});

test('FH4 named args do not shift positional fields', () => {
  const car = parseCarLine(
    '{{CarListStatsFH4|l|AR P3|1934|[[Alfa Romeo P3]]|purchase|other=Edinburgh Castle|10,000,000|6.6|5.0|5.6|7.1|4.9|626}}',
    'fh4',
  );
  assert.equal(car.fullName, 'Alfa Romeo P3');
  assert.equal(car.year, 1934);
  assert.equal(car.pi, 626);
  assert.equal(car.price, 10000000);
  assert.equal(car.acquisition, 'purchase');
});

test('FH5 nowiki pipe stays inside the name', () => {
  const car = parseCarLine(
    '{{CarListStatsFH5|Extreme E 55 ACCIONA Sainz XE Team|Extreme E #55 ACCIONA <nowiki>|</nowiki> Sainz XE Team|2022|r|700,000|htf|4.6|5.4|6.9|7.6|5.3|10|748|fra}}',
    'fh5',
  );
  assert.equal(car.fullName, 'Extreme E #55 ACCIONA | Sainz XE Team');
  assert.equal(car.year, 2022);
  assert.equal(car.pi, 748);
});

test('wikitext image param is ignored; links with text are unwrapped', () => {
  const car = parseCarLine(
    '{{CarListFH3|2010|[[Abarth 500 Esseesse|Abarth 500]]|563|S2|image=Abarth 500.jpg|1|2}}',
    'fh3',
  );
  assert.equal(car.fullName, 'Abarth 500 Esseesse');
  assert.equal(car.imageUrl, null);
});

test('image match uses the exact game-prefixed file, then the Front view', () => {
  const cars = [
    { id: 'a', fullName: 'Abarth 124 Spider' },
    { id: 'b', fullName: 'Abarth 695 Biposto' },
  ];
  const files = [
    { name: 'FH6_Abarth_124_Spider.png' },
    { name: 'FH6_Abarth_695_Biposto_Front.jpg' },
    { name: 'FH5_Abarth_124_Spider.png' },
  ];
  const matches = matchCarImages('fh6', cars, files);
  assert.equal(matches.get('a'), 'FH6_Abarth_124_Spider.png');
  assert.equal(matches.get('b'), 'FH6_Abarth_695_Biposto_Front.jpg');
});

test('image match skips duplicate car names and ambiguous files', () => {
  const cars = [
    { id: 'x1', fullName: 'Audi RS 6' },
    { id: 'x2', fullName: 'Audi RS 6' },
    { id: 'y', fullName: 'Audi RS 4' },
  ];
  const files = [{ name: 'FH6_Audi_RS_4.png' }, { name: 'FH6_Audi_RS_4.jpg' }];
  assert.equal(matchCarImages('fh6', cars, files).size, 0);
});

test('class thresholds follow PI bands', () => {
  assert.equal(classFromPi(399), 'D');
  assert.equal(classFromPi(400), 'C');
  assert.equal(classFromPi(799), 'S1');
  assert.equal(classFromPi(800), 'S2');
  assert.equal(classFromPi(900), 'X');
});
