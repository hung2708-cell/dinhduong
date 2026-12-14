import type {
  AIMealPlan,
  BodyMetrics,
  CycleStatus,
  DietMode,
  FoodColorTag,
  FoodScanResult,
  MealType,
  ShoppingItem,
  UserProfile,
} from '../types/nutrition';
import type { LunarDateInfo } from '../utils/lunarCalendar';
import type { WeatherInfo } from '../hooks/useWeather';

const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.5-flash'];

function getEndpoint(apiKey: string, model: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    apiKey.trim()
  )}`;
}

async function callGeminiAPI(apiKey: string, payload: unknown): Promise<Record<string, unknown>> {
  let lastStatus = 0;
  let lastErrorText = '';

  for (const model of GEMINI_MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await fetch(getEndpoint(apiKey, model), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        return (await response.json()) as Record<string, unknown>;
      }

      lastStatus = response.status;
      lastErrorText = await response.text();

      // Retry on transient 503/429, or break to next fallback model on 404/503
      if (response.status === 503 || response.status === 429) {
        await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
        continue;
      }
      if (response.status === 404) {
        break;
      }
      throw new Error(`Lỗi Gemini API (${response.status}): ${lastErrorText.slice(0, 160)}`);
    }
  }

  if (lastStatus === 503 || lastStatus === 429) {
    throw new Error(
      `Máy chủ AI đang quá tải tạm thời (${lastStatus}). Vui lòng bấm thử lại sau vài giây.`
    );
  }
  throw new Error(`Lỗi Gemini API (${lastStatus}): ${lastErrorText.slice(0, 160)}`);
}

/**
 * Resize and compress an image file on the client to maxWidth (default 800px)
 * and return Base64 payload (without data URL prefix) + data URL for preview.
 */
export async function compressImageToBase64(
  file: File,
  maxWidth = 800
): Promise<{ base64: string; mimeType: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc file ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File không phải là hình ảnh hợp lệ.'));
      img.onload = () => {
        let targetWidth = img.width;
        let targetHeight = img.height;

        if (targetWidth > maxWidth) {
          targetHeight = Math.round((img.height * maxWidth) / targetWidth);
          targetWidth = maxWidth;
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Trình duyệt không hỗ trợ xử lý ảnh Canvas.'));
          return;
        }

        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        const mimeType = 'image/jpeg';
        const dataUrl = canvas.toDataURL(mimeType, 0.82);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({ base64, mimeType, dataUrl });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

function extractJsonText(rawText: string): string {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return cleaned;
}

export async function analyzeFoodImage(
  base64Image: string,
  mimeType: string,
  apiKey: string,
  profile: UserProfile,
  metrics: BodyMetrics,
  cycleStatus?: CycleStatus | null
): Promise<FoodScanResult> {
  if (!apiKey.trim()) {
    throw new Error('Vui lòng nhập Gemini API Key trong tab Cá nhân → Cài đặt để sử dụng tính năng AI.');
  }

  const goalText =
    profile.goal === 'lose' ? 'Giảm cân' : profile.goal === 'gain' ? 'Tăng cơ' : 'Giữ dáng';

  const cycleContext = cycleStatus
    ? `\nTrạng thái chu kỳ của thành viên nữ: Đang ở ${cycleStatus.phaseLabel} (Ngày ${cycleStatus.dayOfCycle}/${cycleStatus.cycleLengthDays}). Nếu đang trong kỳ kinh nguyệt, hãy lưu ý nhận xét về Sắt, độ ấm bụng hoặc hạn chế đồ lạnh/đường nếu món ăn không phù hợp.`
    : '';

  const prompt = `Bạn là chuyên gia dinh dưỡng Việt Nam. Hãy phân tích hình ảnh món ăn này, nhận diện tên món ăn (ưu tiên tên gọi thuần Việt chính xác nếu là món Việt), ước lượng khẩu phần hợp lý và tính toán dinh dưỡng.
