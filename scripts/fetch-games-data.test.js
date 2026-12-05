const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCarLine, classFromPi } = require('./fetch-games-data.js');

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

test('FH3 image param is kept and links with text are unwrapped', () => {
  const car = parseCarLine(
    '{{CarListFH3|2010|[[Abarth 500 Esseesse|Abarth 500]]|563|S2|image=Abarth 500.jpg|1|2}}',
    'fh3',
  );
  assert.equal(car.fullName, 'Abarth 500 Esseesse');
  assert.match(car.imageUrl, /Special:FilePath\/Abarth%20500\.jpg$/);
});

test('class thresholds follow PI bands', () => {
  assert.equal(classFromPi(399), 'D');
  assert.equal(classFromPi(400), 'C');
  assert.equal(classFromPi(799), 'S1');
  assert.equal(classFromPi(800), 'S2');
  assert.equal(classFromPi(900), 'X');
});
