import { useEffect, useState } from 'react';
import { Clock, Play, Square, Timer } from 'lucide-react';
import type { FastingProtocol, FastingState } from '../types/nutrition';

interface FastingWidgetProps {
  fastingState: FastingState;
  onUpdateFasting: (next: FastingState) => void;
}

const PROTOCOL_HOURS: Record<FastingProtocol, { fast: number; eat: number }> = {
  '14:10': { fast: 14, eat: 10 },
  '16:8': { fast: 16, eat: 8 },
  '18:6': { fast: 18, eat: 6 },
};

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatClockTime(epochMs: number): string {
  return new Date(epochMs).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function FastingWidget({ fastingState, onUpdateFasting }: FastingWidgetProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!fastingState.enabled) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [fastingState.enabled]);

  const { fast: fastHours } = PROTOCOL_HOURS[fastingState.protocol];
  const fastDurationMs = fastHours * 3600 * 1000;
  const startTime = fastingState.startTime || now;
  const endTime = startTime + fastDurationMs;
  const elapsedMs = Math.max(0, now - startTime);
  const remainingMs = Math.max(0, endTime - now);
  const isFastingComplete = fastingState.enabled && remainingMs === 0;
  const progressPct = fastingState.enabled
    ? Math.min(100, Math.round((elapsedMs / fastDurationMs) * 100))
    : 0;

  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (progressPct / 100) * circumference;

  const handleToggle = () => {
    if (fastingState.enabled) {
      onUpdateFasting({ ...fastingState, enabled: false, startTime: null });
    } else {
      const current = Date.now();
      setNow(current);
      onUpdateFasting({ ...fastingState, enabled: true, startTime: current });
    }
  };

  const handleProtocolChange = (protocol: FastingProtocol) => {
    onUpdateFasting({ ...fastingState, protocol });
  };

  return (
    <div className="glass-card rounded-3xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600">
            <Timer className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-800">Nhịn ăn gián đoạn</h2>
            <p className="text-[11px] text-slate-500">
              {fastingState.enabled
                ? isFastingComplete
                  ? '🎉 Đã hoàn thành mục tiêu nhịn ăn!'
                  : `Đang nhịn (${fastingState.protocol}) • ${progressPct}%`
                : `Chế độ ${fastingState.protocol} • Sẵn sàng bắt đầu`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggle}
          className={`flex items-center gap-1.5 rounded-2xl px-3 py-1.5 text-xs font-bold shadow-xs transition active:scale-95 ${
            fastingState.enabled
              ? 'bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100'
              : 'bg-gradient-to-r from-[#34D399] to-[#10B981] text-white hover:opacity-95'
          }`}
        >
          {fastingState.enabled ? (
            <>
              <Square className="h-3.5 w-3.5 fill-current" />
              Kết thúc
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5 fill-current" />
              Bắt đầu nhịn
            </>
          )}
        </button>
      </div>

      {/* Protocol selector */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100/80 p-1">
        {(['14:10', '16:8', '18:6'] as FastingProtocol[]).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => handleProtocolChange(p)}
            className={`rounded-xl py-1.5 text-xs font-bold transition ${
              fastingState.protocol === p
                ? 'bg-white text-emerald-600 shadow-2xs'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      {/* Real-time countdown & time markers */}
      {fastingState.enabled && (
        <div className="flex items-center gap-4 rounded-2xl bg-emerald-50/75 border border-emerald-100 px-3.5 py-2.5">
          <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
            <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke="#D1FAE5"
                strokeWidth="5.5"
              />
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke="#10B981"
                strokeWidth="5.5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-500"
              />
            </svg>
            <span className="absolute text-[11px] font-extrabold text-emerald-700">
              {progressPct}%
            </span>
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-medium text-slate-500">
              {isFastingComplete ? 'Đã đủ thời gian nhịn' : 'Thời gian còn lại'}
            </p>
            <p className="text-xl font-extrabold tracking-tight text-slate-800 tabular-nums">
              {isFastingComplete ? '00:00:00' : formatCountdown(remainingMs)}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600">
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3 text-emerald-600" />
                Bắt đầu: <strong>{formatClockTime(startTime)}</strong>
              </span>
              <span>
                Được ăn lúc: <strong className="text-emerald-700">{formatClockTime(endTime)}</strong>
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