Mục tiêu hiện tại của người dùng: ${goalText} (Mục tiêu ${metrics.targetCalories} kcal/ngày).${cycleContext}

CHỈ TRẢ VỀ DUY NHẤT 1 OBJECT JSON hợp lệ (không thêm markdown, không giải thích ngoài JSON) theo cấu trúc sau:
{
  "foodName": "Tên món ăn bằng tiếng Việt",
  "portion": "Khẩu phần ước lượng (ví dụ: 1 tô vừa ~400g)",
  "calories": 450,
  "protein": 28,
  "carbs": 52,
  "fat": 14,
  "colorTag": "green",
  "advice": "Nhận xét ngắn gọn 1-2 câu bằng tiếng Việt về mức độ phù hợp với mục tiêu ${goalText} của người dùng và gợi ý nhỏ nếu cần."
}
Lưu ý về colorTag (đèn giao thông dinh dưỡng):
- "green": Món lành mạnh, ít calo, giàu chất xơ hoặc đạm nạc.
- "yellow": Năng lượng trung bình, nên ăn lượng vừa phải.
- "red": Nhiều đường, nhiều dầu mỡ chiên rán hoặc calo cao.`;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any = await callGeminiAPI(apiKey, {
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType,
              data: base64Image,
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
    },
  });
  const rawText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!rawText) {
    throw new Error('AI không trả về dữ liệu phân tích. Vui lòng thử ảnh rõ nét hơn.');
  }

  const parsed = JSON.parse(extractJsonText(rawText)) as Partial<FoodScanResult>;
  const validColor: FoodColorTag =
    parsed.colorTag === 'green' || parsed.colorTag === 'yellow' || parsed.colorTag === 'red'
      ? parsed.colorTag
      : 'yellow';
  return {
    foodName: parsed.foodName || 'Món ăn chưa xác định',
    portion: parsed.portion || '1 phần',
    calories: Math.max(0, Math.round(Number(parsed.calories) || 0)),
    protein: Math.max(0, Math.round(Number(parsed.protein) || 0)),
    carbs: Math.max(0, Math.round(Number(parsed.carbs) || 0)),
    fat: Math.max(0, Math.round(Number(parsed.fat) || 0)),
    colorTag: validColor,
    advice:
      parsed.advice ||
      'Hãy cân đối khẩu phần ăn kèm rau xanh và uống đủ nước trong ngày nhé!',
  };
}

export async function generateMealPlan(
  apiKey: string,
  profile: UserProfile,
  metrics: BodyMetrics,
  options: {
    dietMode: DietMode;
    mealsCount: 3 | 4;
    availableIngredients: string;
    dislikedFoods: string;
    lunarInfo?: LunarDateInfo;
    weather?: WeatherInfo;
    cycleStatus?: CycleStatus | null;
  }
): Promise<AIMealPlan> {
  if (!apiKey.trim()) {
    throw new Error('Vui lòng nhập Gemini API Key trong tab Cá nhân → Cài đặt để tạo thực đơn AI.');
  }

  const goalText =
    profile.goal === 'lose' ? 'Giảm cân' : profile.goal === 'gain' ? 'Tăng cơ' : 'Giữ dáng';

  const mealSlots =
    options.mealsCount === 3
      ? '3 bữa gồm: breakfast (Bữa Sáng), lunch (Bữa Trưa), dinner (Bữa Tối)'
      : '4 bữa gồm: breakfast (Bữa Sáng), lunch (Bữa Trưa), dinner (Bữa Tối), snack (Bữa Phụ)';

  const extraContextLines: string[] = [];
  if (options.lunarInfo?.isVegetarianDay && options.lunarInfo.specialLabel) {
    extraContextLines.push(
      `- Ngữ cảnh Lịch Âm: Hôm nay là ${options.lunarInfo.specialLabel} (${options.lunarInfo.formattedShort}). Hãy ưu tiên gợi ý thêm lựa chọn món chay thanh đạm hoặc bữa ăn nhẹ nhàng thuần chay phù hợp ngày lễ Âm lịch.`
    );
  }
  if (options.weather) {
    const weatherHint = options.weather.isColdWeather
      ? 'Trời đang lạnh -> ưu tiên các món nóng, canh súp ấm bụng.'
      : options.weather.isHotWeather
      ? 'Trời đang nóng (>32°C) -> ưu tiên các món thanh mát, dễ tiêu, giàu nước.'
      : 'Thời tiết ôn hòa.';
    extraContextLines.push(
      `- Thời tiết địa phương (${options.weather.locationLabel}): ${options.weather.temperatureC}°C, ${options.weather.conditionLabel}. ${weatherHint}`
    );
  }
  if (options.cycleStatus) {
    extraContextLines.push(
      `- Chu kỳ kinh nguyệt của thành viên nữ: Đang ở ${options.cycleStatus.phaseLabel} (Ngày ${options.cycleStatus.dayOfCycle}/${options.cycleStatus.cycleLengthDays}). ${options.cycleStatus.nutritionTip}`
    );
  }
  const extraContext =
    extraContextLines.length > 0 ? `\nNGỮ CẢNH THÔNG MINH BỔ SUNG:\n${extraContextLines.join('\n')}` : '';

  const prompt = `Bạn là chuyên gia dinh dưỡng Việt Nam. Hãy thiết kế thực đơn 1 ngày thuần Việt, dễ nấu, ngon miệng và khoa học cho người dùng:
