import type {
  AIMealItem,
  BodyMetrics,
  CycleStatus,
  GoalType,
  UserProfile,
} from '../types/nutrition';
import { getEffectiveAge } from './calculations';
import type { LunarDateInfo } from './lunarCalendar';
import type { WeatherInfo } from '../hooks/useWeather';

interface MealTemplate {
  mealType: AIMealItem['mealType'];
  mealLabel: string;
  share: number; // fraction of daily targetCalories
  foodName: string;
  baseCalories: number;
  baseIngredients: string;
  proteinRatio: number; // % of meal kcal
  carbsRatio: number;
  fatRatio: number;
  note: string;
}

const TEMPLATES_BY_GOAL: Record<GoalType, MealTemplate[]> = {
  lose: [
    {
      mealType: 'breakfast',
      mealLabel: 'Bữa Sáng',
      share: 0.25,
      foodName: 'Phở gà ta ít bánh phở & nhiều rau thơm',
      baseCalories: 360,
      baseIngredients: '100g bánh phở, 120g ức gà xé, giá đỗ, hành lá, nước dùng thanh',
      proteinRatio: 0.3,
      carbsRatio: 0.45,
      fatRatio: 0.25,
      note: 'Giảm tinh bột buổi sáng, no lâu mà nhẹ bụng.',
    },
    {
      mealType: 'lunch',
      mealLabel: 'Bữa Trưa',
      share: 0.36,
      foodName: 'Cơm gạo lứt ức gà áp chảo & bông cải xanh',
      baseCalories: 500,
      baseIngredients: '120g cơm gạo lứt, 160g ức gà, 150g bông cải xanh luộc',
      proteinRatio: 0.36,
      carbsRatio: 0.4,
      fatRatio: 0.24,
      note: 'Giàu đạm nạc giữ cơ khi giảm cân.',
    },
    {
      mealType: 'dinner',
      mealLabel: 'Bữa Tối',
      share: 0.27,
      foodName: 'Cá hồi / cá thu áp chảo & salad rau trộn dầu giấm',
      baseCalories: 380,
      baseIngredients: '140g phi lê cá, 200g xà lách cà chua dưa leo, 1 thìa dầu oliu',
      proteinRatio: 0.34,
      carbsRatio: 0.26,
      fatRatio: 0.4,
      note: 'Bữa tối nhẹ tinh bột giúp ngủ ngon và đốt mỡ tốt.',
    },
    {
      mealType: 'snack',
      mealLabel: 'Bữa Phụ',
      share: 0.12,
      foodName: 'Sữa chua Hy Lạp không đường & hạt chia / táo xanh',
      baseCalories: 160,
      baseIngredients: '1 hũ sữa chua ít đường, 1 thìa hạt chia, 1/2 quả táo',
      proteinRatio: 0.3,
      carbsRatio: 0.45,
      fatRatio: 0.25,
      note: 'Giảm cảm giác thèm ngọt buổi chiều.',
    },
  ],
  maintain: [
    {
      mealType: 'breakfast',
      mealLabel: 'Bữa Sáng',
      share: 0.26,
      foodName: 'Bún mọc / Bún chả cá thanh đạm & rau sống',
      baseCalories: 430,
      baseIngredients: '130g bún tươi, 120g chả cá/thịt nạc, rau xà lách, giá đỗ',
      proteinRatio: 0.28,
      carbsRatio: 0.46,
      fatRatio: 0.26,
      note: 'Cân bằng năng lượng cho buổi sáng làm việc hiệu quả.',
    },
    {
      mealType: 'lunch',
      mealLabel: 'Bữa Trưa',
      share: 0.36,
      foodName: 'Cơm trắng / gạo lứt, thịt kho trứng & canh rau cải',
      baseCalories: 600,
      baseIngredients: '150g cơm, 130g thịt nạc vai, 1 quả trứng, 1 bát canh cải ngọt',
      proteinRatio: 0.28,
      carbsRatio: 0.45,
      fatRatio: 0.27,
      note: 'Đủ 4 nhóm chất truyền thống Việt Nam.',
    },
    {
      mealType: 'dinner',
      mealLabel: 'Bữa Tối',
      share: 0.28,
      foodName: 'Tôm rim nhạt, đậu phụ hấp & rau muống luộc',
      baseCalories: 460,
      baseIngredients: '140g tôm tươi, 100g đậu phụ non, 150g rau muống, 100g cơm',
      proteinRatio: 0.32,
      carbsRatio: 0.4,
      fatRatio: 0.28,
      note: 'Nhẹ nhàng, dễ tiêu hóa vào buổi tối.',
    },
    {
      mealType: 'snack',
      mealLabel: 'Bữa Phụ',
      share: 0.1,
      foodName: 'Sinh tố bơ ít đường hoặc 1 quả chuối + hạt hạnh nhân',
      baseCalories: 170,
      baseIngredients: '1 quả chuối vừa, 12g hạnh nhân rang',
      proteinRatio: 0.16,
      carbsRatio: 0.5,
      fatRatio: 0.34,
      note: 'Bổ sung kali và chất béo tốt.',
    },
  ],
  gain: [
    {
      mealType: 'breakfast',
      mealLabel: 'Bữa Sáng',
      share: 0.26,
      foodName: 'Bánh mì ốp la 2 trứng, ức gà xé & 1 ly sữa tươi không đường',
      baseCalories: 560,
      baseIngredients: '1 ổ bánh mì nguyên cám, 2 trứng gà, 80g ức gà, 200ml sữa tươi',
      proteinRatio: 0.3,
      carbsRatio: 0.42,
      fatRatio: 0.28,
      note: 'Nạp đạm và tinh bột chất lượng cao ngay đầu ngày.',
    },
    {
      mealType: 'lunch',
      mealLabel: 'Bữa Trưa',
      share: 0.35,
      foodName: 'Cơm gạo lứt bò xào bông cải & 1 bát canh bí đỏ',
      baseCalories: 760,
      baseIngredients: '220g cơm, 180g thịt thăn bò, 150g bông cải, 1 bát canh bí đỏ',
      proteinRatio: 0.32,
      carbsRatio: 0.44,
      fatRatio: 0.24,
      note: 'Giàu creatin tự nhiên và sắt hỗ trợ tăng cơ.',
    },
    {
      mealType: 'dinner',
      mealLabel: 'Bữa Tối',
      share: 0.27,
      foodName: 'Cá basa / cá hồi áp chảo, khoai lang nướng & rau củ luộc',
      baseCalories: 580,
      baseIngredients: '180g cá, 180g khoai lang, 150g đậu bắp & cà rốt luộc',
      proteinRatio: 0.3,
      carbsRatio: 0.4,
      fatRatio: 0.3,
      note: 'Phục hồi cơ bắp sau tập luyện.',
    },
    {
      mealType: 'snack',
      mealLabel: 'Bữa Phụ',
      share: 0.12,
      foodName: 'Yến mạch sữa chua, chuối & bơ đậu phộng',
      baseCalories: 260,
      baseIngredients: '40g yến mạch, 1 hũ sữa chua, 1 quả chuối, 1 thìa bơ đậu phộng',
      proteinRatio: 0.22,
      carbsRatio: 0.5,
      fatRatio: 0.28,
      note: 'Bữa phụ giàu năng lượng sạch.',
    },
  ],
};

