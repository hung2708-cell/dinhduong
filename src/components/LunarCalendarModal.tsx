import { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { CalendarReminder } from '../types/nutrition';
import { convertSolarToLunar } from '../utils/lunarCalendar';
import { formatDateISO } from '../utils/calculations';

interface LunarCalendarModalProps {
  isOpen: boolean;
  initialDateISO: string;
  todayISO: string;
  reminders: CalendarReminder[];
  notificationPermission: NotificationPermission;
  isNotificationSupported: boolean;
  onRequestNotification: () => Promise<boolean>;
  onTestNotification: () => Promise<boolean>;
  onAddReminder: (input: Omit<CalendarReminder, 'id' | 'completed' | 'createdAt'>) => void;
  onToggleReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onClose: () => void;
  onSelectDate: (iso: string) => void;
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export function LunarCalendarModal({
  isOpen,
  initialDateISO,
  todayISO,
  reminders,
  notificationPermission,
  isNotificationSupported,
  onRequestNotification,
  onTestNotification,
  onAddReminder,
  onToggleReminder,
  onDeleteReminder,
  onClose,
  onSelectDate,
}: LunarCalendarModalProps) {
  const [focusedDate, setFocusedDate] = useState(initialDateISO);
  const [viewMonth, setViewMonth] = useState(() => {
    const [y, m] = initialDateISO.split('-').map(Number);
    return { year: y, month: m }; // month 1..12
  });

  const [titleInput, setTitleInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [timeInput, setTimeInput] = useState('08:00');
  const [notifyEnabled, setNotifyEnabled] = useState(true);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewMonth.year, viewMonth.month - 1, 1);
    const daysInMonth = new Date(viewMonth.year, viewMonth.month, 0).getDate();
    // Convert JS getDay (0=Sun..6=Sat) to Monday-first index (0=Mon..6=Sun)
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: { iso: string; day: number; lunar: ReturnType<typeof convertSolarToLunar> }[] = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ iso: '', day: 0, lunar: null as unknown as ReturnType<typeof convertSolarToLunar> });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = formatDateISO(new Date(viewMonth.year, viewMonth.month - 1, d));
      cells.push({ iso, day: d, lunar: convertSolarToLunar(iso) });
    }
    return cells;
  }, [viewMonth]);

  if (!isOpen) return null;

  const focusedLunar = convertSolarToLunar(focusedDate);
  const [fy, fm, fd] = focusedDate.split('-');
  const dayReminders = reminders.filter((r) => r.date === focusedDate);

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleInput.trim()) return;
    if (notifyEnabled && isNotificationSupported && notificationPermission === 'default') {
      await onRequestNotification();
    }
    onAddReminder({
      date: focusedDate,
      time: timeInput || '08:00',
      title: titleInput.trim(),
      note: noteInput.trim() || undefined,
      notifyEnabled,
    });
    setTitleInput('');
    setNoteInput('');
  };

  const changeMonth = (delta: number) => {
    setViewMonth((prev) => {
      let m = prev.month + delta;
      let y = prev.year;
      if (m < 1) {
        m = 12;
        y -= 1;
      } else if (m > 12) {
        m = 1;
        y += 1;
      }
      return { year: y, month: m };
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-sm p-0 sm:p-4">
      <div className="glass-card w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 max-h-[92vh] overflow-y-auto space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-800">
                Lịch Âm - Dương Vạn Niên
              </h2>
              <p className="text-[11px] text-slate-500">
                Tra cứu ngày Hoàng Đạo / Hắc Đạo & Mùng 1 / Rằm
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Month Switcher */}
        <div className="flex items-center justify-between rounded-2xl bg-white/90 border border-slate-200 px-3 py-2">
          <button
            type="button"
            onClick={() => changeMonth(-1)}
            className="rounded-xl p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm font-extrabold text-slate-800">
            Tháng {String(viewMonth.month).padStart(2, '0')} / {viewMonth.year}
          </span>
          <button
            type="button"
            onClick={() => changeMonth(1)}
            className="rounded-xl p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Legend */}
        <div className="flex items-center justify-center gap-4 text-[10px] font-semibold text-slate-600">
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> Hoàng Đạo (Tốt)
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-amber-400" /> Hắc Đạo (Xấu)
          </span>
          <span className="flex items-center gap-1 text-rose-600">
            🪷 Mùng 1 / Rằm
          </span>
          <span className="flex items-center gap-1 text-sky-600">
            <span className="h-2 w-2 rounded-full bg-sky-500" /> Có nhắc việc
          </span>
        </div>

        {/* Calendar Grid */}
        <div>
          <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
            {WEEKDAYS.map((w) => (
              <span key={w} className="text-[11px] font-bold text-slate-400">
                {w}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell, idx) => {
              if (!cell.iso) {
                return <div key={`empty-${idx}`} className="h-12" />;
              }
              const isSelected = cell.iso === focusedDate;
              const isToday = cell.iso === todayISO;
              const isSpecialLunar = cell.lunar.isMung1 || cell.lunar.isRam;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setFocusedDate(cell.iso)}
                  className={`relative flex h-12 flex-col items-center justify-center rounded-2xl border transition ${
                    isSelected
                      ? 'bg-emerald-500 text-white border-emerald-500 shadow-sm'
                      : isToday
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                      : 'bg-white/85 text-slate-800 border-slate-100 hover:border-emerald-300'
                  }`}
                >
                  <span className="text-xs font-extrabold leading-none">{cell.day}</span>
                  <span
                    className={`mt-1 text-[9px] font-semibold leading-none ${
                      isSelected
                        ? 'text-emerald-100'
                        : isSpecialLunar
                        ? 'text-rose-600 font-extrabold'
                        : 'text-slate-400'
                    }`}
                  >
                    {cell.lunar.isMung1
                      ? `1/${cell.lunar.month}`
                      : cell.lunar.day}
                  </span>
                  <span
                    className={`absolute top-1 right-1 h-1.5 w-1.5 rounded-full ${
                      cell.lunar.isHoangDao ? 'bg-emerald-500' : 'bg-amber-400'
                    } ${isSelected ? 'ring-1 ring-white' : ''}`}
                  />
                  {reminders.some((r) => r.date === cell.iso && !r.completed) && (
                    <span
                      className={`absolute top-1 left-1 h-1.5 w-1.5 rounded-full ${
                        isSelected ? 'bg-white' : 'bg-sky-500'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Details */}
        <div className="rounded-3xl bg-white/90 border border-emerald-100 p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-slate-500">
                Dương lịch: {fd}/{fm}/{fy} • Âm lịch: {focusedLunar.formattedShort}
              </p>
              <h3 className="text-base font-extrabold text-slate-800 mt-0.5">
                {focusedLunar.canChiDay} {focusedLunar.isVegetarianDay ? '🪷' : ''}
              </h3>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold border shrink-0 ${
                focusedLunar.isHoangDao
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              {focusedLunar.isHoangDao ? 'Hoàng Đạo (Tốt)' : 'Hắc Đạo (Xấu)'} • {focusedLunar.starName}
            </span>
          </div>

          <div className="text-[11px] text-slate-600 flex items-start gap-1.5">
            <Clock className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              <strong>Giờ Hoàng Đạo:</strong> {focusedLunar.gioHoangDao}
            </span>
          </div>

          <div className="rounded-2xl bg-emerald-50/70 p-2.5 text-[11px] text-emerald-900 space-y-1">
            <p className="flex items-start gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>Nên làm:</strong> {focusedLunar.shouldDo}
              </span>
            </p>
            <p className="text-slate-600 pl-5">
              <strong>Nên tránh:</strong> {focusedLunar.shouldAvoid}
            </p>
          </div>

          {focusedDate <= todayISO && (
            <button
              type="button"
              onClick={() => {
                onSelectDate(focusedDate);
                onClose();
              }}
              className="w-full rounded-2xl bg-gradient-to-r from-[#34D399] to-[#10B981] py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95"
            >
              Xem nhật ký dinh dưỡng ngày {fd}/{fm}
            </button>
          )}
        </div>

        {/* Notes & Reminders Section for Selected Day */}
        <div className="rounded-3xl bg-white/90 border border-sky-100 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-800">
                Ghi chú & Nhắc việc ngày {fd}/{fm}
              </h3>
              <p className="text-[10px] text-slate-500">
                {!isNotificationSupported
                  ? 'Trình duyệt không hỗ trợ thông báo đẩy'
                  : notificationPermission === 'granted'
                  ? 'Thông báo điện thoại: Đang bật ✓'
                  : notificationPermission === 'denied'
                  ? 'Thông báo đang bị chặn trong cài đặt trình duyệt'
                  : 'Bấm Bật thông báo để nhận nhắc việc trên điện thoại'}
              </p>
            </div>
            {isNotificationSupported &&
              (notificationPermission === 'granted' ? (
                <button
                  type="button"
                  onClick={onTestNotification}
                  className="rounded-xl bg-sky-50 border border-sky-200 px-2.5 py-1.5 text-[10px] font-bold text-sky-700 hover:bg-sky-100 shrink-0"
                >
                  🔔 Thử báo
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onRequestNotification}
                  className="rounded-xl bg-sky-500 px-2.5 py-1.5 text-[10px] font-bold text-white hover:bg-sky-600 shrink-0"
                >
                  🔔 Bật thông báo
                </button>
              ))}
          </div>

          <form onSubmit={handleCreateReminder} className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="Việc cần làm (vd: Uống vitamin, Đi chợ...)"
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs outline-none focus:border-sky-500 focus:bg-white"
              />
              <input
                type="time"
                value={timeInput}
                onChange={(e) => setTimeInput(e.target.value)}
                className="w-24 rounded-xl border border-slate-200 bg-slate-50/80 px-2 py-2 text-xs font-bold text-slate-700 outline-none focus:border-sky-500 focus:bg-white"
              />
            </div>

            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Ghi chú thêm (tùy chọn)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-xs outline-none focus:border-sky-500 focus:bg-white"
            />

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyEnabled}
                  onChange={(e) => setNotifyEnabled(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600"
                />
                Nhắc bằng thông báo điện thoại
              </label>
              <button
                type="submit"
                className="flex items-center gap-1 rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-sky-600"
              >
                <Plus className="h-3.5 w-3.5" />
                Lưu nhắc việc
              </button>
            </div>
          </form>

          {dayReminders.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              {dayReminders.map((rem) => (
                <div
                  key={rem.id}
                  className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2 ${
                    rem.completed
                      ? 'bg-slate-50 border-slate-100 opacity-65'
                      : 'bg-sky-50/50 border-sky-100'
                  }`}
                >
                  <label className="flex items-start gap-2 min-w-0 flex-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rem.completed}
                      onChange={() => onToggleReminder(rem.id)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600"
                    />
                    <div className="min-w-0">
                      <p
                        className={`text-xs font-bold truncate ${
                          rem.completed ? 'line-through text-slate-400' : 'text-slate-800'
                        }`}
                      >
                        {rem.title}
                      </p>
                      {rem.note && (
                        <p className="text-[10px] text-slate-500 truncate">{rem.note}</p>
                      )}
                      <p className="flex items-center gap-1 text-[10px] font-semibold text-sky-700 mt-0.5">
                        {rem.notifyEnabled ? (
                          <Bell className="h-3 w-3" />
                        ) : (
                          <BellOff className="h-3 w-3 text-slate-400" />
                        )}
                        <span>{rem.time}</span>
                      </p>
                    </div>
                  </label>
                  <button
                    type="button"
                    onClick={() => onDeleteReminder(rem.id)}
                    className="rounded-xl p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
