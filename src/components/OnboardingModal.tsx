import { Sparkles } from 'lucide-react';
import type { ActivityLevel, BodyMetrics, Gender, GoalType, UserProfile } from '../types/nutrition';
import { ACTIVITY_LABELS, GOAL_LABELS } from '../utils/calculations';

interface OnboardingModalProps {
  profile: UserProfile;
  metrics: BodyMetrics;
  onUpdateProfile: (next: UserProfile) => void;
  onComplete: () => void;
}

export function OnboardingModal({
  profile,
  metrics,
  onUpdateProfile,
  onComplete,
}: OnboardingModalProps) {
  const patch = <K extends keyof UserProfile>(key: K, value: UserProfile[K]) => {
    onUpdateProfile({ ...profile, [key]: value });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="glass-card w-full max-w-md rounded-3xl p-6 space-y-4 my-auto">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#34D399] to-[#10B981] text-white shadow-md">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-slate-800">
              Chào mừng đến với NutriMint!
            </h2>
            <p className="text-xs text-slate-500">
              Thiết lập nhanh chỉ số cơ thể để tính Calo & Macro chuẩn xác
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="col-span-2">
            <label className="text-[11px] font-semibold text-slate-600">Tên của bạn</label>
            <input
              type="text"
              value={profile.name}
              onChange={(e) => patch('name', e.target.value)}
              className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-600">Tuổi</label>
            <input
              type="number"
              value={profile.age}
              onChange={(e) => patch('age', Number(e.target.value) || 25)}
              className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-600">Giới tính</label>
            <select
              value={profile.gender}
              onChange={(e) => patch('gender', e.target.value as Gender)}
              className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium outline-none focus:border-emerald-500"
            >
              <option value="female">Nữ</option>
              <option value="male">Nam</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-600">Chiều cao (cm)</label>
            <input
              type="number"
              value={profile.heightCm}
              onChange={(e) => patch('heightCm', Number(e.target.value) || 160)}
              className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-600">Cân nặng (kg)</label>
            <input
              type="number"
              step="0.1"
              value={profile.weightKg}
              onChange={(e) => patch('weightKg', Number(e.target.value) || 55)}
              className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-600">Mục tiêu (kg)</label>
            <input
              type="number"
              step="0.1"
              value={profile.targetWeightKg}
              onChange={(e) => patch('targetWeightKg', Number(e.target.value) || 52)}
              className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-600">Vận động</label>
            <select
              value={profile.activityLevel}
              onChange={(e) => patch('activityLevel', e.target.value as ActivityLevel)}
              className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium outline-none focus:border-emerald-500"
            >
              {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((lvl) => (
                <option key={lvl} value={lvl}>
                  {ACTIVITY_LABELS[lvl].label}
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-2">
            <label className="text-[11px] font-semibold text-slate-600">Mục tiêu ăn kiêng</label>
            <div className="mt-1 grid grid-cols-3 gap-2">
              {(Object.keys(GOAL_LABELS) as GoalType[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => patch('goal', g)}
                  className={`rounded-xl py-2 text-xs font-bold border transition ${
                    profile.goal === g
                      ? 'bg-emerald-500 text-white border-emerald-500'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {GOAL_LABELS[g].label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live preview */}
        <div className="rounded-2xl bg-emerald-50/90 border border-emerald-200 p-3 flex items-center justify-between text-xs">
          <div>
            <p className="text-slate-500">BMI: <strong className="text-slate-800">{metrics.bmi}</strong></p>
            <p className="text-[11px] font-semibold text-emerald-700">{metrics.bmiLabel}</p>
          </div>
          <div className="text-right">
            <p className="text-slate-500">Mục tiêu/ngày</p>
            <p className="text-base font-extrabold text-emerald-600">{metrics.targetCalories} kcal</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onComplete}
          className="w-full rounded-2xl bg-gradient-to-r from-[#34D399] to-[#10B981] py-3 text-sm font-bold text-white shadow-md hover:opacity-95 transition"
        >
          Bắt đầu hành trình ngay
        </button>
      </div>
    </div>
  );
}
