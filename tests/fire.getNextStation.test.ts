import test from 'node:test';
import assert from 'node:assert/strict';

import type { FirePassage, FireStation } from '../src/services/fire.service';
import { getNextStation } from '../src/features/fire/getNextStation';

const stations: FireStation[] = [
  { id: 1, code: 'ST-RB01', nome: 'Base', descricao: null, lat: null, lng: null, gps_radius_m: 0, exige_foto_prova: 1, sort_order: 0, ex_order: 0 },
  { id: 2, code: 'ST-RB02', nome: 'Ponte', descricao: null, lat: null, lng: null, gps_radius_m: 0, exige_foto_prova: 1, sort_order: 1, ex_order: 1 },
  { id: 3, code: 'ST-RB03', nome: 'Morro', descricao: null, lat: null, lng: null, gps_radius_m: 0, exige_foto_prova: 1, sort_order: 2, ex_order: 2 },
];

test('getNextStation returns next unvisited station, not the current open one', () => {
  // Squad is at station 1 (open passage). Station 1 should be excluded; next is station 2.
  const openPassage = {
    id: 10,
    squad_id: 9,
    station_id: 1,
    opened_at: '2026-04-08 10:00:00',
    closed_at: null,
    station_nome: 'Base',
    station_code: 'ST-RB01',
    gps_distance_m: null,
  } satisfies FirePassage;

  assert.equal(getNextStation(stations, [], openPassage)?.id, 2);
});

test('getNextStation returns first unvisited station in exercise order', () => {
  const passages: FirePassage[] = [
    {
      id: 1,
      squad_id: 9,
      station_id: 1,
      opened_at: '2026-04-08 09:00:00',
      closed_at: '2026-04-08 09:05:00',
      gps_distance_m: null,
    },
  ];

  assert.equal(getNextStation(stations, passages, null)?.id, 2);
});

test('getNextStation returns null when every station was completed', () => {
  const passages: FirePassage[] = [
    { id: 1, squad_id: 9, station_id: 1, opened_at: '2026-04-08 09:00:00', closed_at: '2026-04-08 09:05:00', gps_distance_m: null },
    { id: 2, squad_id: 9, station_id: 2, opened_at: '2026-04-08 09:10:00', closed_at: '2026-04-08 09:20:00', gps_distance_m: null },
    { id: 3, squad_id: 9, station_id: 3, opened_at: '2026-04-08 09:25:00', closed_at: '2026-04-08 09:30:00', gps_distance_m: null },
  ];

  assert.equal(getNextStation(stations, passages, null), null);
});

test('getNextStation returns null when at the last station with proof pending', () => {
  const passages: FirePassage[] = [
    { id: 1, squad_id: 9, station_id: 1, opened_at: '2026-04-08 09:00:00', closed_at: '2026-04-08 09:05:00', gps_distance_m: null },
    { id: 2, squad_id: 9, station_id: 2, opened_at: '2026-04-08 09:10:00', closed_at: '2026-04-08 09:20:00', gps_distance_m: null },
  ];
  const openPassage = {
    id: 3,
    squad_id: 9,
    station_id: 3,
    opened_at: '2026-04-08 09:25:00',
    closed_at: null,
    station_nome: 'Morro',
    station_code: 'ST-RB03',
    gps_distance_m: null,
  } satisfies FirePassage;

  assert.equal(getNextStation(stations, passages, openPassage), null);
});
