import { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ImagePlus,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  BodyMetrics,
  CycleStatus,
  FoodEntry,
  FoodScanResult,
  MealType,
  UserProfile,
} from '../types/nutrition';
import { MEAL_TYPE_LABELS } from '../utils/calculations';
import { analyzeFoodImage, compressImageToBase64 } from '../services/geminiService';

interface FoodScannerModalProps {
  isOpen: boolean;
  apiKey: string;
  profile: UserProfile;
  metrics: BodyMetrics;
  cycleStatus?: CycleStatus | null;
  onClose: () => void;
  onSaveFood: (entry: Omit<FoodEntry, 'id' | 'createdAt'>) => void;
}

export function FoodScannerModal({
  isOpen,
  apiKey,
  profile,
  metrics,
  cycleStatus,
  onClose,
  onSaveFood,
}: FoodScannerModalProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FoodScanResult | null>(null);

  const [multiplier, setMultiplier] = useState<number>(1);
  const [customCalories, setCustomCalories] = useState<number>(0);
  const [selectedMealType, setSelectedMealType] = useState<MealType>(() => {
    const h = new Date().getHours();
    if (h < 10) return 'breakfast';
    if (h < 14) return 'lunch';
    if (h < 20) return 'dinner';
    return 'snack';
  });

  if (!isOpen) return null;

  const resetState = () => {
    setPreviewUrl(null);
    setIsScanning(false);
    setError(null);
    setResult(null);
    setMultiplier(1);
    setCustomCalories(0);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setResult(null);
    setIsScanning(true);

    try {
      const compressed = await compressImageToBase64(file, 800);
      setPreviewUrl(compressed.dataUrl);

      const scanData = await analyzeFoodImage(
        compressed.base64,
        compressed.mimeType,
        apiKey,
        profile,
        metrics,
        cycleStatus
      );

      setResult(scanData);
      setMultiplier(1);
      setCustomCalories(scanData.calories);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể phân tích hình ảnh.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleMultiplierChange = (mult: number) => {
    setMultiplier(mult);
    if (result) {
      setCustomCalories(Math.round(result.calories * mult));
    }
  };

  const handleSave = () => {
    if (!result) return;
    const ratio = result.calories > 0 ? customCalories / result.calories : multiplier;
    onSaveFood({
      mealType: selectedMealType,
      foodName: result.foodName,
      portion: multiplier === 1 ? result.portion : `${result.portion} (${multiplier}x)`,
      calories: Math.max(0, Math.round(customCalories)),
      protein: Math.max(0, Math.round(result.protein * ratio)),
      carbs: Math.max(0, Math.round(result.carbs * ratio)),
      fat: Math.max(0, Math.round(result.fat * ratio)),
      colorTag: result.colorTag,
    });
    handleClose();
  };

  const displayProtein = result
    ? Math.max(0, Math.round(result.protein * (result.calories > 0 ? customCalories / result.calories : multiplier)))
    : 0;
  const displayCarbs = result
    ? Math.max(0, Math.round(result.carbs * (result.calories > 0 ? customCalories / result.calories : multiplier)))
    : 0;
  const displayFat = result
    ? Math.max(0, Math.round(result.fat * (result.calories > 0 ? customCalories / result.calories : multiplier)))
    : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-sm p-0 sm:p-4">
      <div className="glass-card w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 max-h-[92vh] overflow-y-auto space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-[#34D399] to-[#10B981] text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-800">
                Quét món ăn bằng AI
              </h2>
              <p className="text-[11px] text-slate-500">
                Nhận diện món Việt & ước lượng dinh dưỡng tức thì
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Hidden file inputs */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileSelected}
          className="hidden"
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileSelected}
          className="hidden"
        />

        {/* Image preview + AI Scanning Animation */}
        {previewUrl ? (
          <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-slate-900 aspect-[4/3]">
            <img
              src={previewUrl}
              alt="Món ăn đang quét"
              className={`h-full w-full object-cover transition-opacity ${
                isScanning ? 'opacity-70' : 'opacity-100'
              }`}
            />
            {isScanning && (
              <>
                {/* Corner scanner brackets */}
                <div className="pointer-events-none absolute inset-4">
                  <div className="absolute top-0 left-0 h-7 w-7 border-t-4 border-l-4 border-emerald-400 rounded-tl-xl" />
                  <div className="absolute top-0 right-0 h-7 w-7 border-t-4 border-r-4 border-emerald-400 rounded-tr-xl" />
                  <div className="absolute bottom-0 left-0 h-7 w-7 border-b-4 border-l-4 border-emerald-400 rounded-bl-xl" />
                  <div className="absolute bottom-0 right-0 h-7 w-7 border-b-4 border-r-4 border-emerald-400 rounded-br-xl" />
                </div>
                {/* Animated laser beam */}
                <div className="animate-scan-beam pointer-events-none absolute inset-x-4 h-1 rounded-full bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_15px_#34D399]" />
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/35 text-white">
                  <div className="rounded-2xl bg-slate-900/75 px-4 py-2.5 text-center backdrop-blur-md">
                    <p className="text-xs font-bold text-emerald-300 animate-pulse">
                      AI đang phân tích món ăn...
                    </p>
                    <p className="text-[10px] text-slate-300 mt-0.5">
                      Đang nén ảnh 800px & ước lượng dinh dưỡng
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="rounded-3xl border-2 border-dashed border-emerald-200 bg-emerald-50/40 p-6 text-center space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <Camera className="h-8 w-8" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-700">
                Chụp hoặc tải ảnh món ăn của bạn
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Hỗ trợ tự động nén ảnh 800px để phân tích siêu tốc
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#34D399] to-[#10B981] py-3 text-xs font-bold text-white shadow-sm hover:opacity-95"
              >
                <Camera className="h-4 w-4" />
                Mở Camera
              </button>
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-2xl border border-emerald-200 bg-white py-3 text-xs font-bold text-emerald-700 hover:bg-emerald-50"
              >
                <ImagePlus className="h-4 w-4" />
                Chọn từ thư viện
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 space-y-2">
            <p className="font-bold">Không thể phân tích</p>
            <p>{error}</p>
            <button
              type="button"
              onClick={resetState}
              className="rounded-xl bg-white px-3 py-1.5 font-bold text-rose-600 border border-rose-200"
            >
              Thử lại ảnh khác
            </button>
          </div>
        )}

        {/* Result Card */}
        {result && !isScanning && (
          <div className="space-y-4 rounded-3xl bg-white/90 border border-emerald-100 p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 mb-1">
                  Kết quả nhận diện AI
                </span>
                <div className="flex items-center gap-2">
                  {result.colorTag && (
                    <span
                      className={`h-3 w-3 rounded-full shrink-0 ${
                        result.colorTag === 'green'
                          ? 'bg-emerald-500'
                          : result.colorTag === 'red'
                          ? 'bg-rose-500'
                          : 'bg-amber-400'
                      }`}
                      title={
                        result.colorTag === 'green'
                          ? 'Lành mạnh'
                          : result.colorTag === 'red'
                          ? 'Nhiều dầu mỡ/đường/calo cao'
                          : 'Ăn vừa phải'
                      }
                    />
                  )}
                  <h3 className="text-lg font-extrabold text-slate-800">{result.foodName}</h3>
                </div>
                <p className="text-xs text-slate-500">Ước lượng: {result.portion}</p>
              </div>
              <button
                type="button"
                onClick={resetState}
                className="text-xs font-semibold text-emerald-600 hover:underline shrink-0"
              >
                Quét lại
              </button>
            </div>

            {/* Advice Box */}
            <div className="rounded-2xl bg-emerald-50/80 border border-emerald-100 p-3 text-xs text-emerald-900">
              💡 <strong>Nhận xét:</strong> {result.advice}
            </div>

            {/* Portion Multiplier & Calorie Edit */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-600">
                  Điều chỉnh khẩu phần
                </label>
                <div className="mt-1 grid grid-cols-3 gap-1.5">
                  {[0.5, 1, 1.5].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleMultiplierChange(m)}
                      className={`rounded-xl py-2 text-xs font-bold border transition ${
                        multiplier === m
                          ? 'bg-emerald-500 text-white border-emerald-500'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {m}x
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-600">
                  Sửa Calo (kcal)
                </label>
                <input
                  type="number"
                  value={customCalories}
                  onChange={(e) => setCustomCalories(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-extrabold text-emerald-700 outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Macro Preview */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-emerald-50/70 py-2">
                <p className="text-[10px] text-slate-500">Đạm</p>
                <p className="text-sm font-extrabold text-emerald-700">{displayProtein}g</p>
              </div>
              <div className="rounded-2xl bg-amber-50/70 py-2">
                <p className="text-[10px] text-slate-500">Tinh bột</p>
                <p className="text-sm font-extrabold text-amber-700">{displayCarbs}g</p>
              </div>
              <div className="rounded-2xl bg-rose-50/70 py-2">
                <p className="text-[10px] text-slate-500">Chất béo</p>
                <p className="text-sm font-extrabold text-rose-600">{displayFat}g</p>
              </div>
            </div>

            {/* Choose Meal Slot */}
            <div>
              <label className="text-[11px] font-semibold text-slate-600">
                Chọn bữa để lưu
              </label>
              <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                {(['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).map((mt) => (
                  <button
                    key={mt}
                    type="button"
                    onClick={() => setSelectedMealType(mt)}
                    className={`rounded-xl py-2 text-[11px] font-bold border transition ${
                      selectedMealType === mt
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {MEAL_TYPE_LABELS[mt].label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSave}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#34D399] to-[#10B981] py-3 text-sm font-bold text-white shadow-md hover:opacity-95 active:scale-[0.99] transition"
            >
              <CheckCircle2 className="h-5 w-5" />
              Lưu vào nhật ký
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
