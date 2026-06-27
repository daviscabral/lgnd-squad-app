import test from 'node:test';
import assert from 'node:assert/strict';

import { extractStationCode } from '../src/features/fire/extractStationCode';

test('extractStationCode accepts raw station code', () => {
  assert.equal(extractStationCode('ST-RB01'), 'ST-RB01');
  assert.equal(extractStationCode('st-rb01'), 'ST-RB01');
  assert.equal(extractStationCode('EST-020'), 'EST-020');
});

test('extractStationCode accepts station query param in URL', () => {
  assert.equal(
    extractStationCode('https://legendarios.app/fire?station=st-rb02'),
    'ST-RB02',
  );
  assert.equal(
    extractStationCode('https://legendarios.app/fire?station=EST-021'),
    'EST-021',
  );
});

test('extractStationCode accepts embedded station code in arbitrary payload', () => {
  assert.equal(
    extractStationCode('FIRE://scan/mission/RIO?foo=1;station=bad;payload=ST-RB03'),
    'ST-RB03',
  );
  assert.equal(
    extractStationCode('FIRE://scan/mission/RIO?foo=1;payload=EST-022'),
    'EST-022',
  );
});

test('extractStationCode rejects payloads without station code', () => {
  assert.equal(extractStationCode('https://legendarios.app/fire?foo=bar'), '');
  assert.equal(extractStationCode(''), '');
});
