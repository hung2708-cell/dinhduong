import type {
  ActivityLevel,
  BodyMetrics,
  CycleData,
  CycleStatus,
  GoalType,
  MealType,
  UserProfile,
} from '../types/nutrition';

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
};

export const ACTIVITY_LABELS: Record<ActivityLevel, { label: string; desc: string }> = {
  sedentary: { label: 'Ít vận động', desc: 'Ngồi nhiều, ít tập thể dục' },
  light: { label: 'Nhẹ', desc: 'Tập nhẹ 1–3 buổi/tuần' },
  moderate: { label: 'Vừa', desc: 'Vận động 3–5 buổi/tuần' },
  active: { label: 'Năng động', desc: 'Tập nặng 6–7 buổi/tuần' },
};

export const GOAL_LABELS: Record<GoalType, { label: string; deltaText: string }> = {
  lose: { label: 'Giảm cân', desc: 'TDEE - 400 kcal', deltaText: '-400 kcal/ngày' } as unknown as {
    label: string;
    deltaText: string;
  },
  maintain: { label: 'Giữ dáng', deltaText: 'Bằng TDEE' },
  gain: { label: 'Tăng cơ', deltaText: '+300 kcal/ngày' },
};

export const MEAL_TYPE_LABELS: Record<MealType, { label: string; icon: string }> = {
  breakfast: { label: 'Bữa Sáng', icon: '🌅' },
  lunch: { label: 'Bữa Trưa', icon: '☀️' },
  dinner: { label: 'Bữa Tối', icon: '🌙' },
  snack: { label: 'Bữa Phụ', icon: '🍎' },
};

/**
 * Calculate Asian-standard BMI and label
 */
export function evaluateAsianBMI(weightKg: number, heightCm: number) {
  const heightM = Math.max(heightCm / 100, 0.5);
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));

  if (bmi < 18.5) {
    return {
      bmi,
      bmiLabel: 'Thiếu cân (Chuẩn Châu Á)',
      bmiColorClass: 'text-sky-600',
      bmiBadgeBg: 'bg-sky-100 text-sky-700 border-sky-200',
    };
  }
  if (bmi < 23) {
    return {
      bmi,
      bmiLabel: 'Bình thường (Chuẩn Châu Á)',
      bmiColorClass: 'text-emerald-600',
      bmiBadgeBg: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    };
  }
  if (bmi < 25) {
    return {
      bmi,
      bmiLabel: 'Thừa cân (Chuẩn Châu Á)',
      bmiColorClass: 'text-amber-600',
      bmiBadgeBg: 'bg-amber-100 text-amber-700 border-amber-200',
    };
  }
  return {
    bmi,
    bmiLabel: 'Béo phì (Chuẩn Châu Á)',
    bmiColorClass: 'text-rose-600',
    bmiBadgeBg: 'bg-rose-100 text-rose-700 border-rose-200',
  };
}

/**
 * Calculate exact age in years from YYYY-MM-DD birthDate.
 * Automatically increments each year on the birthday.
 */
export function calculateAgeFromBirthDate(birthDate: string, fallbackAge = 25): number {
  if (!birthDate) return fallbackAge;
  const parts = birthDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return fallbackAge;
  const [by, bm, bd] = parts;
  const today = new Date();
  let age = today.getFullYear() - by;
  const mDiff = today.getMonth() + 1 - bm;
  if (mDiff < 0 || (mDiff === 0 && today.getDate() < bd)) {
    age -= 1;
  }
  return Math.max(1, Math.min(120, age));
}

export function getEffectiveAge(profile: UserProfile): number {
  if (profile.birthDate) {
    return calculateAgeFromBirthDate(profile.birthDate, profile.age || 25);
  }
  return Math.max(profile.age || 25, 10);
}

/**
 * Calculate all body metrics using Mifflin-St Jeor, user goals, and optional Calorie Banking
 */
export function calculateBodyMetrics(
  profile: UserProfile,
  dateISO?: string
): BodyMetrics {
  const weight = Math.max(profile.weightKg || 60, 25);
  const height = Math.max(profile.heightCm || 165, 100);
  const age = getEffectiveAge(profile);

  const bmiInfo = evaluateAsianBMI(weight, height);

  // Mifflin-St Jeor Equation
  const baseBmr = 10 * weight + 6.25 * height - 5 * age;
  const bmr = Math.round(profile.gender === 'male' ? baseBmr + 5 : baseBmr - 161);

  const multiplier = ACTIVITY_MULTIPLIERS[profile.activityLevel] ?? 1.375;
  const tdee = Math.round(bmr * multiplier);

  let baseTargetCalories = tdee;
  if (profile.goal === 'lose') baseTargetCalories = Math.max(1200, tdee - 400);
  if (profile.goal === 'gain') baseTargetCalories = tdee + 300;

  let targetCalories = baseTargetCalories;
  let calorieBankingDelta = 0;

  if (profile.calorieBanking) {
    const refDate = dateISO ? new Date(`${dateISO}T00:00:00`) : new Date();
    const dayOfWeek = refDate.getDay(); // 0=Sun, 6=Sat, 1..5=Mon..Fri
    const weekdaySavings = Math.round(baseTargetCalories * 0.1);
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      // Split 5 weekdays of savings equally across Sat & Sun (+25% each)
      calorieBankingDelta = Math.round((weekdaySavings * 5) / 2);
      targetCalories = baseTargetCalories + calorieBankingDelta;
    } else {
      calorieBankingDelta = -weekdaySavings;
      targetCalories = Math.max(1100, baseTargetCalories - weekdaySavings);
    }
  }

  // Macro split: Protein 30% (4 kcal/g), Carbs 40% (4 kcal/g), Fat 30% (9 kcal/g)
  const targetProtein = Math.round((targetCalories * 0.3) / 4);
  const targetCarbs = Math.round((targetCalories * 0.4) / 4);
  const targetFat = Math.round((targetCalories * 0.3) / 9);

  // Water target: weight * 35ml (+350ml if active)
  const targetWaterMl = Math.round(weight * 35 + (profile.activityLevel === 'active' ? 350 : 0));

  return {
    ...bmiInfo,
    bmr,
    tdee,
    baseTargetCalories,
    targetCalories,
    calorieBankingDelta,
    targetProtein,
    targetCarbs,
    targetFat,
    targetWaterMl,
  };
}

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