- Mục tiêu: ${goalText}
- Chế độ ăn: ${options.dietMode}
- Calo mục tiêu cả ngày: ${metrics.targetCalories} kcal (sai số tối đa ±5%)
- Macro tham khảo: Đạm ${metrics.targetProtein}g, Tinh bột ${metrics.targetCarbs}g, Chất béo ${metrics.targetFat}g
- Số bữa: ${mealSlots}
- Nguyên liệu đang có sẵn (ưu tiên tận dụng nếu có): ${options.availableIngredients.trim() || 'Không giới hạn'}
- Món/thực phẩm không thích hoặc dị ứng (tránh tuyệt đối): ${options.dislikedFoods.trim() || 'Không có'}${extraContext}

CHỈ TRẢ VỀ DUY NHẤT 1 OBJECT JSON hợp lệ theo đúng cấu trúc sau:
{
  "dietMode": "${options.dietMode}",
  "totalCalories": ${metrics.targetCalories},
  "summary": "Tóm tắt ngắn gọn 1-2 câu về định hướng dinh dưỡng của thực đơn hôm nay.",
  "meals": [
    {
      "mealType": "breakfast",
      "mealLabel": "Bữa Sáng",
      "foodName": "Tên món ăn thuần Việt",
      "ingredients": "Định lượng nguyên liệu cụ thể (vd: 150g ức gà, 100g cơm gạo lứt, 150g rau cải)",
      "calories": 420,
      "protein": 32,
      "carbs": 45,
      "fat": 12,
      "colorTag": "green",
      "note": "Mẹo chế biến nhanh 1 câu"
    }
  ]
}
Lưu ý: mealType chỉ được dùng: "breakfast", "lunch", "dinner", "snack". colorTag chỉ được dùng: "green", "yellow", "red".`;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any = await callGeminiAPI(apiKey, {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.6,
      responseMimeType: 'application/json',
    },
  });
  const rawText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!rawText) {
    throw new Error('AI không trả về thực đơn. Vui lòng thử lại.');
  }

  const parsed = JSON.parse(extractJsonText(rawText)) as AIMealPlan;
  const meals = Array.isArray(parsed.meals)
    ? parsed.meals.map((m) => ({
        mealType: (['breakfast', 'lunch', 'dinner', 'snack'].includes(m.mealType)
          ? m.mealType
          : 'lunch') as AIMealPlan['meals'][number]['mealType'],
        mealLabel: m.mealLabel || 'Bữa ăn',
        foodName: m.foodName || 'Món ăn gợi ý',
        ingredients: m.ingredients || '',
        calories: Math.max(0, Math.round(Number(m.calories) || 0)),
        protein: Math.max(0, Math.round(Number(m.protein) || 0)),
        carbs: Math.max(0, Math.round(Number(m.carbs) || 0)),
        fat: Math.max(0, Math.round(Number(m.fat) || 0)),
        colorTag: (m.colorTag === 'green' || m.colorTag === 'yellow' || m.colorTag === 'red'
          ? m.colorTag
          : 'green') as FoodColorTag,
        note: m.note || '',
      }))
    : [];

  const totalCalories = meals.reduce((sum, item) => sum + item.calories, 0);

  return {
    dietMode: options.dietMode,
    totalCalories,
    summary: parsed.summary || 'Thực đơn cân bằng dinh dưỡng phù hợp với mục tiêu của bạn.',
    meals,
  };
}

export async function calculateCustomRecipeNutrition(
  apiKey: string,
  foodName: string,
  ingredients: string
): Promise<{ calories: number; protein: number; carbs: number; fat: number }> {
  if (!apiKey.trim()) {
    throw new Error('Vui lòng nhập Gemini API Key trong tab Cá nhân → Cài đặt để AI tính dinh dưỡng.');
  }

  const prompt = `Bạn là chuyên gia dinh dưỡng Việt Nam. Hãy tính tổng chỉ số dinh dưỡng cho món ăn tự nấu sau:
