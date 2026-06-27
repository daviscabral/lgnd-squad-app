import { useAuthStore } from '@/store/auth.store';
import { getDeviceTimezone } from '@/utils/date';

export function useUserTimezone(): string {
  const { user } = useAuthStore();

  return user?.timezone ?? getDeviceTimezone();
}
