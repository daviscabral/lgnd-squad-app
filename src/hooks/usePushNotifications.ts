import { useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import type { Subscription } from 'expo-notifications';
import { useAuthStore } from '@/store/auth.store';
import { meService } from '@/services/me.service';
import { registerForPushNotifications } from '@/services/notifications.service';

export function usePushNotifications() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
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

    notificationListener.current = Notifications.addNotificationReceivedListener(
      (_notification) => {
        // Foreground notifications are shown automatically via setNotificationHandler.
        // Invalidate React Query caches so the UI refreshes with new data.
      },
    );

    responseListener.current = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data as Record<string, unknown>;
        // Future: navigate to the relevant screen based on data.type
        void data;
      },
    );

    return () => {
      active = false;
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, [isAuthenticated]);
}