- Tên món: ${foodName}
- Danh sách nguyên liệu & định lượng: ${ingredients}

CHỈ TRẢ VỀ DUY NHẤT 1 OBJECT JSON hợp lệ (không thêm markdown) theo cấu trúc:
{
  "calories": 420,
  "protein": 38,
  "carbs": 12,
  "fat": 22
}`;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any = await callGeminiAPI(apiKey, {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
    },
  });
  const rawText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!rawText) {
    throw new Error('AI không trả về dữ liệu dinh dưỡng. Vui lòng thử lại.');
  }

  const parsed = JSON.parse(extractJsonText(rawText)) as {
    calories?: number;
    protein?: number;
    carbs?: number;
    fat?: number;
  };

  return {
    calories: Math.max(0, Math.round(Number(parsed.calories) || 0)),
    protein: Math.max(0, Math.round(Number(parsed.protein) || 0)),
    carbs: Math.max(0, Math.round(Number(parsed.carbs) || 0)),
    fat: Math.max(0, Math.round(Number(parsed.fat) || 0)),
  };
}

export interface DeficitSnackSuggestion {
  foodName: string;
  portion: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  reason: string;
}

export async function suggestDeficitFoods(
  apiKey: string,
  profile: UserProfile,
  deficit: { missingCalories: number; missingProtein: number; missingCarbs: number; missingFat: number }
): Promise<DeficitSnackSuggestion[]> {
  if (!apiKey.trim()) {
    throw new Error('Vui lòng nhập Gemini API Key trong tab Cá nhân → Cài đặt.');
  }

  const prompt = `Bạn là chuyên gia dinh dưỡng Việt Nam. Người dùng (${profile.name}, mục tiêu ${profile.goal}) đang bị THIẾU HỤT dinh dưỡng hôm nay:
- Thiếu Calo: ${Math.max(0, deficit.missingCalories)} kcal
- Thiếu Đạm: ${Math.max(0, deficit.missingProtein)}g
- Thiếu Tinh bột: ${Math.max(0, deficit.missingCarbs)}g
- Thiếu Chất béo: ${Math.max(0, deficit.missingFat)}g

