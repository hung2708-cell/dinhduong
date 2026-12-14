import { useState } from 'react';
import { ChefHat, Loader2, Plus, Sparkles, Trash2, X } from 'lucide-react';
import type { CustomFood, FoodEntry, MealType } from '../types/nutrition';
import { MEAL_TYPE_LABELS } from '../utils/calculations';
import { calculateCustomRecipeNutrition } from '../services/geminiService';

interface AddFoodModalProps {
  mealType: MealType;
  apiKey: string;
  customFoods: CustomFood[];
  onClose: () => void;
  onAddFood: (entry: Omit<FoodEntry, 'id' | 'createdAt'>) => void;
  onSaveCustomFood: (food: Omit<CustomFood, 'id' | 'createdAt'>) => CustomFood;
  onDeleteCustomFood: (id: string) => void;
}

export function AddFoodModal({
  mealType,
  apiKey,
  customFoods,
  onClose,
  onAddFood,
  onSaveCustomFood,
  onDeleteCustomFood,
}: AddFoodModalProps) {
  const [activeTab, setActiveTab] = useState<'quick' | 'custom'>('quick');

  // Quick manual form
  const [newFoodName, setNewFoodName] = useState('');
  const [newPortion, setNewPortion] = useState('1 phần');
  const [newCalories, setNewCalories] = useState(300);
  const [newProtein, setNewProtein] = useState(20);
  const [newCarbs, setNewCarbs] = useState(35);
  const [newFat, setNewFat] = useState(10);

  // Custom recipe form
  const [recipeName, setRecipeName] = useState('');
  const [recipeIngredients, setRecipeIngredients] = useState('');
  const [isCalculating, setIsCalculating] = useState(false);
  const [calcError, setCalcError] = useState<string | null>(null);
  const [calculatedMacros, setCalculatedMacros] = useState<{
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  } | null>(null);

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFoodName.trim()) return;
    onAddFood({
      mealType,
      foodName: newFoodName.trim(),
      portion: newPortion.trim() || '1 phần',
      calories: Math.max(0, Number(newCalories) || 0),
      protein: Math.max(0, Number(newProtein) || 0),
      carbs: Math.max(0, Number(newCarbs) || 0),
      fat: Math.max(0, Number(newFat) || 0),
    });
    onClose();
  };

  const handleAICalculate = async () => {
    if (!recipeName.trim() || !recipeIngredients.trim()) {
      setCalcError('Vui lòng nhập tên món và danh sách nguyên liệu.');
      return;
    }
    setCalcError(null);
    setIsCalculating(true);
    try {
      const res = await calculateCustomRecipeNutrition(
        apiKey,
        recipeName.trim(),
        recipeIngredients.trim()
      );
      setCalculatedMacros(res);
    } catch (err) {
      setCalcError(err instanceof Error ? err.message : 'Không thể tính dinh dưỡng bằng AI.');
    } finally {
      setIsCalculating(false);
    }
  };

  const handleSaveCustomRecipe = (alsoAddToday: boolean) => {
    if (!recipeName.trim() || !calculatedMacros) return;
    const saved = onSaveCustomFood({
      name: recipeName.trim(),
      ingredients: recipeIngredients.trim(),
      ...calculatedMacros,
    });
    if (alsoAddToday) {
      onAddFood({
        mealType,
        foodName: saved.name,
        portion: saved.ingredients,
        calories: saved.calories,
        protein: saved.protein,
        carbs: saved.carbs,
        fat: saved.fat,
      });
      onClose();
      return;
    }
    setRecipeName('');
    setRecipeIngredients('');
    setCalculatedMacros(null);
  };

  const handleQuickAddCustomFood = (cf: CustomFood) => {
    onAddFood({
      mealType,
      foodName: cf.name,
      portion: cf.ingredients || '1 phần tự nấu',
      calories: cf.calories,
      protein: cf.protein,
      carbs: cf.carbs,
      fat: cf.fat,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-sm p-0 sm:p-4">
      <div className="glass-card w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 max-h-[90vh] overflow-y-auto space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-slate-800">
            Thêm món — {MEAL_TYPE_LABELS[mealType].label}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('quick')}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              activeTab === 'quick'
                ? 'bg-white text-emerald-600 shadow-2xs'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Nhập nhanh
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('custom')}
            className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition ${
              activeTab === 'custom'
                ? 'bg-white text-emerald-600 shadow-2xs'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <ChefHat className="h-3.5 w-3.5" />
            Món tự nấu của tôi
          </button>
        </div>

        {activeTab === 'quick' ? (
          <form onSubmit={handleManualAdd} className="space-y-3.5">
            <input
              type="text"
              required
              placeholder="Tên món ăn (vd: Cơm tấm sườn)"
              value={newFoodName}
              onChange={(e) => setNewFoodName(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-slate-500">Khẩu phần</label>
                <input
                  type="text"
                  value={newPortion}
                  onChange={(e) => setNewPortion(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-500">Calo (kcal)</label>
                <input
                  type="number"
                  value={newCalories}
                  onChange={(e) => setNewCalories(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-500">Đạm (g)</label>
                <input
                  type="number"
                  value={newProtein}
                  onChange={(e) => setNewProtein(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-500">Tinh bột (g)</label>
                <input
                  type="number"
                  value={newCarbs}
                  onChange={(e) => setNewCarbs(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <div className="col-span-2">
                <label className="text-[11px] font-semibold text-slate-500">Chất béo (g)</label>
                <input
                  type="number"
                  value={newFat}
                  onChange={(e) => setNewFat(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-2xl bg-gradient-to-r from-[#34D399] to-[#10B981] py-2.5 text-sm font-bold text-white shadow-sm"
            >
              Lưu vào nhật ký
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            {/* Saved custom foods list */}
            {customFoods.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-600">
                  Chọn nhanh món đã lưu (1 chạm)
                </p>
                <div className="max-h-44 overflow-y-auto space-y-2 pr-0.5">
                  {customFoods.map((cf) => (
                    <div
                      key={cf.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-emerald-50/70 border border-emerald-100 p-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => handleQuickAddCustomFood(cf)}
                        className="flex-1 text-left min-w-0"
                      >
                        <p className="truncate text-xs font-bold text-slate-800">{cf.name}</p>
                        <p className="truncate text-[10px] text-slate-500">{cf.ingredients}</p>
                        <p className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                          {cf.calories} kcal • Đạm {cf.protein}g • Carb {cf.carbs}g • Béo {cf.fat}g
                        </p>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleQuickAddCustomFood(cf)}
                          className="rounded-xl bg-emerald-500 p-1.5 text-white hover:bg-emerald-600"
                          title="Thêm ngay"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCustomFood(cf.id)}
                          className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Xóa món mẫu"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Create new custom dish */}
            <div className="rounded-2xl bg-white/80 border border-slate-200 p-3.5 space-y-3">
              <p className="text-xs font-bold text-slate-800">Tạo món tự nấu mới</p>
              <input
                type="text"
                value={recipeName}
                onChange={(e) => setRecipeName(e.target.value)}
                placeholder="Tên món (vd: Ức gà áp chảo của tôi)"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
              />
              <textarea
                rows={2}
                value={recipeIngredients}
                onChange={(e) => setRecipeIngredients(e.target.value)}
                placeholder="Nguyên liệu (vd: 200g ức gà, 1 thìa dầu oliu, 100g bông cải xanh)"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
              />

              <button
                type="button"
                disabled={isCalculating}
                onClick={handleAICalculate}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500/15 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-500/25 disabled:opacity-60"
              >
                {isCalculating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    AI đang tính dinh dưỡng...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    AI Tính dinh dưỡng
                  </>
                )}
              </button>

              {calcError && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-[11px] text-rose-600">
                  {calcError}
                </p>
              )}

              {calculatedMacros && (
                <div className="space-y-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200 p-3">
                  <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                    <div>
                      <p className="text-slate-500">Calo</p>
                      <p className="font-extrabold text-emerald-700">{calculatedMacros.calories}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Đạm</p>
                      <p className="font-bold text-slate-800">{calculatedMacros.protein}g</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Carb</p>
                      <p className="font-bold text-slate-800">{calculatedMacros.carbs}g</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Béo</p>
                      <p className="font-bold text-slate-800">{calculatedMacros.fat}g</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleSaveCustomRecipe(false)}
                      className="rounded-xl border border-emerald-300 bg-white py-2 text-[11px] font-bold text-emerald-700 hover:bg-emerald-50"
                    >
                      Lưu vào danh sách
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveCustomRecipe(true)}
                      className="rounded-xl bg-emerald-600 py-2 text-[11px] font-bold text-white hover:bg-emerald-700"
                    >
                      Lưu & Thêm ngay
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
