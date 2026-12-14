import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { FoodColorTag, FoodEntry, MealType } from '../types/nutrition';
import { MEAL_TYPE_LABELS } from '../utils/calculations';
import { parseVoiceFoodLog, type VoiceParsedFoodItem } from '../services/geminiService';

interface VoiceFoodModalProps {
  isOpen: boolean;
  apiKey: string;
  onClose: () => void;
  onSaveFoods: (entries: Omit<FoodEntry, 'id' | 'createdAt'>[]) => void;
}

const COLOR_DOT: Record<FoodColorTag, { cls: string; title: string }> = {
  green: { cls: 'bg-emerald-500', title: 'Xanh: Lành mạnh, ít calo / giàu xơ-đạm' },
  yellow: { cls: 'bg-amber-400', title: 'Vàng: Năng lượng trung bình, ăn vừa phải' },
  red: { cls: 'bg-rose-500', title: 'Đỏ: Nhiều dầu mỡ / đường / calo cao' },
};

export function VoiceFoodModal({
  isOpen,
  apiKey,
  onClose,
  onSaveFoods,
}: VoiceFoodModalProps) {
  const [transcript, setTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<VoiceParsedFoodItem[]>([]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  const defaultMealType: MealType = (() => {
    const h = new Date().getHours();
    if (h < 10) return 'breakfast';
    if (h < 14) return 'lunch';
    if (h < 20) return 'dinner';
    return 'snack';
  })();

  if (!isOpen) return null;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const SpeechRecognitionCtor =
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore
    }
    setIsListening(false);
  };

  const startListening = () => {
    setError(null);
    if (!SpeechRecognitionCtor) {
      setError('Trình duyệt này chưa hỗ trợ thu âm giọng nói. Bạn có thể gõ câu mô tả vào ô bên dưới.');
      return;
    }

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = 'vi-VN';
    recognition.interimResults = true;
    recognition.continuous = false;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (event: any) => {
      let text = '';
      for (let i = 0; i < event.results.length; i++) {
        text += event.results[i][0].transcript;
      }
      setTranscript(text);
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onerror = (event: any) => {
      setIsListening(false);
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setError(`Không thể thu âm (${event.error}). Hãy thử lại hoặc gõ trực tiếp.`);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const handleAnalyzeText = async () => {
    if (!transcript.trim()) {
      setError('Vui lòng nói hoặc nhập món ăn trước khi phân tích.');
      return;
    }
    stopListening();
    setError(null);
    setIsParsing(true);
    try {
      const parsed = await parseVoiceFoodLog(apiKey, transcript.trim(), defaultMealType);
      setItems(parsed);
      if (parsed.length === 0) {
        setError('AI chưa nhận diện được món ăn nào. Bạn thử nói rõ hơn nhé!');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể phân tích giọng nói.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleConfirmAll = () => {
    if (items.length === 0) return;
    onSaveFoods(
      items.map((item) => ({
        mealType: item.mealType,
        foodName: item.foodName,
        portion: item.portion,
        calories: item.calories,
        protein: item.protein,
        carbs: item.carbs,
        fat: item.fat,
        colorTag: item.colorTag,
      }))
    );
    setTranscript('');
    setItems([]);
    onClose();
  };

  const handleClose = () => {
    stopListening();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-sm p-0 sm:p-4">
      <div className="glass-card w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 max-h-[92vh] overflow-y-auto space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-emerald-500 text-white">
              <Mic className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-800">
                Ghi món bằng Giọng nói AI
              </h2>
              <p className="text-[11px] text-slate-500">
                Nói tiếng Việt tự nhiên — AI tự tách từng món & tính Calo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mic Control */}
        <div className="flex flex-col items-center gap-2.5 rounded-3xl bg-emerald-50/60 border border-emerald-100 p-4">
          <button
            type="button"
            onClick={isListening ? stopListening : startListening}
            className={`flex h-16 w-16 items-center justify-center rounded-full text-white shadow-lg transition-all ${
              isListening
                ? 'bg-rose-500 animate-pulse scale-105'
                : 'bg-gradient-to-br from-[#34D399] to-[#10B981] hover:scale-105 active:scale-95'
            }`}
          >
            {isListening ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
          </button>
          <p className="text-xs font-bold text-slate-700">
            {isListening ? 'Đang lắng nghe... Bấm để dừng' : 'Chạm Micro để nói món vừa ăn'}
          </p>
          <p className="text-[10px] text-slate-500 text-center">
            Ví dụ: &quot;Trưa nay ăn 1 bát cơm, 100g thịt kho và 1 đĩa rau muống luộc&quot;
          </p>
        </div>

        {/* Editable Transcript */}
        <div className="space-y-2">
          <textarea
            rows={2}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Nội dung giọng nói sẽ hiện ở đây (hoặc bạn có thể gõ trực tiếp)..."
            className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-emerald-500"
          />
          <button
            type="button"
            disabled={isParsing || !transcript.trim()}
            onClick={handleAnalyzeText}
            className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 transition"
          >
            {isParsing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                AI đang tách món & tính Calo...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Phân tích câu nói bằng AI
              </>
            )}
          </button>
        </div>

        {error && (
          <p className="rounded-2xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
            {error}
          </p>
        )}

        {/* Parsed Food Items */}
        {items.length > 0 && (
          <div className="space-y-2.5">
            <p className="text-xs font-bold text-slate-700">
              Đã tách được {items.length} món — Xác nhận lưu:
            </p>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-white border border-slate-200 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`h-2.5 w-2.5 rounded-full shrink-0 ${COLOR_DOT[item.colorTag].cls}`}
                        title={COLOR_DOT[item.colorTag].title}
                      />
                      <p className="truncate text-xs font-extrabold text-slate-800">
                        {item.foodName}
                      </p>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 shrink-0">
                        {MEAL_TYPE_LABELS[item.mealType].label}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      {item.portion} • Đạm {item.protein}g • Carb {item.carbs}g • Béo {item.fat}g
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="rounded-xl bg-emerald-50 px-2 py-1 text-xs font-extrabold text-emerald-700">
                      {item.calories} kcal
                    </span>
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded-xl p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleConfirmAll}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#34D399] to-[#10B981] py-3 text-sm font-bold text-white shadow-md hover:opacity-95"
            >
              <CheckCircle2 className="h-5 w-5" />
              Lưu tất cả ({items.reduce((s, i) => s + i.calories, 0)} kcal) vào nhật ký
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
