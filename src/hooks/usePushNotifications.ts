import { useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import type { Subscription } from 'expo-notifications';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/store/auth.store';
import { meService } from '@/services/me.service';
import { registerForPushNotifications } from '@/services/notifications.service';

export function usePushNotifications() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const queryClient = useQueryClient();
  const notificationListener = useRef<Subscription | null>(null);
  const responseListener = useRef<Subscription | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;

    let active = true;

    registerForPushNotifications().then((token) => {
      if (!active || !token) return;
      meService.registerPushToken(token).catch(() => {
        // silently ignore — token registration is best-effort
      });
    });

    const invalidateNotificationData = (data?: Record<string, unknown>) => {
      const type = String(data?.type ?? '');

      if (type.startsWith('fire')) {
        void queryClient.invalidateQueries({ queryKey: ['fire'] });
        return;
      }

      void queryClient.invalidateQueries({ queryKey: ['me'] });
    };

    notificationListener.current = Notifications.addNotificationReceivedListener(
      (notification) => {
        const data = notification.request.content.data as Record<string, unknown>;
        invalidateNotificationData(data);
      },
    );

    responseListener.current = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data as Record<string, unknown>;
        invalidateNotificationData(data);
      },
    );

    return () => {
      active = false;
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, [isAuthenticated, queryClient]);
}
