import type { DailyLog, UserProfile, WeightRecord } from '../types/nutrition';
import { getPastDatesISO, getTodayISO } from './calculations';

export const DEFAULT_PROFILE: UserProfile = {
  name: 'Minh Anh',
  age: 27,
  gender: 'female',
  heightCm: 162,
  weightKg: 58,
  targetWeightKg: 53,
  activityLevel: 'light',
  goal: 'lose',
  onboardingCompleted: false,
};

export function createSampleData(profile: UserProfile): {
  dailyLogs: Record<string, DailyLog>;
  weightHistory: WeightRecord[];
} {
  const dates = getPastDatesISO(30);
  const today = getTodayISO();
  const dailyLogs: Record<string, DailyLog> = {};
  const weightHistory: WeightRecord[] = [];

  const startWeight = profile.weightKg + 1.8;
  const weightStep = 1.8 / 29;

  dates.forEach((date, idx) => {
    const isToday = date === today;
    const simulatedWeight = Number(
      (startWeight - weightStep * idx + (idx % 3 === 0 ? 0.15 : -0.1)).toFixed(1)
    );

    if (idx % 2 === 0 || isToday) {
      weightHistory.push({
        date,
        weightKg: isToday ? profile.weightKg : simulatedWeight,
      });
    }

    if (isToday) {
      dailyLogs[date] = {
        date,
        waterMl: 1150,
        meals: [
          {
            id: `sample-b-${idx}`,
            mealType: 'breakfast',
            foodName: 'Phở gà ta ít bánh phở',
            portion: '1 tô vừa (350g)',
            calories: 380,
            protein: 26,
            carbs: 45,
            fat: 9,
            createdAt: Date.now() - 1000 * 60 * 60 * 4,
          },
          {
            id: `sample-l-${idx}`,
            mealType: 'lunch',
            foodName: 'Cơm gạo lứt ức gà áp chảo & bông cải xanh',
            portion: '1 phần (400g)',
            calories: 490,
            protein: 42,
            carbs: 52,
            fat: 12,
            createdAt: Date.now() - 1000 * 60 * 60 * 1,
          },
          {
            id: `sample-s-${idx}`,
            mealType: 'snack',
            foodName: 'Sữa chua Hy Lạp & hạt chia',
            portion: '1 hũ (150g)',
            calories: 145,
            protein: 12,
            carbs: 11,
            fat: 5,
            createdAt: Date.now() - 1000 * 60 * 30,
          },
        ],
      };
    } else {
      // Realistic varied history for charts
      const calVariance = ((idx * 137) % 520) - 240;
      const baseCal = 1520 + calVariance;
      const waterBase = idx % 4 === 0 ? 1650 : 2150 + ((idx * 90) % 400);

      dailyLogs[date] = {
        date,
        waterMl: waterBase,
        meals: [
          {
            id: `hist-b-${idx}`,
            mealType: 'breakfast',
            foodName: 'Bánh mì ốp la 2 trứng & rau xà lách',
            portion: '1 ổ',
            calories: Math.round(baseCal * 0.28),
            protein: 20,
            carbs: 38,
            fat: 14,
            createdAt: Date.now() - (30 - idx) * 86400000,
          },
          {
            id: `hist-l-${idx}`,
            mealType: 'lunch',
            foodName: 'Cơm tấm sườn nạc bì chả (ít cơm)',
            portion: '1 đĩa',
            calories: Math.round(baseCal * 0.42),
            protein: 36,
            carbs: 58,
            fat: 18,
            createdAt: Date.now() - (30 - idx) * 86400000,
          },
          {
            id: `hist-d-${idx}`,
            mealType: 'dinner',
            foodName: 'Cá hồi áp chảo & salad bơ',
            portion: '1 phần',
            calories: Math.round(baseCal * 0.3),
            protein: 32,
            carbs: 18,
            fat: 16,
            createdAt: Date.now() - (30 - idx) * 86400000,
          },
        ],
      };
    }
  });

  return { dailyLogs, weightHistory };
}
