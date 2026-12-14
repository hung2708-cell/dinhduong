import { CalendarHeart, Sparkles } from 'lucide-react';
import type { CycleData, CycleStatus } from '../types/nutrition';

interface CycleWidgetProps {
  cycleData: CycleData;
  cycleStatus: CycleStatus | null;
  todayISO: string;
  onUpdateCycle: (next: CycleData) => void;
}

const PHASE_BADGE: Record<string, string> = {
  menstrual: 'bg-rose-100 text-rose-700 border-rose-200',
  follicular: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  ovulation: 'bg-amber-100 text-amber-700 border-amber-200',
  luteal: 'bg-violet-100 text-violet-700 border-violet-200',
};

export function CycleWidget({
  cycleData,
  cycleStatus,
  todayISO,
  onUpdateCycle,
}: CycleWidgetProps) {
  const handleMarkPeriodToday = () => {
    onUpdateCycle({
      ...cycleData,
      lastPeriodStart: todayISO,
    });
  };

  return (
    <div className="glass-card rounded-3xl p-4 space-y-3 border border-rose-100/80">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
            <CalendarHeart className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-800">Chu kỳ kinh nguyệt</h2>
            <p className="text-[11px] text-slate-500">
              {cycleStatus
                ? `Ngày ${cycleStatus.dayOfCycle}/${cycleStatus.cycleLengthDays} • Còn ${cycleStatus.daysUntilNext} ngày tới kỳ tiếp`
                : 'Chưa thiết lập ngày bắt đầu kỳ kinh'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleMarkPeriodToday}
          className="rounded-xl bg-rose-500 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-2xs hover:bg-rose-600 active:scale-95 transition shrink-0"
        >
          Bắt đầu kỳ kinh hôm nay
        </button>
      </div>

      {cycleStatus && (
        <div className="rounded-2xl bg-rose-50/60 border border-rose-100 p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                PHASE_BADGE[cycleStatus.phaseKey] || 'bg-rose-100 text-rose-700'
              }`}
            >
              {cycleStatus.phaseLabel}
            </span>
            <span className="text-[11px] text-slate-500">
              Dự kiến kỳ tới: <strong>{cycleStatus.nextPeriodDate.split('-').reverse().join('/')}</strong>
            </span>
          </div>
          <p className="text-[11px] text-slate-700 flex items-start gap-1.5 pt-0.5">
            <Sparkles className="h-3.5 w-3.5 text-rose-500 shrink-0 mt-0.5" />
            <span>{cycleStatus.nutritionTip}</span>
          </p>
        </div>
      )}
    </div>
  );
}
