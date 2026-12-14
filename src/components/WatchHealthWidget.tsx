import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  Footprints,
  HeartPulse,
  Loader2,
  MapPin,
  ScanLine,
  Watch,
  X,
} from 'lucide-react';
import type { WatchHealthData } from '../types/nutrition';
import { analyzeWatchScreenshot, compressImageToBase64 } from '../services/geminiService';

interface WatchHealthWidgetProps {
  apiKey: string;
  watchData?: WatchHealthData;
  onSaveWatchData: (data: WatchHealthData) => void;
}

const STEP_GOAL = 8000;

export function WatchHealthWidget({
  apiKey,
  watchData,
  onSaveWatchData,
}: WatchHealthWidgetProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [confirmDraft, setConfirmDraft] = useState<{
    steps: number;
    activeCalories: number;
    distanceKm: number;
    heartRateAvg: string;
  } | null>(null);

  const steps = watchData?.steps || 0;
  const activeCalories = watchData?.activeCalories || 0;
  const distanceKm = watchData?.distanceKm || 0;
  const heartRateAvg = watchData?.heartRateAvg;
  const stepPercent = Math.min(100, Math.round((steps / STEP_GOAL) * 100));

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setScanError(null);
    setIsScanning(true);
    try {
      const compressed = await compressImageToBase64(file, 800);
      const result = await analyzeWatchScreenshot(
        compressed.base64,
        compressed.mimeType,
        apiKey
      );
      setConfirmDraft({
        steps: result.steps,
        activeCalories: result.activeCalories,
        distanceKm: result.distanceKm,
        heartRateAvg: result.heartRateAvg ? String(result.heartRateAvg) : '',
      });
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Không thể đọc ảnh đồng hồ.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleConfirmSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmDraft) return;
    const hr = Number(confirmDraft.heartRateAvg);
    onSaveWatchData({
      steps: Math.max(0, Math.round(confirmDraft.steps)),
      activeCalories: Math.max(0, Math.round(confirmDraft.activeCalories)),
      distanceKm: Math.max(0, Number(confirmDraft.distanceKm)),
      heartRateAvg: hr > 0 ? Math.round(hr) : undefined,
      source: 'ai-screenshot',
      updatedAt: Date.now(),
    });
    setConfirmDraft(null);
  };

  return (
    <div className="glass-card rounded-3xl p-5 space-y-3.5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600">
            <Watch className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-800">
              Sức khỏe & Bước chân hôm nay
            </h2>
            <p className="text-[11px] text-slate-500">
              Mục tiêu: {STEP_GOAL.toLocaleString('vi-VN')} bước ({stepPercent}%)
              {watchData?.source === 'google-fit' && ' • Google Fit'}
              {watchData?.source === 'ai-screenshot' && ' • Đã quét AI'}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={isScanning}
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1 rounded-xl bg-emerald-500/12 border border-emerald-200 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-500/20 disabled:opacity-60 shrink-0 transition"
        >
          {isScanning ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Đang đọc...
            </>
          ) : (
            <>
              <ScanLine className="h-3.5 w-3.5" />
              Quét ảnh đồng hồ
            </>
          )}
        </button>
      </div>

      {/* Progress Bar */}
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-emerald-100">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#34D399] to-[#10B981] transition-all duration-500"
          style={{ width: `${stepPercent}%` }}
        />
      </div>

      {/* 3 Key Metrics */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-white/85 border border-slate-100 p-2.5 text-center">
          <Footprints className="mx-auto h-4 w-4 text-emerald-600 mb-1" />
          <p className="text-sm font-extrabold text-slate-800">
            {steps.toLocaleString('vi-VN')}
          </p>
          <p className="text-[10px] text-slate-500">Bước chân</p>
        </div>
        <div className="rounded-2xl bg-white/85 border border-slate-100 p-2.5 text-center">
          <Flame className="mx-auto h-4 w-4 text-orange-500 mb-1" />
          <p className="text-sm font-extrabold text-slate-800">{activeCalories}</p>
          <p className="text-[10px] text-slate-500">Active kcal</p>
        </div>
        <div className="rounded-2xl bg-white/85 border border-slate-100 p-2.5 text-center">
          <MapPin className="mx-auto h-4 w-4 text-sky-500 mb-1" />
          <p className="text-sm font-extrabold text-slate-800">{distanceKm}</p>
          <p className="text-[10px] text-slate-500">Quãng đường (km)</p>
        </div>
      </div>

      {heartRateAvg && (
        <p className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-rose-600">
          <HeartPulse className="h-3.5 w-3.5" />
          Nhịp tim trung bình: <strong>{heartRateAvg} bpm</strong>
        </p>
      )}

      {scanError && (
        <p className="rounded-2xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
          {scanError}
        </p>
      )}

      {/* Confirmation Modal */}
      {confirmDraft && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleConfirmSave}
            className="glass-card w-full max-w-sm rounded-t-3xl sm:rounded-3xl p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-800">
                Xác nhận dữ liệu đồng hồ
              </h3>
              <button
                type="button"
                onClick={() => setConfirmDraft(null)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Số bước chân</label>
                <input
                  type="number"
                  value={confirmDraft.steps}
                  onChange={(e) =>
                    setConfirmDraft({ ...confirmDraft, steps: Number(e.target.value) || 0 })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">
                  Calo vận động (kcal)
                </label>
                <input
                  type="number"
                  value={confirmDraft.activeCalories}
                  onChange={(e) =>
                    setConfirmDraft({
                      ...confirmDraft,
                      activeCalories: Number(e.target.value) || 0,
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Quãng đường (km)</label>
                <input
                  type="number"
                  step="0.01"
                  value={confirmDraft.distanceKm}
                  onChange={(e) =>
                    setConfirmDraft({
                      ...confirmDraft,
                      distanceKm: Number(e.target.value) || 0,
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">
                  Nhịp tim TB (bpm)
                </label>
                <input
                  type="number"
                  placeholder="Tùy chọn"
                  value={confirmDraft.heartRateAvg}
                  onChange={(e) =>
                    setConfirmDraft({ ...confirmDraft, heartRateAvg: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#34D399] to-[#10B981] py-2.5 text-sm font-bold text-white shadow-md hover:opacity-95"
            >
              <CheckCircle2 className="h-4 w-4" />
              Cập nhật vào hôm nay
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
