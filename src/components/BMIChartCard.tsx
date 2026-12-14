import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
  type ChartOptions,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { Activity } from 'lucide-react';
import type { BodyMetrics, UserProfile } from '../types/nutrition';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

interface BMIChartCardProps {
  profile: UserProfile;
  metrics: BodyMetrics;
}

const ASIAN_BMI_ZONES = [
  { label: 'Thiếu cân (<18.5)', rangeMax: 18.5, color: '#38BDF8' },
  { label: 'Bình thường (18.5–22.9)', rangeMax: 22.9, color: '#10B981' },
  { label: 'Thừa cân (23.0–24.9)', rangeMax: 24.9, color: '#FBBF24' },
  { label: 'Béo phì (≥25.0)', rangeMax: 35, color: '#F43F5E' },
];

export function BMIChartCard({ profile, metrics }: BMIChartCardProps) {
  const heightM = Math.max(profile.heightCm / 100, 0.5);
  const idealMinKg = Number((18.5 * heightM * heightM).toFixed(1));
  const idealMaxKg = Number((22.9 * heightM * heightM).toFixed(1));

  // Position marker on 14..34 BMI scale
  const clampedBmi = Math.min(34, Math.max(14, metrics.bmi));
  const markerPercent = Math.round(((clampedBmi - 14) / (34 - 14)) * 100);

  let adviceText = `Cân nặng của ${profile.name || 'bạn'} đang nằm trong ngưỡng chuẩn Châu Á.`;
  if (metrics.bmi < 18.5) {
    const needKg = Number((idealMinKg - profile.weightKg).toFixed(1));
    adviceText = `Cần tăng thêm khoảng ${Math.max(0.5, needKg)} kg để đạt ngưỡng Bình thường (${idealMinKg}–${idealMaxKg} kg).`;
  } else if (metrics.bmi >= 23) {
    const loseKg = Number((profile.weightKg - idealMaxKg).toFixed(1));
    adviceText = `Nên giảm khoảng ${Math.max(0.5, loseKg)} kg để về ngưỡng Bình thường (${idealMinKg}–${idealMaxKg} kg).`;
  }

  const chartData = {
    labels: [
      'Thiếu cân (<18.5)',
      'Bình thường (18.5–22.9)',
      'Thừa cân (23–24.9)',
      'Béo phì (≥25)',
      `${profile.name || 'Hiện tại'} (${metrics.bmi})`,
    ],
    datasets: [
      {
        label: 'Chỉ số BMI',
        data: [18.4, 22.9, 24.9, 30, metrics.bmi],
        backgroundColor: [
          'rgba(56, 189, 248, 0.55)',
          'rgba(16, 185, 129, 0.55)',
          'rgba(251, 191, 36, 0.6)',
          'rgba(244, 63, 94, 0.55)',
          metrics.bmi < 18.5
            ? '#0284C7'
            : metrics.bmi < 23
            ? '#059669'
            : metrics.bmi < 25
            ? '#D97706'
            : '#E11D48',
        ],
        borderRadius: 8,
      },
    ],
  };

  const chartOptions: ChartOptions<'bar'> = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
    },
    scales: {
      x: {
        min: 0,
        max: 36,
        grid: { color: 'rgba(148,163,184,0.15)' },
        ticks: { font: { size: 10 } },
      },
      y: {
        grid: { display: false },
        ticks: { font: { size: 10, weight: 'bold' } },
      },
    },
  };

  return (
    <div className="glass-card rounded-3xl p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-800">
              Biểu đồ phân loại BMI — {profile.name || 'Cá nhân'}
            </h2>
            <p className="text-[11px] text-slate-500">
              Chuẩn Châu Á (WHO Asia-Pacific) • Cao {profile.heightCm}cm • {profile.weightKg}kg
            </p>
          </div>
        </div>
        <span
          className={`rounded-full border px-2.5 py-1 text-[11px] font-extrabold shrink-0 ${metrics.bmiBadgeBg}`}
        >
          {metrics.bmi}
        </span>
      </div>

      {/* Visual Segmented Gauge */}
      <div className="space-y-1.5 pt-2">
        <div className="relative h-4 w-full rounded-full overflow-hidden flex shadow-inner">
          <div className="h-full bg-sky-400" style={{ width: '22.5%' }} title="Thiếu cân (<18.5)" />
          <div className="h-full bg-emerald-500" style={{ width: '22.5%' }} title="Bình thường (18.5-22.9)" />
          <div className="h-full bg-amber-400" style={{ width: '10%' }} title="Thừa cân (23.0-24.9)" />
          <div className="h-full bg-rose-500" style={{ width: '45%' }} title="Béo phì (≥25.0)" />
        </div>
        <div className="relative h-5">
          <div
            className="absolute -top-1 -translate-x-1/2 flex flex-col items-center transition-all duration-500"
            style={{ left: `${markerPercent}%` }}
          >
            <div className="h-2.5 w-2.5 rotate-45 bg-slate-800" />
            <span className="mt-0.5 rounded-md bg-slate-800 px-1.5 py-0.5 text-[9px] font-extrabold text-white whitespace-nowrap">
              Bạn: {metrics.bmi}
            </span>
          </div>
        </div>
        <div className="flex justify-between text-[9px] font-semibold text-slate-400 px-0.5">
          <span>14</span>
          <span>18.5</span>
          <span>23.0</span>
          <span>25.0</span>
          <span>34+</span>
        </div>
      </div>

      {/* Chart.js Horizontal Bar Comparison */}
      <div className="h-44">
        <Bar data={chartData} options={chartOptions} />
      </div>

      {/* Legend & Healthy Weight Advice */}
      <div className="rounded-2xl bg-slate-50/90 border border-slate-100 p-3 space-y-1.5">
        <div className="flex flex-wrap gap-2 text-[10px] font-semibold">
          {ASIAN_BMI_ZONES.map((z) => (
            <span key={z.label} className="flex items-center gap-1 text-slate-600">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: z.color }} />
              {z.label}
            </span>
          ))}
        </div>
        <p className="text-[11px] font-medium text-slate-700">
          💡 <strong>Cân nặng lý tưởng:</strong> {idealMinKg} – {idealMaxKg} kg. {adviceText}
        </p>
      </div>
    </div>
  );
}
