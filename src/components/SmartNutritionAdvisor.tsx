import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Plus,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import type { BodyMetrics, FoodEntry, UserProfile } from '../types/nutrition';
import {
  adviseSurplusBalance,
  suggestDeficitFoods,
  type DeficitSnackSuggestion,
} from '../services/geminiService';

interface SmartNutritionAdvisorProps {
  apiKey: string;
  profile: UserProfile;
  metrics: BodyMetrics;
  totals: { calories: number; protein: number; carbs: number; fat: number };
  burnedCalories: number;
  onAddToSnack: (entry: Omit<FoodEntry, 'id' | 'createdAt'>) => void;
}

export function SmartNutritionAdvisor({
  apiKey,
  profile,
  metrics,
  totals,
  burnedCalories,
  onAddToSnack,
}: SmartNutritionAdvisorProps) {
  const effectiveTarget = metrics.targetCalories + burnedCalories;
  const calDiff = effectiveTarget - totals.calories;
  const missingProtein = Math.max(0, metrics.targetProtein - totals.protein);
  const missingCarbs = Math.max(0, metrics.targetCarbs - totals.carbs);
  const missingFat = Math.max(0, metrics.targetFat - totals.fat);

  const isSurplus =
    totals.calories > effectiveTarget ||
    totals.carbs > metrics.targetCarbs * 1.15 ||
    totals.fat > metrics.targetFat * 1.15;

  const isDeficit = !isSurplus && (calDiff > effectiveTarget * 0.1 || missingProtein > 20);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [snackList, setSnackList] = useState<DeficitSnackSuggestion[]>([]);
  const [addedIdx, setAddedIdx] = useState<Record<number, boolean>>({});
  const [surplusAdvice, setSurplusAdvice] = useState<{
    exerciseAdvice: string;
    nextMealAdvice: string;
  } | null>(null);

  const handleGetDeficitSuggestions = async () => {
    setLoading(true);
    setError(null);
    setAddedIdx({});
    try {
      const items = await suggestDeficitFoods(apiKey, profile, {
        missingCalories: Math.max(0, calDiff),
        missingProtein,
        missingCarbs,
        missingFat,
      });
      setSnackList(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gọi AI gợi ý.');
    } finally {
      setLoading(false);
    }
  };

  const handleGetSurplusAdvice = async () => {
    setLoading(true);
    setError(null);
    try {
      const advice = await adviseSurplusBalance(apiKey, profile, {
        extraCalories: Math.max(0, totals.calories - effectiveTarget),
        extraCarbs: Math.max(0, totals.carbs - metrics.targetCarbs),
        extraFat: Math.max(0, totals.fat - metrics.targetFat),
      });
      setSurplusAdvice(advice);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gọi AI tư vấn.');
    } finally {
      setLoading(false);
    }
  };

  if (!isSurplus && !isDeficit) {
    return (
      <div className="glass-card rounded-3xl p-4 bg-gradient-to-r from-emerald-50/90 to-teal-50/80 border border-emerald-200 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500 text-white shrink-0">
          <CheckCircle2 className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-xs font-extrabold text-emerald-900">
            Cố vấn Dinh dưỡng: Đạt chuẩn cân bằng! 🎯
          </h3>
          <p className="text-[11px] text-emerald-700 mt-0.5">
            Tuyệt vời! Bạn đang nạp rất sát mục tiêu ({totals.calories}/{effectiveTarget} kcal). Hãy duy trì uống đủ nước nhé.
          </p>
        </div>
      </div>
    );
  }

  if (isSurplus) {
    const extraCal = Math.max(0, totals.calories - effectiveTarget);
    const extraCarb = Math.max(0, totals.carbs - metrics.targetCarbs);
    const extraFat = Math.max(0, totals.fat - metrics.targetFat);

    return (
      <div className="glass-card rounded-3xl p-4 bg-rose-50/85 border border-rose-200 space-y-3">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 shrink-0">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-xs font-extrabold text-rose-900">
              Cố vấn Dinh dưỡng: Đang vượt ngưỡng
            </h3>
            <p className="text-[11px] text-rose-700 mt-0.5">
              {extraCal > 0 && `Vượt ${extraCal} kcal `}
              {extraCarb > 0 && `• Dư ${extraCarb}g Tinh bột `}
              {extraFat > 0 && `• Dư ${extraFat}g Chất béo`}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleGetSurplusAdvice}
          className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-rose-600 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60 transition"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              AI đang tính phương án cân bằng...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              AI Tư vấn cân bằng & Bù trừ
            </>
          )}
        </button>

        {error && <p className="text-[11px] text-rose-700 font-medium">{error}</p>}

        {surplusAdvice && (
          <div className="rounded-2xl bg-white/90 border border-rose-100 p-3 space-y-1.5 text-[11px] text-slate-700">
            <p>
              🏃 <strong>Vận động bù trừ:</strong> {surplusAdvice.exerciseAdvice}
            </p>
            <p>
              🥗 <strong>Bữa tiếp theo:</strong> {surplusAdvice.nextMealAdvice}
            </p>
          </div>
        )}
      </div>
    );
  }

  // Deficit state
  return (
    <div className="glass-card rounded-3xl p-4 bg-amber-50/85 border border-amber-200 space-y-3">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 shrink-0">
          <TrendingDown className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-xs font-extrabold text-amber-900">
            Cố vấn Dinh dưỡng: Chưa đến ngưỡng mục tiêu
          </h3>
          <p className="text-[11px] text-amber-800 mt-0.5">
            Còn thiếu khoảng <strong>{Math.max(0, calDiff)} kcal</strong>
            {missingProtein > 0 && ` • ${missingProtein}g Đạm`}
            {missingCarbs > 0 && ` • ${missingCarbs}g Tinh bột`}
          </p>
        </div>
      </div>

      <button
        type="button"
        disabled={loading}
        onClick={handleGetDeficitSuggestions}
        className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-amber-500 py-2 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-60 transition"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            AI đang tìm món bù chất...
          </>
        ) : (
          <>
            <Sparkles className="h-4 w-4" />
            AI Gợi ý món ăn bù chất
          </>
        )}
      </button>

      {error && <p className="text-[11px] text-rose-700 font-medium">{error}</p>}

      {snackList.length > 0 && (
        <div className="space-y-2">
          {snackList.map((item, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-2 rounded-2xl bg-white/90 border border-amber-100 p-2.5"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-800 truncate">{item.foodName}</p>
                <p className="text-[10px] text-slate-500">
                  {item.portion} • {item.calories} kcal (Đạm {item.protein}g)
                </p>
                <p className="text-[10px] text-amber-700">{item.reason}</p>
              </div>
              <button
                type="button"
                disabled={Boolean(addedIdx[idx])}
                onClick={() => {
                  onAddToSnack({
                    mealType: 'snack',
                    foodName: item.foodName,
                    portion: item.portion,
                    calories: item.calories,
                    protein: item.protein,
                    carbs: item.carbs,
                    fat: item.fat,
                  });
                  setAddedIdx((prev) => ({ ...prev, [idx]: true }));
                }}
                className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[10px] font-bold shrink-0 transition ${
                  addedIdx[idx]
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-emerald-500 text-white hover:bg-emerald-600'
                }`}
              >
                <Plus className="h-3 w-3" />
                {addedIdx[idx] ? 'Đã thêm' : 'Thêm bữa phụ'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