export function getYesterdayISO(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return formatDateISO(d);
}

export function getDatesBetweenISO(startISO: string, endISO: string): string[] {
  const result: string[] = [];
  const start = new Date(`${startISO}T00:00:00`);
  const end = new Date(`${endISO}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return result;
  }
  const cur = new Date(start);
  while (cur <= end && result.length < 366) {
    result.push(formatDateISO(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return result;
}

export function getPastDatesISO(days: number): string[] {
  const result: string[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    result.push(formatDateISO(d));
  }
  return result;
}

export function formatShortVNDate(isoDate: string): string {
  const [, m, d] = isoDate.split('-');
  return `${d}/${m}`;
}

export const ACTIVITY_PRESETS: { name: string; icon: string; met: number }[] = [
  { name: 'Chơi Pickleball', icon: '🏓', met: 6.5 },
  { name: 'Đi bộ', icon: '🚶', met: 3.5 },
  { name: 'Chạy bộ', icon: '🏃', met: 8.5 },
  { name: 'Đạp xe', icon: '🚴', met: 7.0 },
  { name: 'Tập Gym', icon: '🏋️', met: 6.0 },
  { name: 'Bơi lội', icon: '🏊', met: 7.5 },
  { name: 'Yoga / Giãn cơ', icon: '🧘', met: 2.8 },
  { name: 'Việc nhà', icon: '🧹', met: 3.0 },
];

export function calculateExerciseCalories(
  met: number,
  weightKg: number,
  durationMinutes: number
): number {
  const safeWeight = Math.max(30, weightKg || 60);
  const safeMins = Math.max(1, durationMinutes || 0);
  return Math.round(met * safeWeight * (safeMins / 60));
}

export function calculateCycleStatus(
  cycleData: CycleData | undefined,
  referenceISO: string
): CycleStatus | null {
  if (!cycleData?.lastPeriodStart) return null;
  const start = new Date(`${cycleData.lastPeriodStart}T00:00:00`);
  const ref = new Date(`${referenceISO}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(ref.getTime())) return null;

  const length = Math.min(45, Math.max(20, cycleData.cycleLengthDays || 28));
  const diffDays = Math.floor((ref.getTime() - start.getTime()) / 86400000);
  if (diffDays < 0) return null;

  const dayOfCycle = (diffDays % length) + 1;
  const daysUntilNext = length - dayOfCycle + 1;

  const nextDate = new Date(ref);
  nextDate.setDate(nextDate.getDate() + daysUntilNext);
  const nextPeriodDate = formatDateISO(nextDate);

  if (dayOfCycle <= 5) {
    return {
      dayOfCycle,
      cycleLengthDays: length,
      phaseKey: 'menstrual',
      phaseLabel: 'Kỳ kinh nguyệt',
      nutritionTip: 'Ưu tiên thực phẩm giàu Sắt (thịt bò, rau bina), món ấm bụng; hạn chế đồ lạnh & nhiều đường.',
      daysUntilNext,
      nextPeriodDate,
    };
  }
  if (dayOfCycle <= 12) {
    return {
      dayOfCycle,
      cycleLengthDays: length,
      phaseKey: 'follicular',
      phaseLabel: 'Giai đoạn nang trứng',
      nutritionTip: 'Tăng cường đạm nạc, rau xanh và tinh bột phức để phục hồi năng lượng.',
      daysUntilNext,
      nextPeriodDate,
    };
  }
  if (dayOfCycle <= 15) {
    return {
      dayOfCycle,
      cycleLengthDays: length,
      phaseKey: 'ovulation',
      phaseLabel: 'Rụng trứng',
      nutritionTip: 'Bổ sung chất xơ, chất chống oxy hóa (trái cây mọng, hạt) và uống đủ nước.',
      daysUntilNext,
      nextPeriodDate,
    };
  }
  return {
    dayOfCycle,
    cycleLengthDays: length,
    phaseKey: 'luteal',
    phaseLabel: 'Giai đoạn hoàng thể',
    nutritionTip: 'Bổ sung Magie, Vitamin B6 (chuối, các loại hạt, cá hồi) giúp giảm mệt mỏi & thèm ngọt.',
    daysUntilNext,
    nextPeriodDate,
  };
}
