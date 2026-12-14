import { useState } from 'react';
import {
  Bell,
  BellOff,
  Calendar,
  CheckCircle2,
  Copy,
  Droplets,
  Dumbbell,
  Edit3,
  Flame,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BodyMetrics,
  CalendarReminder,
  CustomFood,
  CycleData,
  CycleStatus,
  DailyLog,
  ExerciseEntry,
  FastingState,
  FoodEntry,
  MealType,
  UserProfile,
  WatchHealthData,
  WaterReminderSettings,
} from '../types/nutrition';
import {
  ACTIVITY_PRESETS,
  calculateExerciseCalories,
  getYesterdayISO,
  MEAL_TYPE_LABELS,
} from '../utils/calculations';
import { convertSolarToLunar } from '../utils/lunarCalendar';
import { useWaterReminder } from '../hooks/useWaterReminder';
import type { WeatherInfo } from '../hooks/useWeather';
import { FastingWidget } from './FastingWidget';
import { AddFoodModal } from './AddFoodModal';
import { WeatherWidget } from './WeatherWidget';
import { CycleWidget } from './CycleWidget';
import { LunarCalendarModal } from './LunarCalendarModal';
import { SmartNutritionAdvisor } from './SmartNutritionAdvisor';
import { WatchHealthWidget } from './WatchHealthWidget';

interface HomeTabProps {
  profile: UserProfile;
  metrics: BodyMetrics;
  todayISO: string;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  selectedLog: DailyLog;
  apiKey: string;
  waterReminder: WaterReminderSettings;
  onUpdateWaterReminder: (next: WaterReminderSettings) => void;
  fastingState: FastingState;
  onUpdateFasting: (next: FastingState) => void;
  cycleData: CycleData;
  cycleStatus: CycleStatus | null;
  onUpdateCycle: (next: CycleData) => void;
  weather: WeatherInfo;
  customFoods: CustomFood[];
  reminders: CalendarReminder[];
  calendarNotification: {
    permission: NotificationPermission;
    isSupported: boolean;
    requestPermission: () => Promise<boolean>;
    sendTestNotification: () => Promise<boolean>;
  };
  onAddReminder: (input: Omit<CalendarReminder, 'id' | 'completed' | 'createdAt'>) => void;
  onToggleReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onSaveCustomFood: (food: Omit<CustomFood, 'id' | 'createdAt'>) => CustomFood;
  onDeleteCustomFood: (id: string) => void;
  onAddWater: (deltaMl: number) => void;
  onSaveWatchData: (data: WatchHealthData) => void;
  onAddExercise: (entry: Omit<ExerciseEntry, 'id' | 'createdAt'>) => void;
  onDeleteExercise: (id: string) => void;
  onAddFood: (entry: Omit<FoodEntry, 'id' | 'createdAt'>) => void;
  onUpdateFood: (id: string, patch: Partial<FoodEntry>) => void;
  onDeleteFood: (id: string) => void;
  onCopyMealsToToday: (fromDate: string, mealType?: MealType) => number;
  onOpenScanner: () => void;
}

