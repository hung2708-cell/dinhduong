import { useEffect, useState } from 'react';
import {
  Check,
  ChefHat,
  Loader2,
  Plus,
  ShoppingBasket,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import type {
  AIMealItem,
  AIMealPlan,
  BodyMetrics,
  CycleStatus,
  DietMode,
  FoodEntry,
  ShoppingItem,
  UserProfile,
} from '../types/nutrition';
import type { LunarDateInfo } from '../utils/lunarCalendar';
import type { WeatherInfo } from '../hooks/useWeather';
import { generateMealPlan, generateShoppingList } from '../services/geminiService';
import { generateInstantMealSuggestions } from '../utils/mealSuggestions';

interface MealPlanTabProps {
  apiKey: string;
  profile: UserProfile;
  metrics: BodyMetrics;
  lunarInfo: LunarDateInfo;
  weather: WeatherInfo;
  cycleStatus?: CycleStatus | null;
  onAddFood: (entry: Omit<FoodEntry, 'id' | 'createdAt'>) => void;
}

const DIET_MODES: DietMode[] = ['Eat Clean', 'Low-Carb', 'Keto', 'Cân bằng'];

export function MealPlanTab({
  apiKey,
  profile,
  metrics,
  lunarInfo,
  weather,
  cycleStatus,
  onAddFood,
}: MealPlanTabProps) {
  const [dietMode, setDietMode] = useState<DietMode>('Eat Clean');
  const [mealsCount, setMealsCount] = useState<3 | 4>(4);
  const [availableIngredients, setAvailableIngredients] = useState('');
  const [dislikedFoods, setDislikedFoods] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mealPlan, setMealPlan] = useState<AIMealPlan | null>(null);
  const [addedIndices, setAddedIndices] = useState<Record<number, boolean>>({});
  const [addedInstant, setAddedInstant] = useState<Record<number, boolean>>({});

  const instantSuggestion = generateInstantMealSuggestions(profile, metrics, {
    lunarInfo,
    weather,
    cycleStatus,
  });

  const [shoppingList, setShoppingList] = useState<ShoppingItem[]>(() => {
    try {
      const raw = localStorage.getItem('nutrimint_shopping_list_v1');
      return raw ? (JSON.parse(raw) as ShoppingItem[]) : [];
    } catch {
      return [];
    }
  });
  const [isBuildingShop, setIsBuildingShop] = useState(false);

  useEffect(() => {
    localStorage.setItem('nutrimint_shopping_list_v1', JSON.stringify(shoppingList));
  }, [shoppingList]);

  const handleGenerateShoppingList = async () => {
    if (!mealPlan) return;
    setError(null);
    setIsBuildingShop(true);
    try {
      const items = await generateShoppingList(apiKey, mealPlan);
      setShoppingList(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo danh sách đi chợ.');
    } finally {
      setIsBuildingShop(false);
    }
  };

  const toggleShoppingItem = (id: string) => {
    setShoppingList((prev) =>
      prev.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item))
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAddedIndices({});
    setIsLoading(true);
    try {
      const plan = await generateMealPlan(apiKey, profile, metrics, {
        dietMode,
        mealsCount,
        availableIngredients,
        dislikedFoods,
        lunarInfo,
        weather,
        cycleStatus,
      });
      setMealPlan(plan);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo thực đơn AI.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddMealToLog = (item: AIMealItem, idx: number) => {
    onAddFood({
      mealType: item.mealType,
      foodName: item.foodName,
      portion: item.ingredients || '1 phần theo thực đơn AI',
      calories: item.calories,
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
      colorTag: item.colorTag,
    });
    setAddedIndices((prev) => ({ ...prev, [idx]: true }));
  };

  return (
    <div className="space-y-5 pb-28">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-800">
          Thực đơn AI cá nhân hóa
        </h1>
        <p className="text-xs text-slate-500">
          Thiết kế thực đơn thuần Việt khớp mục tiêu{' '}
          <strong className="text-emerald-600">{metrics.targetCalories} kcal/ngày</strong>
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-bold">
          <span className="rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-sky-700">
            {weather.conditionEmoji} {weather.temperatureC}°C ({weather.locationLabel})
          </span>
          {lunarInfo.isVegetarianDay && (
            <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-amber-800">
              🪷 {lunarInfo.specialLabel} (Ưu tiên món chay)
            </span>
          )}
          {cycleStatus && (
            <span className="rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-rose-700">
              🌸 {cycleStatus.phaseLabel} (Ngày {cycleStatus.dayOfCycle})
            </span>
          )}
        </div>
      </div>

      {/* Instant Auto-Calculated Meal Suggestions */}
      {!mealPlan && (
        <div className="glass-card rounded-3xl p-4 space-y-3 border border-emerald-100">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${instantSuggestion.bmiBadgeClass}`}>
                  {instantSuggestion.bmiStatusLabel}
                </span>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                  {instantSuggestion.ageGroupLabel}
                </span>
              </div>
              <h2 className="text-sm font-extrabold text-slate-800 mt-1">
                Thực đơn chuẩn cho {profile.name || 'thành viên'}
              </h2>
            </div>
          </div>
          <p className="text-[11px] text-slate-600">{instantSuggestion.summary}</p>
          <div className="space-y-2">
            {instantSuggestion.meals.map((item, idx) => {
              const isAdded = Boolean(addedInstant[idx]);
              return (
                <div
                  key={item.mealType}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-white/85 border border-slate-100 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-extrabold uppercase text-emerald-600">
                        {item.mealLabel}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400">
                        • {item.calories} kcal (Đạm {item.protein}g • Carb {item.carbs}g • Béo {item.fat}g)
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-800 truncate">{item.foodName}</p>
                    <p className="text-[10px] text-slate-500 truncate">{item.ingredients}</p>
                  </div>
                  <button
                    type="button"
                    disabled={isAdded}
                    onClick={() => {
                      onAddFood({
                        mealType: item.mealType,
                        foodName: item.foodName,
                        portion: item.ingredients,
                        calories: item.calories,
                        protein: item.protein,
                        carbs: item.carbs,
                        fat: item.fat,
                      });
                      setAddedInstant((prev) => ({ ...prev, [idx]: true }));
                    }}
                    className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold shrink-0 transition ${
                      isAdded
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-emerald-500 text-white hover:bg-emerald-600'
                    }`}
                  >
                    {isAdded ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                    {isAdded ? 'Đã thêm' : 'Thêm'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Configuration Form */}
      <form onSubmit={handleGenerate} className="glass-card rounded-3xl p-5 space-y-4">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-2">
            Chế độ ăn kiêng
          </label>
          <div className="grid grid-cols-2 gap-2">
            {DIET_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setDietMode(mode)}
                className={`rounded-2xl py-2.5 px-3 text-xs font-bold border transition ${
                  dietMode === mode
                    ? 'bg-gradient-to-r from-[#34D399] to-[#10B981] text-white border-transparent shadow-sm'
                    : 'bg-white/85 text-slate-700 border-slate-200 hover:border-emerald-300'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-2">
            Số bữa trong ngày
          </label>
          <div className="grid grid-cols-2 gap-2">
            {([3, 4] as const).map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => setMealsCount(count)}
                className={`rounded-2xl py-2.5 text-xs font-bold border transition ${
                  mealsCount === count
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-500 ring-2 ring-emerald-200'
                    : 'bg-white/85 text-slate-600 border-slate-200'
                }`}
              >
                {count} bữa/ngày {count === 4 ? '(kèm Bữa Phụ)' : '(Sáng, Trưa, Tối)'}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Nguyên liệu đang có sẵn (tùy chọn)
          </label>
          <input
            type="text"
            value={availableIngredients}
            onChange={(e) => setAvailableIngredients(e.target.value)}
            placeholder="Ví dụ: ức gà, trứng, bông cải xanh, gạo lứt..."
            className="w-full rounded-2xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Món không thích hoặc dị ứng (tùy chọn)
          </label>
          <input
            type="text"
            value={dislikedFoods}
            onChange={(e) => setDislikedFoods(e.target.value)}
            placeholder="Ví dụ: hải sản, hành tây, đồ chiên..."
            className="w-full rounded-2xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#34D399] to-[#10B981] py-3 text-sm font-bold text-white shadow-md hover:opacity-95 disabled:opacity-60 transition"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              AI đang thiết kế thực đơn thuần Việt...
            </>
          ) : (
            <>
              <Sparkles className="h-5 w-5" />
              Tạo thực đơn AI ngay
            </>
          )}
        </button>
      </form>

      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* Generated Meal Plan Results */}
      {mealPlan && (
        <div className="space-y-3.5">
          <div className="glass-card rounded-3xl p-4 bg-gradient-to-br from-emerald-50/90 to-white/90 border border-emerald-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-0.5 text-[11px] font-bold text-white">
                <ChefHat className="h-3.5 w-3.5" />
                {mealPlan.dietMode}
              </span>
              <span className="text-sm font-extrabold text-emerald-700">
                Tổng: {mealPlan.totalCalories} kcal
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{mealPlan.summary}</p>
            <button
              type="button"
              disabled={isBuildingShop}
              onClick={handleGenerateShoppingList}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-emerald-500/15 border border-emerald-300 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-500/25 disabled:opacity-60 transition"
            >
              {isBuildingShop ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  AI đang tổng hợp nguyên liệu...
                </>
              ) : (
                <>
                  <ShoppingBasket className="h-4 w-4" />
                  Tạo danh sách đi chợ từ thực đơn này
                </>
              )}
            </button>
          </div>

          {mealPlan.meals.map((item, idx) => {
            const isAdded = Boolean(addedIndices[idx]);
            return (
              <div key={idx} className="glass-card rounded-3xl p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-600">
                      {item.mealLabel}
                    </span>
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
                        />
                      )}
                      <h3 className="text-base font-extrabold text-slate-800">{item.foodName}</h3>
                    </div>
                  </div>
                  <span className="rounded-2xl bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-700 shrink-0">
                    {item.calories} kcal
                  </span>
                </div>

                <p className="text-xs text-slate-600 flex items-start gap-1.5">
                  <Utensils className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span>{item.ingredients}</span>
                </p>

                {item.note && (
                  <p className="text-[11px] text-slate-500 italic">💡 {item.note}</p>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <div className="flex gap-2 text-[11px] font-semibold">
                    <span className="text-emerald-700">Đạm {item.protein}g</span>
                    <span className="text-amber-600">Carb {item.carbs}g</span>
                    <span className="text-rose-500">Béo {item.fat}g</span>
                  </div>

                  <button
                    type="button"
                    disabled={isAdded}
                    onClick={() => handleAddMealToLog(item, idx)}
                    className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      isAdded
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-emerald-500 text-white hover:bg-emerald-600 active:scale-95'
                    }`}
                  >
                    {isAdded ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Đã thêm
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" />
                        Thêm vào nhật ký hôm nay
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Saved Shopping List Checklist */}
      {shoppingList.length > 0 && (
        <div className="glass-card rounded-3xl p-5 space-y-3.5 border border-emerald-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBasket className="h-5 w-5 text-emerald-600" />
              <div>
                <h2 className="text-base font-extrabold text-slate-800">
                  Danh sách đi chợ ({shoppingList.filter((i) => i.checked).length}/
                  {shoppingList.length})
                </h2>
                <p className="text-[11px] text-slate-500">
                  Tự động lưu trên máy để mang đi siêu thị
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShoppingList([])}
              className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              title="Xóa danh sách đi chợ"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>

          {(['Thịt / Cá / Trứng', 'Rau củ / Trái cây', 'Gia vị / Đồ khô'] as const).map(
            (cat) => {
              const items = shoppingList.filter((i) => i.category === cat);
              if (items.length === 0) return null;
              return (
                <div key={cat} className="space-y-1.5">
                  <p className="text-xs font-bold text-emerald-700">{cat}</p>
                  <div className="space-y-1.5">
                    {items.map((item) => (
                      <label
                        key={item.id}
                        className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2 cursor-pointer transition ${
                          item.checked
                            ? 'bg-slate-50 border-slate-100 opacity-65'
                            : 'bg-white/90 border-slate-200 hover:border-emerald-300'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={item.checked}
                            onChange={() => toggleShoppingItem(item.id)}
                            className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                          />
                          <span
                            className={`text-xs font-bold truncate ${
                              item.checked ? 'line-through text-slate-400' : 'text-slate-800'
                            }`}
                          >
                            {item.name}
                          </span>
                        </div>
                        <span
                          className={`text-[11px] font-semibold shrink-0 ${
                            item.checked ? 'line-through text-slate-400' : 'text-emerald-700'
                          }`}
                        >
                          {item.quantity}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              );
            }
          )}
        </div>
      )}
    </div>
  );
}