export interface InstantMealSuggestionResult {
  age: number;
  ageGroupLabel: string;
  bmiStatusLabel: string;
  bmiBadgeClass: string;
  summary: string;
  meals: AIMealItem[];
}

export function generateInstantMealSuggestions(
  profile: UserProfile,
  metrics: BodyMetrics,
  context?: {
    lunarInfo?: LunarDateInfo;
    weather?: WeatherInfo;
    cycleStatus?: CycleStatus | null;
  }
): InstantMealSuggestionResult {
  const age = getEffectiveAge(profile);

  // Determine BMI-aware diet strategy per member
  const isUnderweight = metrics.bmi < 18.5;
  const isOverweight = metrics.bmi >= 23;

  let effectiveGoal: GoalType = profile.goal;
  let bmiStatusLabel = 'Cân đối (Bình thường)';
  let bmiBadgeClass = 'bg-emerald-100 text-emerald-700';
  let bmiAdvice = 'Duy trì thực đơn cân bằng 30% Đạm - 40% Tinh bột - 30% Béo.';

  if (isUnderweight) {
    effectiveGoal = 'gain';
    bmiStatusLabel = `Suy dinh dưỡng / Thiếu cân (BMI ${metrics.bmi})`;
    bmiBadgeClass = 'bg-sky-100 text-sky-800';
    bmiAdvice =
      'Chế độ phục hồi dinh dưỡng: tăng đạm dễ hấp thu (trứng, sữa, cá, thịt nạc), chất béo tốt (bơ, hạt) và ăn đủ 4 bữa/ngày.';
  } else if (isOverweight) {
    effectiveGoal = 'lose';
    bmiStatusLabel =
      metrics.bmi >= 25
        ? `Béo phì (BMI ${metrics.bmi})`
        : `Thừa cân (BMI ${metrics.bmi})`;
    bmiBadgeClass = 'bg-amber-100 text-amber-800';
    bmiAdvice =
      'Chế độ kiểm soát thừa cân: giảm tinh bột trắng & đồ ngọt, ưu tiên gạo lứt, rau xanh giàu xơ, đạm nạc và ăn tối nhẹ trước 19h30.';
  }

  const templates = TEMPLATES_BY_GOAL[effectiveGoal] || TEMPLATES_BY_GOAL.maintain;

  let ageGroupLabel = 'Trưởng thành (18–49 tuổi)';
  let ageTip = 'Ưu tiên đủ đạm nạc và cân đối 3 nhóm Macro.';
  if (age < 18) {
    ageGroupLabel = 'Tuổi phát triển (<18 tuổi)';
    ageTip = 'Tăng cường đạm, canxi từ sữa/trứng/cá để phát triển chiều cao.';
  } else if (age >= 50) {
    ageGroupLabel = 'Trung niên & Cao tuổi (50+ tuổi)';
    ageTip = 'Ưu tiên món mềm dễ tiêu, ít muối và tăng chất xơ rau xanh.';
  }

  const extraNotes: string[] = [bmiAdvice, ageTip];
  if (context?.lunarInfo?.isVegetarianDay) {
    extraNotes.push('Hôm nay là Mùng 1/Rằm Âm lịch: có thể thay thịt cá bằng đậu phụ & nấm.');
  }
  if (context?.weather?.isColdWeather) {
    extraNotes.push(`Trời lạnh (${context.weather.temperatureC}°C): ưu tiên ăn nóng, thêm gừng ấm bụng.`);
  } else if (context?.weather?.isHotWeather) {
    extraNotes.push(`Trời nóng (${context.weather.temperatureC}°C): ưu tiên món thanh mát và uống đủ ${metrics.targetWaterMl + 300}ml nước.`);
  }
  if (context?.cycleStatus?.phaseKey === 'menstrual') {
    extraNotes.push('Đang kỳ kinh nguyệt: ưu tiên thịt bò/rau bina giàu Sắt & đồ ấm.');
  }

  const meals: AIMealItem[] = templates.map((tpl) => {
    const targetMealCal = Math.round(metrics.targetCalories * tpl.share);
    const scale = Number((targetMealCal / tpl.baseCalories).toFixed(2));
    const protein = Math.round((targetMealCal * tpl.proteinRatio) / 4);
    const carbs = Math.round((targetMealCal * tpl.carbsRatio) / 4);
    const fat = Math.round((targetMealCal * tpl.fatRatio) / 9);

    let foodName = tpl.foodName;
    if (context?.lunarInfo?.isVegetarianDay && tpl.mealType === 'dinner') {
      foodName = 'Đậu phụ sốt nấm đông cô & rau củ luộc (Gợi ý chay Rằm/Mùng 1)';
    }

    return {
      mealType: tpl.mealType,
      mealLabel: tpl.mealLabel,
      foodName,
      ingredients: `${tpl.baseIngredients} (Khẩu phần gợi ý ~${scale}x chuẩn cho ${profile.weightKg}kg)`,
      calories: targetMealCal,
      protein,
      carbs,
      fat,
      colorTag: tpl.mealType === 'snack' && profile.goal === 'gain' ? 'yellow' : 'green',
      note: tpl.note,
    };
  });

  return {
    age,
    ageGroupLabel,
    bmiStatusLabel,
    bmiBadgeClass,
    summary: `Cho ${profile.name || 'thành viên'} (${age} tuổi • ${profile.heightCm}cm • ${profile.weightKg}kg • ${metrics.targetCalories} kcal/ngày). ${extraNotes.join(' ')}`,
    meals,
  };
}
