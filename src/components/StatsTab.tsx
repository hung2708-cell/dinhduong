import { useMemo, useState } from 'react';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartOptions,
} from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';
import {
  Droplets,
  FileSpreadsheet,
  FileText,
  Flame,
  Loader2,
  Plus,
  Scale,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type {
  BodyMetrics,
  DailyLog,
  UserProfile,
  WeightRecord,
} from '../types/nutrition';
import {
  formatShortVNDate,
  getDatesBetweenISO,
  getPastDatesISO,
  getTodayISO,
} from '../utils/calculations';
import { exportNutritionExcel, exportNutritionPDF } from '../utils/exportReports';
import { BMIChartCard } from './BMIChartCard';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend,
  Filler
);

interface StatsTabProps {
  profile: UserProfile;
  metrics: BodyMetrics;
  dailyLogs: Record<string, DailyLog>;
  weightHistory: WeightRecord[];
  onRecordWeight: (weightKg: number) => void;
}

export function StatsTab({
  profile,
  metrics,
  dailyLogs,
  weightHistory,
  onRecordWeight,
}: StatsTabProps) {
  const todayISO = getTodayISO();
  const [filterMode, setFilterMode] = useState<'7' | '30' | 'custom'>('7');
  const [customStart, setCustomStart] = useState(() => getPastDatesISO(14)[0]);
  const [customEnd, setCustomEnd] = useState(todayISO);

  const [showWeightModal, setShowWeightModal] = useState(false);
  const [weightInput, setWeightInput] = useState(String(profile.weightKg));
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const dates = useMemo(() => {
    if (filterMode === '7') return getPastDatesISO(7);
    if (filterMode === '30') return getPastDatesISO(30);
    const customList = getDatesBetweenISO(customStart, customEnd);
    return customList.length > 0 ? customList : getPastDatesISO(7);
  }, [filterMode, customStart, customEnd]);

  const labels = useMemo(() => dates.map(formatShortVNDate), [dates]);

  const dailyCalories = useMemo(
    () =>
      dates.map((d) => {
        const log = dailyLogs[d];
        if (!log) return 0;
        return log.meals.reduce((sum, m) => sum + m.calories, 0);
      }),
    [dates, dailyLogs]
  );

  const dailyWater = useMemo(
    () => dates.map((d) => dailyLogs[d]?.waterMl || 0),
    [dates, dailyLogs]
  );

  const weightInRange = useMemo(() => {
    const startDate = dates[0];
    const endDate = dates[dates.length - 1];
    const filtered = weightHistory.filter((w) => w.date >= startDate && w.date <= endDate);
    if (filtered.length > 0) return filtered;
    return weightHistory.slice(-7);
  }, [dates, weightHistory]);

  const weightDelta = useMemo(() => {
    if (weightInRange.length < 2) return 0;
    const first = weightInRange[0].weightKg;
    const last = weightInRange[weightInRange.length - 1].weightKg;
    return Number((last - first).toFixed(1));
  }, [weightInRange]);

  const avgCalories = useMemo(() => {
    const activeDays = dailyCalories.filter((c) => c > 0);
    if (activeDays.length === 0) return 0;
    return Math.round(activeDays.reduce((s, c) => s + c, 0) / activeDays.length);
  }, [dailyCalories]);

  const waterSuccessRate = useMemo(() => {
    const okDays = dailyWater.filter((w) => w >= metrics.targetWaterMl).length;
    return Math.round((okDays / Math.max(1, dates.length)) * 100);
  }, [dailyWater, metrics.targetWaterMl, dates.length]);

  const handleExportExcel = () => {
    setExportError(null);
    try {
      exportNutritionExcel({ dates, dailyLogs, weightHistory, profile, metrics });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Không thể xuất file Excel.');
    }
  };

  const handleExportPDF = async () => {
    setExportError(null);
    setIsExportingPdf(true);
    try {
      await exportNutritionPDF({ dates, dailyLogs, weightHistory, profile, metrics });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Không thể xuất file PDF.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  // 1. Weight Line Chart Data
  const weightChartData = {
    labels: weightInRange.map((w) => formatShortVNDate(w.date)),
    datasets: [
      {
        label: 'Cân nặng (kg)',
        data: weightInRange.map((w) => w.weightKg),
        borderColor: '#10B981',
        backgroundColor: 'rgba(16, 185, 129, 0.14)',
        tension: 0.35,
        fill: true,
        pointBackgroundColor: '#10B981',
        pointBorderColor: '#FFFFFF',
        pointBorderWidth: 2,
        pointRadius: 4,
      },
      {
        label: `Mục tiêu (${profile.targetWeightKg} kg)`,
        data: weightInRange.map(() => profile.targetWeightKg),
        borderColor: '#F59E0B',
        borderDash: [6, 6],
        borderWidth: 2,
        pointRadius: 0,
        fill: false,
      },
    ],
  };

  // 2. Calorie Bar Chart Data
  const calorieBarColors = dailyCalories.map((cal) => {
    if (cal === 0) return 'rgba(203, 213, 225, 0.5)';
    const low = metrics.targetCalories * 0.9;
    const high = metrics.targetCalories * 1.1;
    if (cal > high) return '#F97316';
    if (cal < low) return '#FBBF24';
    return '#10B981';
  });

  const calorieChartData = {
    labels,
    datasets: [
      {
        label: 'Calo nạp (kcal)',
        data: dailyCalories,
        backgroundColor: calorieBarColors,
        borderRadius: 8,
      },
    ],
  };

  // 3. Water Bar Chart Data
  const waterChartData = {
    labels,
    datasets: [
      {
        label: 'Lượng nước (ml)',
        data: dailyWater,
        backgroundColor: dailyWater.map((w) =>
          w >= metrics.targetWaterMl ? '#0EA5E9' : 'rgba(56, 189, 248, 0.45)'
        ),
        borderRadius: 8,
      },
      {
        label: `Mục tiêu (${metrics.targetWaterMl} ml)`,
        data: dates.map(() => metrics.targetWaterMl),
        type: 'line' as const,
        borderColor: '#0284C7',
        borderDash: [5, 5],
        borderWidth: 1.5,
        pointRadius: 0,
      },
    ],
  };

  const commonOptions: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: 'bottom',
        labels: { boxWidth: 10, font: { size: 11 } },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { font: { size: 10 } } },
      y: { grid: { color: 'rgba(148,163,184,0.15)' }, ticks: { font: { size: 10 } } },
    },
  };

  const lineOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: 'bottom',
        labels: { boxWidth: 10, font: { size: 11 } },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { font: { size: 10 } } },
      y: { grid: { color: 'rgba(148,163,184,0.15)' }, ticks: { font: { size: 10 } } },
    },
  };

  const handleSaveWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(weightInput);
    if (val >= 25 && val <= 250) {
      onRecordWeight(val);
      setShowWeightModal(false);
    }
  };

  return (
    <div className="space-y-4 pb-28">
      {/* Header + Export Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-800">
            Thống kê & Tiến độ
          </h1>
          <p className="text-xs text-slate-500">Theo dõi cân nặng, calo & xuất báo cáo</p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleExportExcel}
            className="flex items-center gap-1 rounded-xl bg-emerald-50 border border-emerald-200 px-2.5 py-2 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 active:scale-95 transition"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Xuất Excel (.xlsx)
          </button>
          <button
            type="button"
            disabled={isExportingPdf}
            onClick={handleExportPDF}
            className="flex items-center gap-1 rounded-xl bg-rose-50 border border-rose-200 px-2.5 py-2 text-[11px] font-bold text-rose-700 hover:bg-rose-100 active:scale-95 disabled:opacity-60 transition"
          >
            {isExportingPdf ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileText className="h-3.5 w-3.5" />
            )}
            Xuất PDF (.pdf)
          </button>
        </div>
      </div>

      {exportError && (
        <p className="rounded-2xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
          {exportError}
        </p>
      )}

      {/* Filter Bar (7 ngày / 30 ngày / Tùy chọn) */}
      <div className="glass-card rounded-2xl p-2 space-y-2">
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { key: '7' as const, label: '7 ngày qua' },
            { key: '30' as const, label: '30 ngày qua' },
            { key: 'custom' as const, label: 'Tùy chọn' },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilterMode(item.key)}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                filterMode === item.key
                  ? 'bg-emerald-500 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100/70'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {filterMode === 'custom' && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <label className="text-[10px] font-semibold text-slate-500">Từ ngày</label>
              <input
                type="date"
                max={customEnd}
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="mt-0.5 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="text-[10px] font-semibold text-slate-500">Đến ngày</label>
              <input
                type="date"
                min={customStart}
                max={todayISO}
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="mt-0.5 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        )}
      </div>

      {/* 3 Quick Summary Cards */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="glass-card rounded-3xl p-3.5 text-center">
          <div className="mx-auto mb-1 flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
            {weightDelta <= 0 ? (
              <TrendingDown className="h-4 w-4" />
            ) : (
              <TrendingUp className="h-4 w-4" />
            )}
          </div>
          <p className="text-[10px] font-medium text-slate-500">Thay đổi cân</p>
          <p className="text-base font-extrabold text-slate-800">
            {weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg
          </p>
        </div>

        <div className="glass-card rounded-3xl p-3.5 text-center">
          <div className="mx-auto mb-1 flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
            <Flame className="h-4 w-4" />
          </div>
          <p className="text-[10px] font-medium text-slate-500">Calo TB/ngày</p>
          <p className="text-base font-extrabold text-slate-800">{avgCalories}</p>
        </div>

        <div className="glass-card rounded-3xl p-3.5 text-center">
          <div className="mx-auto mb-1 flex h-8 w-8 items-center justify-center rounded-xl bg-sky-100 text-sky-600">
            <Droplets className="h-4 w-4" />
          </div>
          <p className="text-[10px] font-medium text-slate-500">Đạt đủ nước</p>
          <p className="text-base font-extrabold text-sky-600">{waterSuccessRate}%</p>
        </div>
      </div>

      {/* BMI Classification Chart */}
      <BMIChartCard profile={profile} metrics={metrics} />

      {/* Weight Line Chart */}
      <div className="glass-card rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-emerald-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-800">Biến động cân nặng</h2>
              <p className="text-[11px] text-slate-500">
                Hiện tại: {profile.weightKg} kg • Mục tiêu: {profile.targetWeightKg} kg
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setWeightInput(String(profile.weightKg));
              setShowWeightModal(true);
            }}
            className="flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-600"
          >
            <Plus className="h-3.5 w-3.5" />
            Ghi nhận hôm nay
          </button>
        </div>
        <div className="h-52">
          <Line data={weightChartData} options={lineOptions} />
        </div>
      </div>

      {/* Calorie Bar Chart */}
      <div className="glass-card rounded-3xl p-5 space-y-3">
        <div>
          <h2 className="text-sm font-bold text-slate-800">Lịch sử Calo nạp vào</h2>
          <div className="mt-1 flex flex-wrap gap-3 text-[10px] font-semibold">
            <span className="flex items-center gap-1 text-emerald-700">
              <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" /> Đạt chuẩn (±10%)
            </span>
            <span className="flex items-center gap-1 text-orange-600">
              <span className="h-2.5 w-2.5 rounded-full bg-[#F97316]" /> Vượt ngưỡng
            </span>
            <span className="flex items-center gap-1 text-amber-600">
              <span className="h-2.5 w-2.5 rounded-full bg-[#FBBF24]" /> Thiếu hụt nhiều
            </span>
          </div>
        </div>
        <div className="h-52">
          <Bar data={calorieChartData} options={commonOptions} />
        </div>
      </div>

      {/* Water Bar Chart */}
      <div className="glass-card rounded-3xl p-5 space-y-3">
        <div>
          <h2 className="text-sm font-bold text-slate-800">Lịch sử lượng nước uống (ml)</h2>
          <p className="text-[11px] text-slate-500">
            Mục tiêu mỗi ngày: {metrics.targetWaterMl} ml
          </p>
        </div>
        <div className="h-52">
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          <Bar data={waterChartData as any} options={commonOptions} />
        </div>
      </div>

      {/* Record Weight Modal */}
      {showWeightModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveWeight}
            className="glass-card w-full max-w-xs rounded-3xl p-5 space-y-4"
          >
            <h3 className="text-base font-extrabold text-slate-800">
              Ghi nhận cân nặng hôm nay
            </h3>
            <div>
              <label className="text-xs font-semibold text-slate-600">Cân nặng (kg)</label>
              <input
                type="number"
                step="0.1"
                min={25}
                max={250}
                required
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-lg font-extrabold text-emerald-700 outline-none focus:border-emerald-500"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowWeightModal(false)}
                className="flex-1 rounded-2xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-600"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="flex-1 rounded-2xl bg-emerald-500 py-2.5 text-xs font-bold text-white hover:bg-emerald-600"
              >
                Lưu cân nặng
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