Hãy đề xuất 2-3 món ăn nhẹ / bữa phụ thuần Việt dễ tìm, khớp tối đa với lượng Calo và chất còn thiếu.
CHỈ TRẢ VỀ DUY NHẤT 1 MẢNG JSON hợp lệ:
[
  {
    "foodName": "Tên món ăn nhẹ",
    "portion": "Khẩu phần cụ thể",
    "calories": 200,
    "protein": 15,
    "carbs": 18,
    "fat": 6,
    "reason": "Giải thích ngắn gọn 1 câu vì sao phù hợp"
  }
]`;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any = await callGeminiAPI(apiKey, {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.4, responseMimeType: 'application/json' },
  });
  const rawText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
  const parsed = JSON.parse(extractJsonText(rawText)) as DeficitSnackSuggestion[];
  return Array.isArray(parsed) ? parsed.slice(0, 3) : [];
}

export async function adviseSurplusBalance(
  apiKey: string,
  profile: UserProfile,
  surplus: { extraCalories: number; extraCarbs: number; extraFat: number }
): Promise<{ exerciseAdvice: string; nextMealAdvice: string }> {
  if (!apiKey.trim()) {
    throw new Error('Vui lòng nhập Gemini API Key trong tab Cá nhân → Cài đặt.');
  }

  const prompt = `Bạn là chuyên gia dinh dưỡng Việt Nam. Người dùng (${profile.weightKg}kg) hôm nay đã nạp VƯỢT NGƯỠNG:
- Dư Calo: ${Math.max(0, surplus.extraCalories)} kcal
- Dư Tinh bột: ${Math.max(0, surplus.extraCarbs)}g
- Dư Chất béo: ${Math.max(0, surplus.extraFat)}g

Hãy tư vấn ngắn gọn, tích cực (không gây áp lực), chỉ trả về JSON hợp lệ:
{
  "exerciseAdvice": "Gợi ý thời gian và bài tập nhẹ nhàng (đi bộ, đạp xe, Pickleball...) để tiêu hao phần dư hợp lý.",
  "nextMealAdvice": "Gợi ý thực đơn thanh đạm cho bữa tiếp theo hoặc ngày mai để cân bằng lại an toàn."
}`;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any = await callGeminiAPI(apiKey, {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.4, responseMimeType: 'application/json' },
  });
  const rawText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  const parsed = JSON.parse(extractJsonText(rawText)) as {
    exerciseAdvice?: string;
    nextMealAdvice?: string;
  };
  return {
    exerciseAdvice:
      parsed.exerciseAdvice || 'Đi bộ nhanh 30-40 phút hoặc chơi Pickleball nhẹ nhàng để tiêu hao năng lượng dư.',
    nextMealAdvice:
      parsed.nextMealAdvice || 'Bữa tiếp theo ưu tiên rau xanh luộc, ức gà/cá hấp và hạn chế tinh bột nhanh.',
  };
}

export async function generateShoppingList(
  apiKey: string,
  mealPlan: AIMealPlan
): Promise<ShoppingItem[]> {
  if (!apiKey.trim()) {
    throw new Error('Vui lòng nhập Gemini API Key trong tab Cá nhân → Cài đặt.');
  }

  const mealsSummary = mealPlan.meals
    .map((m) => `- ${m.mealLabel}: ${m.foodName} (${m.ingredients})`)
    .join('\n');

  const prompt = `Từ thực đơn 1 ngày sau đây, hãy tách và CỘNG GỘP toàn bộ nguyên liệu cần mua theo 3 nhóm chuẩn ("Thịt / Cá / Trứng", "Rau củ / Trái cây", "Gia vị / Đồ khô") kèm định lượng ước tính:
${mealsSummary}

