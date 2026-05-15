import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';

import { meService } from '@/services/me.service';
import { useAuthStore } from '@/store/auth.store';

interface UseParticipantProfileOptions {
  withQrCode?: boolean;
}

function sameUserSnapshot(current: string | null, next: string): boolean {
  return current === next;
}

export function useParticipantProfile(options: UseParticipantProfileOptions = {}) {
  const { withQrCode = false } = options;
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);

  const profileQuery = useQuery({
    queryKey: ['me', 'profile'],
    queryFn: meService.me,
    staleTime: 60_000,
  });

  const qrCodeQuery = useQuery({
    queryKey: ['me', 'qrcode'],
    queryFn: meService.qrcode,
    staleTime: Infinity,
    enabled: withQrCode,
  });

  useEffect(() => {
    if (!profileQuery.data) return;

    const currentSnapshot = user ? JSON.stringify(user) : null;
    const nextSnapshot = JSON.stringify(profileQuery.data);

    if (!sameUserSnapshot(currentSnapshot, nextSnapshot)) {
      void setUser(profileQuery.data);
    }
  }, [profileQuery.data, setUser, user]);

  return {
    participant: profileQuery.data ?? user ?? null,
    participantQuery: profileQuery,
    qrCode: qrCodeQuery.data ?? null,
    qrCodeQuery,
    refreshProfile: async () => {
      await profileQuery.refetch();
      if (withQrCode) {
        await qrCodeQuery.refetch();
      }
    },
  };
}
