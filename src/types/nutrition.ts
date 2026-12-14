export type Gender = 'male' | 'female';

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';

export type GoalType = 'lose' | 'maintain' | 'gain';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type DietMode = 'Eat Clean' | 'Low-Carb' | 'Keto' | 'Cân bằng';

export type FoodColorTag = 'green' | 'yellow' | 'red';

export interface UserProfile {
  name: string;
  age: number;
  birthDate?: string; // YYYY-MM-DD (auto-calculates age each year)
  gender: Gender;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  activityLevel: ActivityLevel;
  goal: GoalType;
  calorieBanking?: boolean; // Save 10% Mon-Fri, add to Sat-Sun
  onboardingCompleted?: boolean;
}

export interface BodyMetrics {
  bmi: number;
  bmiLabel: string;
  bmiColorClass: string;
  bmiBadgeBg: string;
  bmr: number;
  tdee: number;
  baseTargetCalories: number;
  targetCalories: number;
  calorieBankingDelta: number; // negative Mon-Fri, positive Sat-Sun, 0 if off
  targetProtein: number; // grams (30%)
  targetCarbs: number;   // grams (40%)
  targetFat: number;     // grams (30%)
  targetWaterMl: number; // weight * 35 (+350 if active)
}

export interface FoodEntry {
  id: string;
  mealType: MealType;
  foodName: string;
  portion: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  colorTag?: FoodColorTag;
  createdAt: number;
  imageThumb?: string;
}

export interface ExerciseEntry {
  id: string;
  activityName: string;
  durationMinutes: number;
  caloriesBurned: number;
  createdAt: number;
}

export interface WatchHealthData {
  steps: number;
  activeCalories: number;
  distanceKm: number;
  heartRateAvg?: number;
  source: 'google-fit' | 'ai-screenshot' | 'manual';
  updatedAt: number;
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  meals: FoodEntry[];
  exercises?: ExerciseEntry[];
  watchData?: WatchHealthData;
  waterMl: number;
}

export interface WeightRecord {
  date: string; // YYYY-MM-DD
  weightKg: number;
}

export interface WaterReminderSettings {
  enabled: boolean;
  intervalMinutes: 45 | 60 | 90;
  lastNotifiedAt?: number;
}

export interface FirebaseConfigData {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

export interface AppSettings {
  geminiApiKey: string;
  firebaseConfig: FirebaseConfigData | null;
}

export interface FoodScanResult {
  foodName: string;
  portion: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  colorTag?: FoodColorTag;
  advice: string;
}

export interface AIMealItem {
  mealType: MealType;
  mealLabel: string;
  foodName: string;
  ingredients: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  colorTag?: FoodColorTag;
  note?: string;
}

export interface AIMealPlan {
  dietMode: DietMode;
  totalCalories: number;
  summary: string;
  meals: AIMealItem[];
}

export type FastingProtocol = '16:8' | '14:10' | '18:6';

export interface FastingState {
  enabled: boolean;
  protocol: FastingProtocol;
  startTime: number | null; // epoch ms when current fast (or cycle) started
}

export interface CustomFood {
  id: string;
  name: string;
  ingredients: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  createdAt: number;
}

export interface OwnerAccount {
  id: string;
  name: string;
  email: string;
  password?: string;
  avatarUrl?: string;
  authType: 'local' | 'google' | 'firebase-email';
}

export interface CycleData {
  lastPeriodStart: string; // YYYY-MM-DD
  cycleLengthDays: number; // default 28
}

export type CyclePhaseKey = 'menstrual' | 'follicular' | 'ovulation' | 'luteal';

export interface CycleStatus {
  dayOfCycle: number;
  cycleLengthDays: number;
  phaseKey: CyclePhaseKey;
  phaseLabel: string;
  nutritionTip: string;
  daysUntilNext: number;
  nextPeriodDate: string;
}

export interface TrackedMember {
  id: string;
  name: string;
  role: string; // e.g. 'Chính chủ', 'Gia đình', 'Khách hàng', 'Học viên'
  avatarColor: string;
  profile: UserProfile;
  fastingState: FastingState;
  cycleData?: CycleData;
  dailyLogs: Record<string, DailyLog>;
  weightHistory: WeightRecord[];
  createdAt: number;
}

export interface ShoppingItem {
  id: string;
  name: string;
  quantity: string;
  category: 'Thịt / Cá / Trứng' | 'Rau củ / Trái cây' | 'Gia vị / Đồ khô';
  checked: boolean;
}

export interface BiometricLockSettings {
  enabled: boolean;
  credentialId: string | null;
  pinCode: string; // 4-digit fallback PIN
}

export interface CalendarReminder {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  title: string;
  note?: string;
  notifyEnabled: boolean;
  completed: boolean;
  notifiedAt?: number;
  createdAt: number;
}
