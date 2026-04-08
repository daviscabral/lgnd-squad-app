import type { FirePassage, FireStation } from '@/services/fire.service';

export function getNextStation(
  stations: FireStation[],
  passages: FirePassage[],
  openPassage: FirePassage | null,
): FireStation | null {
  if (openPassage) {
    return stations.find((station) => station.id === openPassage.station_id) ?? null;
  }

  const visitedIds = new Set(
    passages
      .filter((passage) => passage.closed_at !== null)
      .map((passage) => passage.station_id),
  );

  return stations.find((station) => !visitedIds.has(station.id)) ?? null;
}
