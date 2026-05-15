import { useCallback, useRef, useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

type UseScrollEndRefreshOptions = {
  enabled?: boolean;
  threshold?: number;
  onRefresh: () => Promise<unknown> | unknown;
};

export function useScrollEndRefresh({
  enabled = true,
  threshold = 24,
  onRefresh,
}: UseScrollEndRefreshOptions) {
  const isRefreshingRef = useRef(false);
  const reachedBottomRef = useRef(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const onScroll = useCallback(async (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!enabled) {
      reachedBottomRef.current = false;
      return;
    }

    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const distanceFromBottom = contentSize.height - (contentOffset.y + layoutMeasurement.height);
    const isAtBottom = distanceFromBottom <= threshold;

    if (!isAtBottom) {
      reachedBottomRef.current = false;
      return;
    }

    if (reachedBottomRef.current || isRefreshingRef.current) {
      return;
    }

    reachedBottomRef.current = true;
    isRefreshingRef.current = true;
    setIsRefreshing(true);

    try {
      await onRefresh();
    } finally {
      isRefreshingRef.current = false;
      setIsRefreshing(false);
    }
  }, [enabled, onRefresh, threshold]);

  return {
    isRefreshing,
    onScroll,
    scrollEventThrottle: 16 as const,
  };
}
