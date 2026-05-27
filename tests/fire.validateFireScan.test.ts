import test from 'node:test';
import assert from 'node:assert/strict';

import type { FireStation } from '../src/services/fire.service';
import { validateFireScan } from '../src/features/fire/validateFireScan';

const station = {
  id: 2,
  code: 'ST-RB02',
  nome: 'Ponte',
  descricao: null,
  lat: null,
  lng: null,
  gps_radius_m: 0,
  exige_foto_prova: 1,
  sort_order: 1,
  ex_order: 1,
} satisfies FireStation;

test('validateFireScan blocks scans when the exercise is no longer active', () => {
  assert.match(
    validateFireScan({
      exercicioStatus: 'encerrado',
      squadStatus: 'em_deslocamento',
      expectedStation: station,
      scannedStationCode: 'ST-RB02',
    }) ?? '',
    /não está mais ativo/i,
  );
});

test('validateFireScan blocks scans after the squad finishes the route', () => {
  assert.match(
    validateFireScan({
      exercicioStatus: 'ativo',
      squadStatus: 'finalizado',
      expectedStation: null,
      scannedStationCode: 'ST-RB02',
    }) ?? '',
    /já foi concluída/i,
  );
});

test('validateFireScan blocks scans for stations outside the assigned sequence', () => {
  assert.match(
    validateFireScan({
      exercicioStatus: 'ativo',
      squadStatus: 'em_deslocamento',
      expectedStation: station,
      scannedStationCode: 'ST-RB03',
    }) ?? '',
    /próxima estação/i,
  );
});

test('validateFireScan accepts only the expected station code', () => {
  assert.equal(
    validateFireScan({
      exercicioStatus: 'ativo',
      squadStatus: 'em_deslocamento',
      expectedStation: station,
      scannedStationCode: 'ST-RB02',
    }),
    null,
  );
});

test('validateFireScan blocks a new scan while the station proof is pending', () => {
  assert.match(
    validateFireScan({
      exercicioStatus: 'ativo',
      squadStatus: 'em_estacao',
      expectedStation: station,
      scannedStationCode: 'ST-RB02',
    }) ?? '',
    /foto de comprovação/i,
  );
});
