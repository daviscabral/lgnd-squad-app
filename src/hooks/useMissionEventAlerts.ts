import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';

import { meService } from '@/services/me.service';
import type { Evento } from '@/store/evento.store';

export interface MissionEventAlert {
  eventId: number;
  eventName: string;
  unreadCount: number;
  hasAlert: boolean;
  label: string | null;
}

interface UseMissionEventAlertsParams {
  events: Evento[];
  selectedEventId: number | null;
  enabled?: boolean;
}

export function useMissionEventAlerts({
  events,
  selectedEventId,
  enabled = true,
}: UseMissionEventAlertsParams) {
  const missionAlertQueries = useQueries({
    queries: events.map((event) => ({
      queryKey: ['me', 'mission-alerts', event.id],
      queryFn: async () => {
        const [notifications, missions] = await Promise.all([
          meService.notificacoes(event.id),
          meService.missoes(event.id),
        ]);

        return {
          unreadCount: (notifications.unread_count ?? 0) + (missions.unread_count ?? 0),
        };
      },
      enabled,
      staleTime: 15_000,
      refetchInterval: 30_000,
    })),
  });

  const alerts = useMemo<MissionEventAlert[]>(
    () => events.map((event, index) => {
      const unreadCount = missionAlertQueries[index]?.data?.unreadCount ?? 0;
      const hasAlert = unreadCount > 0;
      const label = unreadCount > 0 ? `${unreadCount}` : null;

      return {
        eventId: event.id,
        eventName: event.nome,
        unreadCount,
        hasAlert,
        label,
      };
    }),
    [events, missionAlertQueries],
  );

  const otherEventAlerts = alerts.filter(
    (alert) => alert.eventId !== selectedEventId && alert.hasAlert,
  );
  const totalUnreadCount = alerts.reduce((sum, alert) => sum + alert.unreadCount, 0);
  const badge = totalUnreadCount > 0 ? String(totalUnreadCount) : (otherEventAlerts.length > 0 ? '!' : undefined);

  return {
    alerts,
    otherEventAlerts,
    totalUnreadCount,
    badge,
    hasOtherEventAlert: otherEventAlerts.length > 0,
    isLoading: missionAlertQueries.some((query) => query.isLoading),
  };
}