CHỈ TRẢ VỀ DUY NHẤT 1 MẢNG JSON hợp lệ:
[
  {
    "name": "Ức gà phi lê",
    "quantity": "300g",
    "category": "Thịt / Cá / Trứng"
  }
]
Lưu ý: category chỉ được là 1 trong 3 chuỗi: "Thịt / Cá / Trứng", "Rau củ / Trái cây", "Gia vị / Đồ khô".`;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any = await callGeminiAPI(apiKey, {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
  });
  const rawText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
  const parsed = JSON.parse(extractJsonText(rawText)) as Array<{
    name?: string;
    quantity?: string;
    category?: ShoppingItem['category'];
  }>;

  const validCats: ShoppingItem['category'][] = [
    'Thịt / Cá / Trứng',
    'Rau củ / Trái cây',
    'Gia vị / Đồ khô',
  ];

  return (Array.isArray(parsed) ? parsed : []).map((item, idx) => ({
    id: `shop-${Date.now()}-${idx}`,
    name: item.name || 'Nguyên liệu',
    quantity: item.quantity || 'Vừa đủ',
    category: validCats.includes(item.category as ShoppingItem['category'])
      ? (item.category as ShoppingItem['category'])
      : 'Gia vị / Đồ khô',
    checked: false,
  }));
}

export interface VoiceParsedFoodItem {
  foodName: string;
  portion: string;
  mealType: MealType;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  colorTag: FoodColorTag;
}

export async function parseVoiceFoodLog(
  apiKey: string,
  spokenText: string,
  defaultMealType: MealType
): Promise<VoiceParsedFoodItem[]> {
  if (!apiKey.trim()) {
    throw new Error('Chưa cấu hình Gemini API Key.');
  }

  const prompt = `Bạn là chuyên gia dinh dưỡng Việt Nam. Người dùng vừa nói câu sau để ghi nhật ký ăn uống:
"${spokenText}"

Hãy tách từng món ăn riêng biệt trong câu nói, xác định bữa ăn phù hợp (nếu câu nói không nêu rõ bữa nào thì dùng "${defaultMealType}"), ước lượng khẩu phần, Calo, Đạm, Tinh bột, Béo và gắn nhãn đèn giao thông colorTag ("green": lành mạnh/ít calo/giàu xơ-đạm; "yellow": trung bình/ăn vừa phải; "red": nhiều dầu mỡ/đường/calo cao).

CHỈ TRẢ VỀ DUY NHẤT 1 MẢNG JSON hợp lệ:
[
  {
    "foodName": "Tên món ăn",
    "portion": "1 bát",
    "mealType": "lunch",
    "calories": 200,
    "protein": 4,
    "carbs": 44,
    "fat": 1,
    "colorTag": "yellow"
  }
]`;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any = await callGeminiAPI(apiKey, {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
  });
  const rawText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
  const parsed = JSON.parse(extractJsonText(rawText)) as Array<Partial<VoiceParsedFoodItem>>;

  return (Array.isArray(parsed) ? parsed : []).map((item) => ({
    foodName: item.foodName || 'Món ăn',
    portion: item.portion || '1 phần',
    mealType: (['breakfast', 'lunch', 'dinner', 'snack'].includes(item.mealType || '')
      ? item.mealType
      : defaultMealType) as MealType,
    calories: Math.max(0, Math.round(Number(item.calories) || 0)),
    protein: Math.max(0, Math.round(Number(item.protein) || 0)),
    carbs: Math.max(0, Math.round(Number(item.carbs) || 0)),
    fat: Math.max(0, Math.round(Number(item.fat) || 0)),
    colorTag: (item.colorTag === 'green' || item.colorTag === 'yellow' || item.colorTag === 'red'
      ? item.colorTag
      : 'yellow') as FoodColorTag,
  }));
}

export async function parseVoiceAudioLog(
  apiKey: string,
  base64Audio: string,
  mimeType: string,
  defaultMealType: MealType
): Promise<{ transcript: string; items: VoiceParsedFoodItem[] }> {
  if (!apiKey.trim()) {
    throw new Error('Chưa cấu hình Gemini API Key.');
  }

  const prompt = `Bạn là chuyên gia dinh dưỡng Việt Nam. Hãy nghe đoạn ghi âm tiếng Việt đính kèm, chép lại câu người dùng nói vào "transcript", sau đó tách từng món ăn riêng biệt, xác định bữa ăn phù hợp (mặc định "${defaultMealType}" nếu không nói rõ bữa), ước lượng khẩu phần, Calo, Đạm, Tinh bột, Béo và gắn nhãn colorTag ("green", "yellow", hoặc "red").

