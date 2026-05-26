import type { FireExercicio, FireSquad, FireStation } from '@/services/fire.service';

interface ValidateFireScanParams {
  exercicioStatus: FireExercicio['status'];
  squadStatus: FireSquad['status'];
  expectedStation: FireStation | null;
  scannedStationCode: string;
}

export function validateFireScan({
  exercicioStatus,
  squadStatus,
  expectedStation,
  scannedStationCode,
}: ValidateFireScanParams): string | null {
  if (exercicioStatus !== 'ativo') {
    return 'O exercício FIRE não está mais ativo. Não é possível escanear novas estações.';
  }

  if (squadStatus === 'em_estacao') {
    return 'Esta estação ainda aguarda a foto de comprovação. Envie a prova antes de liberar a próxima estação.';
  }

  if (squadStatus === 'finalizado' || !expectedStation) {
    return 'Sua missão já foi concluída. Não é possível escanear novas estações.';
  }

  if (expectedStation.code !== scannedStationCode) {
    return `Este QR não pertence à sua próxima estação. Escaneie apenas ${expectedStation.nome} (${expectedStation.code}).`;
  }

  return null;
}
