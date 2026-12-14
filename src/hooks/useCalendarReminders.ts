import { useEffect, useState } from 'react';
import type { CalendarReminder } from '../types/nutrition';
import { getTodayISO } from '../utils/calculations';

async function dispatchPhoneNotification(title: string, body: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/logo-192.png',
          badge: '/logo-192.png',
          vibrate: [200, 100, 200],
          tag: `nutrimint-reminder-${Date.now()}`,
        } as NotificationOptions);
        return;
      }
    }
  } catch {
    // Fallback to standard Notification API
  }

  new Notification(title, {
    body,
    icon: '/logo-192.png',
  });
}

export function useCalendarReminders(
  reminders: CalendarReminder[],
  onMarkNotified: (id: string) => void
) {
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'denied'
  );

  const isSupported = typeof window !== 'undefined' && 'Notification' in window;

  const requestPermission = async (): Promise<boolean> => {
    if (!isSupported) return false;
    const res = await Notification.requestPermission();
    setPermission(res);
    return res === 'granted';
  };

  const sendTestNotification = async () => {
    const granted = permission === 'granted' ? true : await requestPermission();
    if (!granted) return false;
    await dispatchPhoneNotification(
      'Quản lý dinh dưỡng — Thử nhắc việc 🔔',
      'Thông báo điện thoại đã sẵn sàng! Bạn sẽ nhận nhắc việc đúng giờ đã hẹn.'
    );
    return true;
  };

  useEffect(() => {
    if (permission !== 'granted') return;

    const checkDueReminders = () => {
      const now = new Date();
      const todayISO = getTodayISO();
      const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;

      for (const item of reminders) {
        if (
          item.notifyEnabled &&
          !item.completed &&
          !item.notifiedAt &&
          item.date === todayISO &&
          currentHHMM >= item.time
        ) {
          onMarkNotified(item.id);
          dispatchPhoneNotification(
            `Nhắc việc (${item.time}) — Quản lý dinh dưỡng`,
            item.note ? `${item.title}\n${item.note}` : item.title
          );
        }
      }
    };

    checkDueReminders();
    const timer = window.setInterval(checkDueReminders, 20 * 1000);
    return () => window.clearInterval(timer);
  }, [reminders, permission, onMarkNotified]);

  return {
    permission,
    isSupported,
    requestPermission,
    sendTestNotification,
  };
}