export function HomeTab({
  profile,
  metrics,
  todayISO,
  selectedDate,
  onSelectDate,
  selectedLog,
  apiKey,
  waterReminder,
  onUpdateWaterReminder,
  fastingState,
  onUpdateFasting,
  cycleData,
  cycleStatus,
  onUpdateCycle,
  weather,
  customFoods,
  reminders,
  calendarNotification,
  onAddReminder,
  onToggleReminder,
  onDeleteReminder,
  onSaveCustomFood,
  onDeleteCustomFood,
  onAddWater,
  onSaveWatchData,
  onAddExercise,
  onDeleteExercise,
  onAddFood,
  onUpdateFood,
  onDeleteFood,
  onCopyMealsToToday,
  onOpenScanner,
}: HomeTabProps) {
  const [editingItem, setEditingItem] = useState<FoodEntry | null>(null);
  const [editPortion, setEditPortion] = useState('');
  const [editCalories, setEditCalories] = useState(0);
  const [editMultiplier, setEditMultiplier] = useState(1);

  const [addingMealType, setAddingMealType] = useState<MealType | null>(null);
  const [showLunarModal, setShowLunarModal] = useState(false);
  const [showExerciseModal, setShowExerciseModal] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState(ACTIVITY_PRESETS[0]);
  const [exerciseMinutes, setExerciseMinutes] = useState(45);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const yesterdayISO = getYesterdayISO();
  const isViewingToday = selectedDate === todayISO;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const totals = selectedLog.meals.reduce(
    (acc, item) => ({
      calories: acc.calories + item.calories,
      protein: acc.protein + item.protein,
      carbs: acc.carbs + item.carbs,
      fat: acc.fat + item.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const exercises = selectedLog.exercises || [];
  const exercisesBurned = exercises.reduce((sum, ex) => sum + ex.caloriesBurned, 0);
  const watchActiveCalories = selectedLog.watchData?.activeCalories || 0;
  const burnedCalories = exercisesBurned + watchActiveCalories;
  const effectiveTargetCalories = metrics.targetCalories + burnedCalories;

  const calPercent = Math.min(100, Math.round((totals.calories / effectiveTargetCalories) * 100));
  const remainingCal = effectiveTargetCalories - totals.calories;
  const effectiveTargetWaterMl = metrics.targetWaterMl + (weather.isHotWeather ? 300 : 0);
  const waterPercent = Math.min(
    100,
    Math.round((selectedLog.waterMl / effectiveTargetWaterMl) * 100)
  );

  const { permission, isSupported, isGoalReached, requestPermission, sendTestNotification } =
    useWaterReminder(
      waterReminder,
      selectedLog.waterMl,
      effectiveTargetWaterMl,
      onUpdateWaterReminder
    );

  const handleToggleNotification = async () => {
    if (!waterReminder.enabled) {
      const granted = permission === 'granted' ? true : await requestPermission();
      if (granted) {
        onUpdateWaterReminder({ ...waterReminder, enabled: true, lastNotifiedAt: Date.now() });
      }
    } else {
      onUpdateWaterReminder({ ...waterReminder, enabled: false });
    }
  };

  const openEditModal = (item: FoodEntry) => {
    setEditingItem(item);
    setEditPortion(item.portion);
    setEditCalories(item.calories);
    setEditMultiplier(1);
  };

  const handleSaveEdit = () => {
    if (!editingItem) return;
    const ratio = editMultiplier;
    const finalCalories =
      ratio !== 1 ? Math.round(editingItem.calories * ratio) : Math.max(0, editCalories);
    onUpdateFood(editingItem.id, {
      portion: ratio !== 1 ? `${editingItem.portion} (${ratio}x)` : editPortion,
      calories: finalCalories,
      protein: Math.round(editingItem.protein * ratio),
      carbs: Math.round(editingItem.carbs * ratio),
      fat: Math.round(editingItem.fat * ratio),
    });
    setEditingItem(null);
  };

  const handleCopyAllToToday = () => {
    const count = onCopyMealsToToday(selectedDate);
    if (count > 0) {
      showToast(`Đã sao chép ${count} món sang Hôm nay!`);
      onSelectDate(todayISO);
    } else {
      showToast('Ngày này chưa có món ăn nào để sao chép.');
    }
  };

  const handleCopyMealGroup = (mealType: MealType) => {
    const count = onCopyMealsToToday(selectedDate, mealType);
    if (count > 0) {
      showToast(`Đã sao chép ${count} món (${MEAL_TYPE_LABELS[mealType].label}) sang Hôm nay!`);
    } else {
      showToast(`${MEAL_TYPE_LABELS[mealType].label} chưa có món nào.`);
    }
  };

  // SVG Ring geometry
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (calPercent / 100) * circumference;

  const macroBars = [
    {
      label: 'Đạm (Protein)',
      current: totals.protein,
      target: metrics.targetProtein,
      barColor: 'bg-emerald-500',
      trackColor: 'bg-emerald-100',
    },
    {
      label: 'Tinh bột (Carbs)',
      current: totals.carbs,
      target: metrics.targetCarbs,
      barColor: 'bg-amber-400',
      trackColor: 'bg-amber-100',
    },
    {
      label: 'Chất béo (Fat)',
      current: totals.fat,
      target: metrics.targetFat,
      barColor: 'bg-rose-400',
      trackColor: 'bg-rose-100',
    },
  ];

  const mealTypes: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
  const formattedSelectedDate = new Date(`${selectedDate}T00:00:00`).toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
  });
  const lunarInfo = convertSolarToLunar(selectedDate);

  return (
    <div className="space-y-4 pb-28">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-4 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
          <div className="flex items-center gap-2 rounded-2xl bg-slate-900/90 px-4 py-2.5 text-xs font-bold text-white shadow-lg backdrop-blur-md">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Top Greeting */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-emerald-600">
            <span className="capitalize">{formattedSelectedDate}</span>
            <span>•</span>
            <button
              type="button"
              onClick={() => setShowLunarModal(true)}
              className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-500/20 transition"
              title="Mở lịch Âm-Dương cả tháng"
            >
              <span>{lunarInfo.formattedShort}</span>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  lunarInfo.isHoangDao ? 'bg-emerald-500' : 'bg-amber-400'
                }`}
              />
            </button>
            {lunarInfo.isVegetarianDay && (
              <button
                type="button"
                onClick={() => setShowLunarModal(true)}
                className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800"
              >
                🪷 {lunarInfo.specialLabel}
              </button>
            )}
          </div>
          <h1 className="text-2xl font-extrabold text-slate-800">
            Chào {profile.name || 'bạn'} 👋
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenScanner}
          className="rounded-2xl bg-emerald-500/12 px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-500/20 transition shrink-0"
        >
          📷 Quét món AI
        </button>
      </div>

      {/* Weather Widget */}
      <WeatherWidget weather={weather} />

      {/* Today's Calendar Reminders Quick Banner */}
      {(() => {
        const pending = reminders.filter((r) => r.date === selectedDate && !r.completed);
        if (pending.length === 0) return null;
        return (
          <button
            type="button"
            onClick={() => setShowLunarModal(true)}
            className="w-full glass-card rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2 border border-sky-200 bg-sky-50/70 text-left hover:bg-sky-50 transition"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Bell className="h-4 w-4 text-sky-600 shrink-0" />
              <span className="truncate text-xs font-bold text-sky-900">
                {pending.length} việc cần làm: {pending[0].title} ({pending[0].time})
              </span>
            </div>
            <span className="text-[11px] font-bold text-sky-600 shrink-0">Xem lịch →</span>
          </button>
        );
      })()}

      {/* Date Selector Bar (Hôm qua / Chọn lịch / Hôm nay) */}
      <div className="glass-card rounded-2xl p-1.5 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onSelectDate(yesterdayISO)}
          className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
            selectedDate === yesterdayISO
              ? 'bg-emerald-500 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100/70'
          }`}
        >
          Hôm qua
        </button>

        <label className="relative flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold text-slate-700 hover:bg-slate-100/70 cursor-pointer">
          <Calendar className="h-3.5 w-3.5 text-emerald-600" />
          <span className="truncate">
            {selectedDate !== todayISO && selectedDate !== yesterdayISO
              ? `${selectedDate.slice(5).split('-').reverse().join('/')} (${lunarInfo.day}/${lunarInfo.month} ÂL)`
              : `Lịch (${lunarInfo.day}/${lunarInfo.month} ÂL)`}
          </span>
          {lunarInfo.isVegetarianDay && <span>🪷</span>}
          <input
            type="date"
            max={todayISO}
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) onSelectDate(e.target.value);
            }}
            className="absolute inset-0 opacity-0 cursor-pointer"
          />
        </label>

        <button
          type="button"
          onClick={() => onSelectDate(todayISO)}
          className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
            isViewingToday
              ? 'bg-emerald-500 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100/70'
          }`}
        >
          Hôm nay
        </button>
      </div>

      {/* Copy Whole Day Banner when viewing a past date */}
      {!isViewingToday && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-emerald-500/15 to-teal-500/15 border border-emerald-200 px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-emerald-900">
              Đang xem thực đơn ngày {selectedDate.split('-').reverse().join('/')}
            </p>
            <p className="text-[11px] text-emerald-700">
              {selectedLog.meals.length} món • {totals.calories} kcal
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyAllToToday}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 shrink-0 active:scale-95 transition"
          >
            <Copy className="h-3.5 w-3.5" />
            Sao chép toàn bộ sang Hôm nay
          </button>
        </div>
      )}

      {/* Calorie Ring & Macro Progress Card */}
      <div className="glass-card rounded-3xl p-5">
        <div className="flex items-center gap-5">
          {/* Circular Ring */}
          <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
            <svg className="h-36 w-36 -rotate-90" viewBox="0 0 140 140">
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="12"
              />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={remainingCal < 0 ? '#F97316' : 'url(#calRingGrad)'}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-700 ease-out"
              />
              <defs>
                <linearGradient id="calRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#34D399" />
                  <stop offset="100%" stopColor="#10B981" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <Flame
                className={`h-4 w-4 mb-0.5 ${
                  remainingCal < 0 ? 'text-orange-500' : 'text-emerald-500'
                }`}
              />
              <span className="text-xl font-extrabold text-slate-800 leading-none">
                {totals.calories}
              </span>
              <span className="text-[11px] font-medium text-slate-400 mt-1">
                / {effectiveTargetCalories} kcal
              </span>
            </div>
          </div>

          {/* Right Summary + Macro Bars */}
          <div className="flex-1 space-y-2.5">
            <div className="rounded-2xl bg-slate-50/90 px-3 py-2 border border-slate-100">
              <div className="flex items-center justify-between gap-1">
                <p className="text-[11px] text-slate-500">
                  {remainingCal >= 0 ? 'Còn lại' : 'Vượt mục tiêu'}
                </p>
                {burnedCalories > 0 && (
                  <span className="text-[10px] font-bold text-emerald-600">
                    +{burnedCalories} đốt cháy
                  </span>
                )}
              </div>
              <p
                className={`text-base font-extrabold ${
                  remainingCal >= 0 ? 'text-emerald-600' : 'text-orange-600'
                }`}
              >
                {Math.abs(remainingCal)} kcal
              </p>
              {profile.calorieBanking && metrics.calorieBankingDelta !== 0 && (
                <p className="text-[10px] font-semibold text-amber-700 mt-0.5">
                  🏦{' '}
                  {metrics.calorieBankingDelta < 0
                    ? `Tiết kiệm ${Math.abs(metrics.calorieBankingDelta)} kcal cho cuối tuần`
                    : `Quỹ cuối tuần +${metrics.calorieBankingDelta} kcal`}
                </p>
              )}
            </div>

            {macroBars.map((m) => {
              const pct = Math.min(100, Math.round((m.current / Math.max(1, m.target)) * 100));
              return (
                <div key={m.label}>
                  <div className="flex justify-between text-[11px] font-semibold mb-1">
                    <span className="text-slate-600">{m.label}</span>
                    <span className="text-slate-800">
                      {m.current}g <span className="text-slate-400">/ {m.target}g</span>
                    </span>
                  </div>
                  <div className={`h-2 w-full overflow-hidden rounded-full ${m.trackColor}`}>
                    <div
                      className={`h-full rounded-full ${m.barColor} transition-all duration-500`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Smart Nutrition Advisor (Deficit / Surplus / Balanced) */}
      <SmartNutritionAdvisor
        apiKey={apiKey}
        profile={profile}
        metrics={metrics}
        totals={totals}
        burnedCalories={burnedCalories}
        onAddToSnack={(entry) => {
          onAddFood(entry);
          showToast(`Đã thêm "${entry.foodName}" vào Bữa Phụ!`);
        }}
      />

      {/* Intermittent Fasting 16:8 Timer Widget */}
      <FastingWidget fastingState={fastingState} onUpdateFasting={onUpdateFasting} />

      {/* Menstrual Cycle Tracker Widget (Female members only) */}
      {profile.gender === 'female' && (
        <CycleWidget
          cycleData={cycleData}
          cycleStatus={cycleStatus}
          todayISO={todayISO}
          onUpdateCycle={onUpdateCycle}
        />
      )}

      {/* Water Tracking & Auto Reminder Widget */}
      <div className="glass-card rounded-3xl p-5 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-100 text-sky-600">
              <Droplets className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800">Theo dõi uống nước</h2>
              <p className="text-[11px] text-slate-500">
                Mục tiêu: {effectiveTargetWaterMl} ml ({waterPercent}%)
                {weather.isHotWeather && (
                  <span className="text-amber-600 font-semibold"> • +300ml trời nóng</span>
                )}
              </p>
            </div>
          </div>
          <div className="text-right">
            <span className="text-lg font-extrabold text-sky-600">{selectedLog.waterMl}</span>
            <span className="text-xs font-medium text-slate-400"> ml</span>
          </div>
        </div>

        {/* Blue Progress Bar */}
        <div className="h-3.5 w-full overflow-hidden rounded-full bg-sky-100 p-0.5">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-400 to-blue-500 transition-all duration-500"
            style={{ width: `${waterPercent}%` }}
          />
        </div>

        {/* Quick Action Buttons */}
        <div className="grid grid-cols-4 gap-2">
          {[150, 250, 500].map((amount) => (
            <button
              key={amount}
              type="button"
              onClick={() => onAddWater(amount)}
              className="rounded-2xl bg-sky-50 border border-sky-200 py-2 text-xs font-bold text-sky-700 hover:bg-sky-100 active:scale-95 transition"
            >
              +{amount}ml
            </button>
          ))}
          <button
            type="button"
            onClick={() => onAddWater(-150)}
            className="flex items-center justify-center gap-1 rounded-2xl bg-slate-100 border border-slate-200 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200 active:scale-95 transition"
            title="Hoàn tác 150ml"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            -150ml
          </button>
        </div>

        {/* Auto Notification Settings */}
        <div className="rounded-2xl bg-sky-50/70 border border-sky-100 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {waterReminder.enabled ? (
                <Bell className="h-4 w-4 text-sky-600" />
              ) : (
                <BellOff className="h-4 w-4 text-slate-400" />
              )}
              <div>
                <p className="text-xs font-bold text-slate-700">
                  Nhắc uống nước tự động (07:00 – 21:00)
                </p>
                <p className="text-[10px] text-slate-500">
                  {isGoalReached
                    ? '🎉 Đã đạt 100% mục tiêu — Tự động tạm ngừng nhắc'
                    : isSupported
                    ? permission === 'denied'
                      ? 'Trình duyệt đang chặn quyền thông báo'
                      : 'Tự ngừng khi uống đủ 100% mục tiêu'
                    : 'Trình duyệt không hỗ trợ Web Notification'}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={!isSupported}
              onClick={handleToggleNotification}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                waterReminder.enabled ? 'bg-sky-500' : 'bg-slate-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                  waterReminder.enabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {waterReminder.enabled && (
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-sky-100">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-600">Chu kỳ:</span>
                {([45, 60, 90] as const).map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() =>
                      onUpdateWaterReminder({ ...waterReminder, intervalMinutes: mins })
                    }
                    className={`rounded-xl px-2.5 py-1 text-[11px] font-bold transition ${
                      waterReminder.intervalMinutes === mins
                        ? 'bg-sky-500 text-white'
                        : 'bg-white text-slate-600 border border-sky-200'
                    }`}
                  >
                    {mins}p
                  </button>
                ))}
              </div>
              {permission === 'granted' && (
                <button
                  type="button"
                  onClick={sendTestNotification}
                  className="text-[11px] font-bold text-sky-600 hover:underline"
                >
                  Thử báo
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Watch & Phone Health Steps Widget */}
      <WatchHealthWidget
        apiKey={apiKey}
        watchData={selectedLog.watchData}
        onSaveWatchData={(data) => {
          onSaveWatchData(data);
          showToast(
            `Đã cập nhật ${data.steps.toLocaleString('vi-VN')} bước (+${data.activeCalories} kcal vận động)!`
          );
        }}
      />

      {/* Daily Meal Log (4 groups) */}
      <div className="space-y-3">
        <h2 className="text-base font-extrabold text-slate-800 px-1">
          Nhật ký bữa ăn ({isViewingToday ? 'Hôm nay' : selectedDate.split('-').reverse().join('/')})
        </h2>

        {/* Exercise & Sports Log Card */}
        <div className="glass-card rounded-3xl p-4 space-y-3 border border-emerald-100/80">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600">
                <Dumbbell className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800">Vận động & Thể thao</h3>
                <p className="text-[11px] text-emerald-700 font-semibold">
                  Đã đốt {burnedCalories} kcal (cộng bù vào ngân sách ngày)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowExerciseModal(true)}
              className="flex items-center gap-1 rounded-xl bg-emerald-500 px-2.5 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-emerald-600 transition"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm hoạt động
            </button>
          </div>

          {exercises.length === 0 ? (
            <p className="rounded-2xl bg-slate-50/80 py-2.5 text-center text-xs text-slate-400">
              Chưa ghi nhận buổi tập nào hôm nay
            </p>
          ) : (
            <div className="space-y-2">
              {exercises.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-white/85 border border-slate-100 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-800">{ex.activityName}</p>
                    <p className="text-[10px] text-slate-500">{ex.durationMinutes} phút</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="rounded-xl bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-700">
                      -{ex.caloriesBurned} kcal
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteExercise(ex.id)}
                      className="rounded-xl p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {mealTypes.map((type) => {
          const meta = MEAL_TYPE_LABELS[type];
          const items = selectedLog.meals.filter((m) => m.mealType === type);
          const groupCalories = items.reduce((s, i) => s + i.calories, 0);

          return (
            <div key={type} className="glass-card rounded-3xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{meta.icon}</span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">{meta.label}</h3>
                    <p className="text-[11px] text-slate-500">{groupCalories} kcal</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {items.length > 0 && !isViewingToday && (
                    <button
                      type="button"
                      onClick={() => handleCopyMealGroup(type)}
                      className="flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 transition"
                      title={`Sao chép ${meta.label} sang Hôm nay`}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setAddingMealType(type)}
                    className="flex items-center gap-1 rounded-xl bg-emerald-500/12 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-500/20 transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Thêm món
                  </button>
                </div>
              </div>

              {items.length === 0 ? (
                <p className="rounded-2xl bg-slate-50/80 py-3 text-center text-xs text-slate-400">
                  Chưa có món ăn nào trong {meta.label.toLowerCase()}
                </p>
              ) : (
                <div className="space-y-2">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-white/85 border border-slate-100 p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {item.colorTag && (
                            <span
                              className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                                item.colorTag === 'green'
                                  ? 'bg-emerald-500'
                                  : item.colorTag === 'red'
                                  ? 'bg-rose-500'
                                  : 'bg-amber-400'
                              }`}
                              title={
                                item.colorTag === 'green'
                                  ? 'Xanh: Lành mạnh'
                                  : item.colorTag === 'red'
                                  ? 'Đỏ: Nhiều dầu mỡ / đường / calo cao'
                                  : 'Vàng: Ăn vừa phải'
                              }
                            />
                          )}
                          <p className="truncate text-sm font-bold text-slate-800">
                            {item.foodName}
                          </p>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {item.portion} • Đạm {item.protein}g • Carb {item.carbs}g • Béo {item.fat}g
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="rounded-xl bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-700">
                          {item.calories} kcal
                        </span>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          title="Sửa khẩu phần"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteFood(item.id)}
                          className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Xóa món"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Edit Portion Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div className="glass-card w-full max-w-sm rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-800">Chỉnh sửa khẩu phần</h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm font-bold text-emerald-700">{editingItem.foodName}</p>

            <div>
              <label className="text-xs font-semibold text-slate-600">Tỷ lệ khẩu phần nhanh</label>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {[0.5, 1, 1.5].map((mult) => (
                  <button
                    key={mult}
                    type="button"
                    onClick={() => {
                      setEditMultiplier(mult);
                      setEditCalories(Math.round(editingItem.calories * mult));
                    }}
                    className={`rounded-xl py-2 text-xs font-bold border ${
                      editMultiplier === mult
                        ? 'bg-emerald-500 text-white border-emerald-500'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {mult}x
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Mô tả khẩu phần</label>
              <input
                type="text"
                value={editPortion}
                onChange={(e) => setEditPortion(e.target.value)}
                className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Calo (kcal)</label>
              <input
                type="number"
                value={editCalories}
                onChange={(e) => {
                  setEditMultiplier(1);
                  setEditCalories(Number(e.target.value) || 0);
                }}
                className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="button"
              onClick={handleSaveEdit}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-emerald-500 py-2.5 text-sm font-bold text-white hover:bg-emerald-600"
            >
              <CheckCircle2 className="h-4 w-4" />
              Lưu thay đổi
            </button>
          </div>
        </div>
      )}

      {/* Add Food Modal (Quick + Custom Recipes) */}
      {addingMealType && (
        <AddFoodModal
          mealType={addingMealType}
          apiKey={apiKey}
          customFoods={customFoods}
          onClose={() => setAddingMealType(null)}
          onAddFood={onAddFood}
          onSaveCustomFood={onSaveCustomFood}
          onDeleteCustomFood={onDeleteCustomFood}
        />
      )}

      {/* Add Exercise Modal */}
      {showExerciseModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-sm p-0 sm:p-4">
          <div className="glass-card w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-800">
                Thêm hoạt động vận động
              </h3>
              <button
                type="button"
                onClick={() => setShowExerciseModal(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {ACTIVITY_PRESETS.map((preset) => {
                const active = selectedPreset.name === preset.name;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => setSelectedPreset(preset)}
                    className={`flex items-center gap-2 rounded-2xl border p-2.5 text-left text-xs font-bold transition ${
                      active
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-800 ring-2 ring-emerald-200'
                        : 'bg-white/85 border-slate-200 text-slate-700 hover:border-emerald-300'
                    }`}
                  >
                    <span className="text-lg">{preset.icon}</span>
                    <span className="truncate">{preset.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3 items-end">
              <div>
                <label className="text-xs font-semibold text-slate-600">Số phút tập</label>
                <input
                  type="number"
                  min={5}
                  max={360}
                  value={exerciseMinutes}
                  onChange={(e) => setExerciseMinutes(Math.max(1, Number(e.target.value) || 0))}
                  className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-bold outline-none focus:border-emerald-500"
                />
              </div>
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-2.5 text-center">
                <p className="text-[10px] text-slate-500">Ước tính đốt cháy ({profile.weightKg}kg)</p>
                <p className="text-base font-extrabold text-emerald-700">
                  {calculateExerciseCalories(selectedPreset.met, profile.weightKg, exerciseMinutes)} kcal
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const cal = calculateExerciseCalories(
                  selectedPreset.met,
                  profile.weightKg,
                  exerciseMinutes
                );
                onAddExercise({
                  activityName: `${selectedPreset.icon} ${selectedPreset.name}`,
                  durationMinutes: exerciseMinutes,
                  caloriesBurned: cal,
                });
                setShowExerciseModal(false);
                showToast(`Đã ghi nhận ${selectedPreset.name} (-${cal} kcal)!`);
              }}
              className="w-full rounded-2xl bg-gradient-to-r from-[#34D399] to-[#10B981] py-3 text-sm font-bold text-white shadow-md hover:opacity-95 transition"
            >
              Lưu hoạt động
            </button>
          </div>
        </div>
      )}

      {/* Full Monthly Lunar Calendar Modal */}
      <LunarCalendarModal
        isOpen={showLunarModal}
        initialDateISO={selectedDate}
        todayISO={todayISO}
        reminders={reminders}
        notificationPermission={calendarNotification.permission}
        isNotificationSupported={calendarNotification.isSupported}
        onRequestNotification={calendarNotification.requestPermission}
        onTestNotification={calendarNotification.sendTestNotification}
        onAddReminder={onAddReminder}
        onToggleReminder={onToggleReminder}
        onDeleteReminder={onDeleteReminder}
        onClose={() => setShowLunarModal(false)}
        onSelectDate={onSelectDate}
      />
    </div>
  );
}
