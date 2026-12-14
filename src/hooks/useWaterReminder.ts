import { useEffect, useState } from 'react';
import type { WaterReminderSettings } from '../types/nutrition';

export function useWaterReminder(
  settings: WaterReminderSettings,
  currentWaterMl: number,
  targetWaterMl: number,
  onUpdateSettings: (next: WaterReminderSettings) => void
) {
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'denied'
  );

  const isGoalReached = currentWaterMl >= targetWaterMl;

  const requestPermission = async (): Promise<boolean> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return false;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    return result === 'granted';
  };

  const sendTestNotification = () => {
    if (permission !== 'granted') return;
    new Notification('NutriMint — Nhắc uống nước 💧', {
      body: `Đã đến giờ bổ sung 250ml nước! Bạn đã uống ${currentWaterMl}/${targetWaterMl} ml hôm nay.`,
      icon: '/icon.svg',
    });
  };

  useEffect(() => {
    if (!settings.enabled || permission !== 'granted' || isGoalReached) {
      return;
    }

    const checkAndNotify = () => {
      const now = new Date();
      const hour = now.getHours();
      // Only remind between 07:00 and 21:00
      if (hour < 7 || hour >= 21) return;
      if (currentWaterMl >= targetWaterMl) return;

      const intervalMs = settings.intervalMinutes * 60 * 1000;
      const last = settings.lastNotifiedAt || 0;
      if (Date.now() - last >= intervalMs) {
        new Notification('NutriMint — Nhắc uống nước 💧', {
          body: `Hãy uống một cốc nước nhé! Tiến độ hôm nay: ${currentWaterMl}/${targetWaterMl} ml.`,
          icon: '/icon.svg',
        });
        onUpdateSettings({ ...settings, lastNotifiedAt: Date.now() });
      }
    };

    const timer = window.setInterval(checkAndNotify, 60 * 1000);
    return () => window.clearInterval(timer);
  }, [settings, permission, isGoalReached, currentWaterMl, targetWaterMl, onUpdateSettings]);

  return {
    permission,
    isSupported: typeof window !== 'undefined' && 'Notification' in window,
    isGoalReached,
    requestPermission,
    sendTestNotification,
  };
}
