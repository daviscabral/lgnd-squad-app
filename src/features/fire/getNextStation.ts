import type { FirePassage, FireStation } from '@/services/fire.service';

export function getNextStation(
  stations: FireStation[],
  passages: FirePassage[],
  openPassage: FirePassage | null,
): FireStation | null {
  const visitedIds = new Set(
    passages
      .filter((passage) => passage.closed_at !== null)
      .map((passage) => passage.station_id),
  );

  // Exclude the station currently open — it is already shown as "Estação atual"
  const currentId = openPassage?.station_id ?? null;

  return stations.find((station) => !visitedIds.has(station.id) && station.id !== currentId) ?? null;
}
