import { useEffect } from 'react';
import { getAppIcon, setAppIcon } from 'expo-dynamic-app-icon';

import { Evento, useEventoStore } from '@/store/evento.store';

const FIRE_EVENT_TYPE = 'fire';
const FIRE_005_EVENT_NUMBER = 5;
const FIRE_005_ICON_NAME = 'fire005';
const DEFAULT_ICON_NAME = 'default';

// Extrai o número do exercício a partir do nome do evento (ex: "FIRE 005" -> 5),
// já que o backend não expõe um código estruturado para o evento FIRE.
function extractEventNumber(nome: string): number | null {
  const match = nome.match(/\d+/);
  const hasNoNumber = match === null;

  if (hasNoNumber) {
    return null;
  }

  const retval = Number(match[0]);

  return retval;
}

function resolveIconName(evento: Evento | null): string {
  const isFireEvent = evento?.tipo === FIRE_EVENT_TYPE;

  if (!isFireEvent) {
    return DEFAULT_ICON_NAME;
  }

  const eventNumber = extractEventNumber(evento.nome);
  const isFire005 = eventNumber === FIRE_005_EVENT_NUMBER;

  const retval = isFire005 ? FIRE_005_ICON_NAME : DEFAULT_ICON_NAME;

  return retval;
}

// Troca o ícone do app pra edição do FIRE ativa, sem precisar de novo build/deploy --
// os ícones em si já vêm empacotados no binário (plugin expo-dynamic-app-icon em app.json),
// só a seleção entre eles acontece em runtime.
export function useDynamicAppIcon(): void {
  const eventoAtivo = useEventoStore((state) => state.eventoAtivo);

  useEffect(() => {
    const targetIconName = resolveIconName(eventoAtivo);
    const currentIconName = getAppIcon();
    const iconAlreadyCorrect = currentIconName === targetIconName;

    if (iconAlreadyCorrect) {
      return;
    }

    setAppIcon(targetIconName);
  }, [eventoAtivo]);
}
