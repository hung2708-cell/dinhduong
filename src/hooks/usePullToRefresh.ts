import { useEffect, useRef, useState } from 'react';

const TRIGGER_THRESHOLD = 68;
const MAX_PULL = 100;

export function usePullToRefresh() {
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const startYRef = useRef<number | null>(null);
  const pullDistanceRef = useRef(0);

  useEffect(() => {
    const onTouchStart = (e: TouchEvent) => {
      if (window.scrollY <= 0 && !isRefreshing && e.touches.length === 1) {
        startYRef.current = e.touches[0].clientY;
      } else {
        startYRef.current = null;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (startYRef.current === null || isRefreshing) return;
      if (window.scrollY > 0) {
        startYRef.current = null;
        pullDistanceRef.current = 0;
        setPullDistance(0);
        return;
      }

      const deltaY = e.touches[0].clientY - startYRef.current;
      if (deltaY > 8) {
        const damped = Math.min(MAX_PULL, Math.round(deltaY * 0.55));
        pullDistanceRef.current = damped;
        setPullDistance(damped);
      } else {
        pullDistanceRef.current = 0;
        setPullDistance(0);
      }
    };

    const onTouchEnd = async () => {
      if (startYRef.current === null) return;
      const dist = pullDistanceRef.current;
      startYRef.current = null;
      pullDistanceRef.current = 0;

      if (dist >= TRIGGER_THRESHOLD) {
        setIsRefreshing(true);
        setPullDistance(56);
        try {
          if ('serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.getRegistration();
            if (reg) await reg.update();
          }
        } catch {
          // Ignore SW update check failure
        }
        window.setTimeout(() => {
          window.location.reload();
        }, 350);
      } else {
        setPullDistance(0);
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [isRefreshing]);

  return {
    pullDistance,
    isRefreshing,
    isReadyToRelease: pullDistance >= TRIGGER_THRESHOLD,
  };
}