CHỈ TRẢ VỀ DUY NHẤT 1 OBJECT JSON hợp lệ:
{
  "transcript": "Nội dung người dùng đã nói",
  "items": [
    {
      "foodName": "Tên món ăn",
      "portion": "1 bát",
      "mealType": "lunch",
      "calories": 200,
      "protein": 4,
      "carbs": 44,
      "fat": 1,
      "colorTag": "yellow"
    }
  ]
}`;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any = await callGeminiAPI(apiKey, {
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType,
              data: base64Audio,
            },
          },
        ],
      },
    ],
    generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
  });

  const rawText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  const parsed = JSON.parse(extractJsonText(rawText)) as {
    transcript?: string;
    items?: Array<Partial<VoiceParsedFoodItem>>;
  };

  const items: VoiceParsedFoodItem[] = (Array.isArray(parsed.items) ? parsed.items : []).map(
    (item) => ({
      foodName: item.foodName || 'Món ăn',
      portion: item.portion || '1 phần',
      mealType: (['breakfast', 'lunch', 'dinner', 'snack'].includes(item.mealType || '')
        ? item.mealType
        : defaultMealType) as MealType,
      calories: Math.max(0, Math.round(Number(item.calories) || 0)),
      protein: Math.max(0, Math.round(Number(item.protein) || 0)),
      carbs: Math.max(0, Math.round(Number(item.carbs) || 0)),
      fat: Math.max(0, Math.round(Number(item.fat) || 0)),
      colorTag: (item.colorTag === 'green' || item.colorTag === 'yellow' || item.colorTag === 'red'
        ? item.colorTag
        : 'yellow') as FoodColorTag,
    })
  );

  return {
    transcript: parsed.transcript || '',
    items,
  };
}

export interface WatchScreenshotResult {
  steps: number;
  activeCalories: number;
  distanceKm: number;
  heartRateAvg?: number;
}

export async function analyzeWatchScreenshot(
  base64Image: string,
  mimeType: string,
  apiKey: string
): Promise<WatchScreenshotResult> {
  if (!apiKey.trim()) {
    throw new Error('Chưa cấu hình Gemini API Key.');
  }

  const prompt = `Bạn là trợ lý trích xuất dữ liệu sức khỏe từ ảnh chụp màn hình ứng dụng đồng hồ/điện thoại (Apple Health, Mi Fitness, Zepp Life, Huawei Health, Garmin, Samsung Health...).
Hãy đọc chính xác các con số trên ảnh và CHỈ TRẢ VỀ DUY NHẤT 1 OBJECT JSON hợp lệ:
{
  "steps": 6540,
  "activeCalories": 280,
  "distanceKm": 4.8,
  "heartRateAvg": 76
}
Lưu ý:
- steps: tổng số bước chân (số nguyên, 0 nếu không thấy).
- activeCalories: lượng calo vận động/đốt cháy (kcal, số nguyên, 0 nếu không thấy).
- distanceKm: quãng đường đi được tính bằng km (số thập phân, 0 nếu không thấy).
- heartRateAvg: nhịp tim trung bình/hiện tại (bpm, số nguyên hoặc null nếu không có trên ảnh).`;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any = await callGeminiAPI(apiKey, {
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType,
              data: base64Image,
            },
          },
        ],
      },
    ],
    generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
  });

  const rawText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!rawText) {
    throw new Error('AI không đọc được dữ liệu từ ảnh chụp màn hình.');
  }

  const parsed = JSON.parse(extractJsonText(rawText)) as Partial<WatchScreenshotResult>;
  return {
    steps: Math.max(0, Math.round(Number(parsed.steps) || 0)),
    activeCalories: Math.max(0, Math.round(Number(parsed.activeCalories) || 0)),
    distanceKm: Math.max(0, Number((Number(parsed.distanceKm) || 0).toFixed(2))),
    heartRateAvg:
      parsed.heartRateAvg && Number(parsed.heartRateAvg) > 0
        ? Math.round(Number(parsed.heartRateAvg))
        : undefined,
  };
}
