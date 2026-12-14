import { useEffect, useState } from 'react';
import type { Auth, User } from 'firebase/auth';
import {
  Activity,
  CalendarHeart,
  Check,
  Cloud,
  CloudOff,
  Fingerprint,
  Flame,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  Scale,
  Trash2,
  UserCheck,
  Users,
  Utensils,
  Watch,
} from 'lucide-react';
import type {
  ActivityLevel,
  BiometricLockSettings,
  BodyMetrics,
  CycleData,
  CycleStatus,
  FoodEntry,
  Gender,
  GoalType,
  OwnerAccount,
  TrackedMember,
  UserProfile,
  WatchHealthData,
} from '../types/nutrition';
import {
  ACTIVITY_LABELS,
  calculateAgeFromBirthDate,
  calculateBodyMetrics,
  getEffectiveAge,
  getTodayISO,
  GOAL_LABELS,
} from '../utils/calculations';
import { generateInstantMealSuggestions } from '../utils/mealSuggestions';
import { BMIChartCard } from './BMIChartCard';
import {
  loginWithEmail,
  loginWithGoogle,
  logoutFirebase,
  registerWithEmail,
} from '../services/firebaseService';
import { isWebAuthnSupported, registerPlatformBiometric } from '../utils/webauthn';
import {
  fetchGoogleFitDailySummary,
  getDefaultGoogleClientId,
  requestGoogleFitToken,
} from '../services/googleFitService';

interface ProfileTabProps {
  ownerAccount: OwnerAccount;
  members: TrackedMember[];
  activeMemberId: string;
  onSelectMember: (id: string) => void;
  onDeleteMember: (id: string) => void;
  onLogoutOwner: () => void;
  profile: UserProfile;
  metrics: BodyMetrics;
  cycleData: CycleData;
  cycleStatus: CycleStatus | null;
  onUpdateCycle: (next: CycleData) => void;
  biometricLock: BiometricLockSettings;
  onUpdateBiometricLock: (next: BiometricLockSettings) => void;
  firebaseAuth: Auth | null;
  firebaseUser: User | null;
  firebaseError: string | null;
  isCloudConnected: boolean;
  onUpdateProfile: (next: UserProfile) => void;
  onAddFood: (entry: Omit<FoodEntry, 'id' | 'createdAt'>) => void;
  onSaveWatchData: (data: WatchHealthData) => void;
  onPushLocalToCloud: () => Promise<void>;
}

export function ProfileTab({
  ownerAccount,
  members,
  activeMemberId,
  onSelectMember,
  onDeleteMember,
  onLogoutOwner,
  profile,
  metrics,
  cycleData,
  cycleStatus,
  onUpdateCycle,
  biometricLock,
  onUpdateBiometricLock,
  firebaseAuth,
  firebaseUser,
  firebaseError,
  isCloudConnected,
  onUpdateProfile,
  onAddFood,
  onSaveWatchData,
  onPushLocalToCloud,
}: ProfileTabProps) {
  // Firebase Auth form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [pinInput, setPinInput] = useState(biometricLock.pinCode || '1234');
  const [bioMsg, setBioMsg] = useState<string | null>(null);
  const [bioErr, setBioErr] = useState<string | null>(null);
  const [bioBusy, setBioBusy] = useState(false);

  // Google Fit device connection state
  const [fitClientId, setFitClientId] = useState(getDefaultGoogleClientId);
  const [fitBusy, setFitBusy] = useState(false);
  const [fitMsg, setFitMsg] = useState<string | null>(null);
  const [fitErr, setFitErr] = useState<string | null>(null);

  const handleConnectGoogleFit = async () => {
    setFitErr(null);
    setFitMsg(null);
    if (fitClientId.trim()) {
      localStorage.setItem('nutrimint_google_fit_client_id', fitClientId.trim());
    }
    setFitBusy(true);
    try {
      const token = await requestGoogleFitToken(fitClientId);
      const summary = await fetchGoogleFitDailySummary(token, getTodayISO());
      onSaveWatchData({
        steps: summary.steps,
        activeCalories: summary.activeCalories,
        distanceKm: summary.distanceKm,
        source: 'google-fit',
        updatedAt: Date.now(),
      });
      setFitMsg(
        `Đã đồng bộ Google Fit hôm nay: ${summary.steps.toLocaleString('vi-VN')} bước • ${summary.activeCalories} kcal • ${summary.distanceKm} km!`
      );
    } catch (err) {
      setFitErr(err instanceof Error ? err.message : 'Không thể kết nối Google Fit.');
    } finally {
      setFitBusy(false);
    }
  };
  const [addedMealsMap, setAddedMealsMap] = useState<Record<string, boolean>>({});

  const instantPlan = generateInstantMealSuggestions(profile, metrics, { cycleStatus });

  // Local text state for numeric inputs so user can clear all digits freely
  const [ageText, setAgeText] = useState(String(profile.age));
  const [heightText, setHeightText] = useState(String(profile.heightCm));
  const [weightText, setWeightText] = useState(String(profile.weightKg));
  const [targetWeightText, setTargetWeightText] = useState(String(profile.targetWeightKg));

  const effectiveAge = getEffectiveAge(profile);

  useEffect(() => {
    setAgeText(String(effectiveAge));
    setHeightText(String(profile.heightCm));
    setWeightText(String(profile.weightKg));
    setTargetWeightText(String(profile.targetWeightKg));
  }, [activeMemberId, effectiveAge, profile.heightCm, profile.weightKg, profile.targetWeightKg]);

  const handleToggleBiometric = async () => {
    setBioErr(null);
    setBioMsg(null);
    if (biometricLock.enabled) {
      onUpdateBiometricLock({ ...biometricLock, enabled: false });
      setBioMsg('Đã tắt khóa sinh trắc học trên thiết bị này.');
      return;
    }

    if (!/^\d{4}$/.test(pinInput)) {
      setBioErr('Vui lòng nhập mã PIN dự phòng gồm đúng 4 chữ số.');
      return;
    }

    setBioBusy(true);
    try {
      let credId = biometricLock.credentialId;
      if (isWebAuthnSupported()) {
        credId = await registerPlatformBiometric(ownerAccount.name);
      }
      onUpdateBiometricLock({
        enabled: true,
        credentialId: credId,
        pinCode: pinInput,
      });
      setBioMsg('Đã bật mở khóa bằng Vân tay / Khuôn mặt & Mã PIN dự phòng!');
    } catch (err) {
      setBioErr(
        err instanceof Error
          ? `${err.message} (Bạn vẫn có thể dùng mã PIN 4 số nếu thiết bị chưa hỗ trợ WebAuthn.)`
          : 'Không thể đăng ký sinh trắc học.'
      );
    } finally {
      setBioBusy(false);
    }
  };

  const handleFieldChange = <K extends keyof UserProfile>(key: K, value: UserProfile[K]) => {
    onUpdateProfile({
      ...profile,
      [key]: value,
      onboardingCompleted: true,
    });
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseAuth) return;
    setAuthBusy(true);
    setAuthError(null);
    setAuthMessage(null);
    localStorage.removeItem('nutrimint_logged_out_v1');
    try {
      if (authMode === 'login') {
        await loginWithEmail(firebaseAuth, email, password);
        setAuthMessage('Đăng nhập thành công! Đang đồng bộ dữ liệu...');
      } else {
        await registerWithEmail(firebaseAuth, email, password);
        setAuthMessage('Tạo tài khoản thành công!');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Lỗi xác thực Firebase');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (!firebaseAuth) return;
    setAuthBusy(true);
    setAuthError(null);
    localStorage.removeItem('nutrimint_logged_out_v1');
    try {
      await loginWithGoogle(firebaseAuth);
      setAuthMessage('Đăng nhập Google thành công!');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Không thể đăng nhập Google');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSyncNow = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await onPushLocalToCloud();
      setAuthMessage('Đã đẩy toàn bộ dữ liệu lên Firestore!');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Đồng bộ thất bại');
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div className="space-y-5 pb-28">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-800">
            Hồ sơ & Chỉ số
          </h1>
          <p className="text-xs text-slate-500">
            Tự động tính BMI, BMR, TDEE & Macro theo thời gian thực
          </p>
        </div>
        <div
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border ${
            isCloudConnected
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-slate-100 text-slate-600 border-slate-200'
          }`}
        >
          {isCloudConnected ? (
            <>
              <Cloud className="h-3.5 w-3.5" />
              <span>Cloud Sync</span>
            </>
          ) : (
            <>
              <CloudOff className="h-3.5 w-3.5" />
              <span>Offline</span>
            </>
          )}
        </div>
      </div>

      {/* Owner & Tracked Members Overview Card (Always Visible) */}
      <div className="glass-card rounded-3xl p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 shrink-0">
              <Users className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-800 truncate">
                Chính chủ: {ownerAccount.name}
              </h2>
              <p className="text-[11px] text-slate-500 truncate">{ownerAccount.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogoutOwner}
            className="flex items-center gap-1 rounded-xl bg-rose-50 border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-100 shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" />
            Đăng xuất
          </button>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold text-slate-600">
            Thành viên cần kiểm tra & theo dõi ({members.length})
          </p>
          {members.map((m) => {
            const mMetrics = calculateBodyMetrics(m.profile);
            const today = getTodayISO();
            const todayLog = m.dailyLogs[today];
            const todayCal = (todayLog?.meals || []).reduce((s, item) => s + item.calories, 0);
            const todayWater = todayLog?.waterMl || 0;
            const isSelected = m.id === activeMemberId;

            return (
              <div
                key={m.id}
                className={`flex items-center justify-between gap-2 rounded-2xl border p-3 transition ${
                  isSelected
                    ? 'bg-emerald-50/90 border-emerald-400 ring-2 ring-emerald-200'
                    : 'bg-white/85 border-slate-200 hover:border-emerald-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectMember(m.id)}
                  className="flex-1 text-left min-w-0"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-slate-800 truncate">
                      {m.name}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                      {m.role}
                    </span>
                    {isSelected && (
                      <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white">
                        Đang xem
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    BMI <strong>{mMetrics.bmi}</strong> • Calo hôm nay:{' '}
                    <strong className="text-emerald-700">
                      {todayCal}/{mMetrics.targetCalories}
                    </strong>{' '}
                    • Nước: <strong className="text-sky-600">{todayWater}ml</strong> • {m.profile.weightKg}kg
                  </p>
                </button>

                {members.length > 1 && m.id !== 'owner-self' && (
                  <button
                    type="button"
                    onClick={() => onDeleteMember(m.id)}
                    className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 shrink-0"
                    title="Xóa thành viên này"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Real-time Body Metrics Summary Card */}
      <div className="glass-card rounded-3xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800">Chỉ số cơ thể Real-time</h2>
              <p className="text-[11px] text-slate-500">Công thức Mifflin-St Jeor & Chuẩn Châu Á</p>
            </div>
          </div>
          <span
            className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${metrics.bmiBadgeBg}`}
          >
            BMI {metrics.bmi} • {metrics.bmiLabel.split(' (')[0]}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5 mb-4">
          <div className="rounded-2xl bg-white/80 p-3 border border-slate-100 text-center">
            <p className="text-[11px] font-medium text-slate-500">BMR</p>
            <p className="text-lg font-extrabold text-slate-800">{metrics.bmr}</p>
            <p className="text-[10px] text-slate-400">kcal/ngày</p>
          </div>
          <div className="rounded-2xl bg-white/80 p-3 border border-slate-100 text-center">
            <p className="text-[11px] font-medium text-slate-500">TDEE</p>
            <p className="text-lg font-extrabold text-slate-800">{metrics.tdee}</p>
            <p className="text-[10px] text-slate-400">kcal/ngày</p>
          </div>
          <div className="rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 p-3 text-center text-white shadow-sm">
            <p className="text-[11px] font-medium text-emerald-50">Calo mục tiêu</p>
            <p className="text-lg font-extrabold">{metrics.targetCalories}</p>
            <p className="text-[10px] text-emerald-100">kcal/ngày</p>
          </div>
        </div>

        <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100 p-3.5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
              <Flame className="h-4 w-4 text-emerald-600" />
              Phân bổ Macro khuyến nghị (30% / 40% / 30%)
            </span>
            <span className="text-xs font-semibold text-sky-700">
              💧 {metrics.targetWaterMl} ml/ngày
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-white px-2 py-2 shadow-2xs">
              <p className="text-[11px] text-slate-500">Đạm (30%)</p>
              <p className="text-sm font-extrabold text-emerald-600">{metrics.targetProtein}g</p>
            </div>
            <div className="rounded-xl bg-white px-2 py-2 shadow-2xs">
              <p className="text-[11px] text-slate-500">Tinh bột (40%)</p>
              <p className="text-sm font-extrabold text-amber-600">{metrics.targetCarbs}g</p>
            </div>
            <div className="rounded-xl bg-white px-2 py-2 shadow-2xs">
              <p className="text-[11px] text-slate-500">Chất béo (30%)</p>
              <p className="text-sm font-extrabold text-rose-500">{metrics.targetFat}g</p>
            </div>
          </div>
        </div>
      </div>

      {/* BMI Classification Chart for Selected Member */}
      <BMIChartCard profile={profile} metrics={metrics} />

      {/* Auto-calculated Daily Meal Suggestions from Age/Height/Weight */}
      <div className="glass-card rounded-3xl p-5 space-y-3 border border-emerald-100">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600">
              <Utensils className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800">
                Gợi ý món ăn phù hợp trong ngày
              </h2>
              <div className="flex flex-wrap items-center gap-1 mt-0.5">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${instantPlan.bmiBadgeClass}`}>
                  {instantPlan.bmiStatusLabel}
                </span>
                <span className="text-[11px] text-slate-500">{instantPlan.ageGroupLabel}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const nextMap: Record<string, boolean> = {};
              instantPlan.meals.forEach((m) => {
                onAddFood({
                  mealType: m.mealType,
                  foodName: m.foodName,
                  portion: m.ingredients,
                  calories: m.calories,
                  protein: m.protein,
                  carbs: m.carbs,
                  fat: m.fat,
                });
                nextMap[m.mealType] = true;
              });
              setAddedMealsMap(nextMap);
            }}
            className="rounded-xl bg-emerald-500 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-2xs hover:bg-emerald-600 shrink-0"
          >
            + Thêm cả ngày
          </button>
        </div>

        <p className="text-[11px] text-emerald-800 bg-emerald-50/70 rounded-2xl px-3 py-2">
          {instantPlan.summary}
        </p>

        <div className="space-y-2">
          {instantPlan.meals.map((m) => {
            const added = Boolean(addedMealsMap[m.mealType]);
            return (
              <div
                key={m.mealType}
                className="flex items-center justify-between gap-2 rounded-2xl bg-white/85 border border-slate-100 p-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-extrabold uppercase text-emerald-600">
                      {m.mealLabel}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">
                      • {m.calories} kcal
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-800 truncate">{m.foodName}</p>
                  <p className="text-[10px] text-slate-500 truncate">{m.ingredients}</p>
                </div>
                <button
                  type="button"
                  disabled={added}
                  onClick={() => {
                    onAddFood({
                      mealType: m.mealType,
                      foodName: m.foodName,
                      portion: m.ingredients,
                      calories: m.calories,
                      protein: m.protein,
                      carbs: m.carbs,
                      fat: m.fat,
                    });
                    setAddedMealsMap((prev) => ({ ...prev, [m.mealType]: true }));
                  }}
                  className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold shrink-0 transition ${
                    added
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20'
                  }`}
                >
                  {added ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  {added ? 'Đã thêm' : 'Thêm'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Body Profile Form */}
      <div className="glass-card rounded-3xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Scale className="h-5 w-5 text-emerald-600" />
          <h2 className="text-base font-bold text-slate-800">Thông tin cá nhân</h2>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Tên hiển thị
            </label>
            <input
              type="text"
              value={profile.name}
              onChange={(e) => handleFieldChange('name', e.target.value)}
              placeholder="Ví dụ: Minh Anh"
              className="w-full rounded-2xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Ngày tháng năm sinh
            </label>
            <input
              type="date"
              max={getTodayISO()}
              value={profile.birthDate || ''}
              onChange={(e) => {
                const bd = e.target.value;
                if (!bd) {
                  handleFieldChange('birthDate', undefined);
                  return;
                }
                const computedAge = calculateAgeFromBirthDate(bd, profile.age);
                onUpdateProfile({
                  ...profile,
                  birthDate: bd,
                  age: computedAge,
                  onboardingCompleted: true,
                });
                setAgeText(String(computedAge));
              }}
              className="w-full rounded-2xl border border-slate-200 bg-white/90 px-3 py-2.5 text-xs font-medium text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Tuổi {profile.birthDate ? '(Tự động cộng hàng năm)' : ''}
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={10}
              max={100}
              value={ageText}
              onChange={(e) => {
                const raw = e.target.value;
                setAgeText(raw);
                const num = Number(raw);
                if (raw !== '' && !Number.isNaN(num) && num > 0) {
                  onUpdateProfile({
                    ...profile,
                    birthDate: undefined,
                    age: num,
                    onboardingCompleted: true,
                  });
                }
              }}
              onBlur={() => {
                if (ageText === '' || Number(ageText) <= 0) {
                  setAgeText(String(effectiveAge));
                }
              }}
              className="w-full rounded-2xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
            />
          </div>

          <div className="col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Giới tính</label>
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1">
              {(['female', 'male'] as Gender[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => handleFieldChange('gender', g)}
                  className={`rounded-xl py-2 text-xs font-bold transition-all ${
                    profile.gender === g
                      ? 'bg-white text-emerald-600 shadow-xs'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {g === 'female' ? 'Nữ' : 'Nam'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Chiều cao (cm)
            </label>
            <input
              type="number"
              inputMode="decimal"
              min={100}
              max={230}
              value={heightText}
              onChange={(e) => {
                const raw = e.target.value;
                setHeightText(raw);
                const num = Number(raw);
                if (raw !== '' && !Number.isNaN(num) && num > 0) {
                  handleFieldChange('heightCm', num);
                }
              }}
              onBlur={() => {
                if (heightText === '' || Number(heightText) <= 0) {
                  setHeightText(String(profile.heightCm));
                }
              }}
              className="w-full rounded-2xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Cân nặng hiện tại (kg)
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              min={30}
              max={250}
              value={weightText}
              onChange={(e) => {
                const raw = e.target.value;
                setWeightText(raw);
                const num = Number(raw);
                if (raw !== '' && !Number.isNaN(num) && num > 0) {
                  handleFieldChange('weightKg', num);
                }
              }}
              onBlur={() => {
                if (weightText === '' || Number(weightText) <= 0) {
                  setWeightText(String(profile.weightKg));
                }
              }}
              className="w-full rounded-2xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
            />
          </div>

          <div className="col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Cân nặng mục tiêu (kg)
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              min={30}
              max={250}
              value={targetWeightText}
              onChange={(e) => {
                const raw = e.target.value;
                setTargetWeightText(raw);
                const num = Number(raw);
                if (raw !== '' && !Number.isNaN(num) && num > 0) {
                  handleFieldChange('targetWeightKg', num);
                }
              }}
              onBlur={() => {
                if (targetWeightText === '' || Number(targetWeightText) <= 0) {
                  setTargetWeightText(String(profile.targetWeightKg));
                }
              }}
              className="w-full rounded-2xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
            />
          </div>
        </div>

        {/* Activity Level */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            Mức độ vận động
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((level) => {
              const item = ACTIVITY_LABELS[level];
              const active = profile.activityLevel === level;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => handleFieldChange('activityLevel', level)}
                  className={`rounded-2xl border p-2.5 text-left transition-all ${
                    active
                      ? 'border-emerald-500 bg-emerald-50/80 ring-2 ring-emerald-200'
                      : 'border-slate-200 bg-white/80 hover:border-slate-300'
                  }`}
                >
                  <p className={`text-xs font-bold ${active ? 'text-emerald-700' : 'text-slate-700'}`}>
                    {item.label}
                  </p>
                  <p className="text-[10px] text-slate-500">{item.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Goal */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            Mục tiêu dinh dưỡng
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(GOAL_LABELS) as GoalType[]).map((goal) => {
              const item = GOAL_LABELS[goal];
              const active = profile.goal === goal;
              return (
                <button
                  key={goal}
                  type="button"
                  onClick={() => handleFieldChange('goal', goal)}
                  className={`rounded-2xl border p-2.5 text-center transition-all ${
                    active
                      ? 'border-emerald-500 bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-sm'
                      : 'border-slate-200 bg-white/80 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <p className="text-xs font-bold">{item.label}</p>
                  <p className={`text-[10px] mt-0.5 ${active ? 'text-emerald-100' : 'text-slate-400'}`}>
                    {item.deltaText}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Calorie Banking (Weekend Calorie Bank) */}
        <div className="rounded-2xl bg-amber-50/75 border border-amber-200 p-3.5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-amber-900">
              🏦 Dồn Calo ăn thoải mái cuối tuần
            </p>
            <p className="text-[10px] text-amber-800 mt-0.5">
              Giảm 10% Calo từ Thứ 2–Thứ 6 để cộng dồn cho Thứ 7 & Chủ nhật (+25%/ngày).
            </p>
            {profile.calorieBanking && metrics.calorieBankingDelta !== 0 && (
              <p className="text-[10px] font-bold text-emerald-700 mt-1">
                Hôm nay:{' '}
                {metrics.calorieBankingDelta < 0
                  ? `${metrics.calorieBankingDelta} kcal (đang tiết kiệm)`
                  : `+${metrics.calorieBankingDelta} kcal (quỹ cuối tuần)`}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => handleFieldChange('calorieBanking', !profile.calorieBanking)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
              profile.calorieBanking ? 'bg-amber-500' : 'bg-slate-300'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                profile.calorieBanking ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Menstrual Cycle Settings (Female only) */}
      {profile.gender === 'female' && (
        <div className="glass-card rounded-3xl p-5 space-y-3 border border-rose-100">
          <div className="flex items-center gap-2">
            <CalendarHeart className="h-5 w-5 text-rose-500" />
            <div>
              <h2 className="text-base font-bold text-slate-800">Theo dõi chu kỳ kinh nguyệt</h2>
              <p className="text-[11px] text-slate-500">
                Đồng bộ Firestore theo từng thành viên & tối ưu gợi ý món ăn AI
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Ngày bắt đầu kỳ kinh gần nhất
              </label>
              <input
                type="date"
                max={getTodayISO()}
                value={cycleData.lastPeriodStart}
                onChange={(e) =>
                  onUpdateCycle({ ...cycleData, lastPeriodStart: e.target.value })
                }
                className="w-full rounded-2xl border border-slate-200 bg-white/90 px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-rose-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Độ dài chu kỳ (ngày)
              </label>
              <input
                type="number"
                min={20}
                max={45}
                value={cycleData.cycleLengthDays}
                onChange={(e) =>
                  onUpdateCycle({
                    ...cycleData,
                    cycleLengthDays: Math.min(45, Math.max(20, Number(e.target.value) || 28)),
                  })
                }
                className="w-full rounded-2xl border border-slate-200 bg-white/90 px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-rose-400"
              />
            </div>
          </div>

          {cycleStatus && (
            <div className="rounded-2xl bg-rose-50/80 border border-rose-100 p-3 text-xs text-rose-900">
              <strong>{cycleStatus.phaseLabel}</strong> (Ngày {cycleStatus.dayOfCycle}/
              {cycleStatus.cycleLengthDays}) — Còn {cycleStatus.daysUntilNext} ngày tới kỳ tiếp theo.
            </div>
          )}
        </div>
      )}

      {/* Security Settings (Biometric WebAuthn + 4-digit PIN) */}
      <div className="glass-card rounded-3xl p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600">
              <Fingerprint className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800">Cài đặt bảo mật</h2>
              <p className="text-[11px] text-slate-500">
                Mở khóa bằng Vân tay / Khuôn mặt (WebAuthn) & PIN 4 số
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={bioBusy}
            onClick={handleToggleBiometric}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
              biometricLock.enabled ? 'bg-emerald-500' : 'bg-slate-300'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                biometricLock.enabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/85 border border-slate-200 p-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-700">Mã PIN dự phòng (4 chữ số)</p>
            <p className="text-[10px] text-slate-500">
              Dùng khi thiết bị không nhận vân tay / khuôn mặt
            </p>
          </div>
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={pinInput}
            onChange={(e) => {
              const val = e.target.value.replace(/\D/g, '').slice(0, 4);
              setPinInput(val);
              if (biometricLock.enabled && val.length === 4) {
                onUpdateBiometricLock({ ...biometricLock, pinCode: val });
              }
            }}
            className="w-20 rounded-xl border border-slate-200 bg-slate-50 py-1.5 text-center text-sm font-extrabold tracking-widest text-slate-800 outline-none focus:border-emerald-500"
          />
        </div>

        {bioErr && (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{bioErr}</p>
        )}
        {bioMsg && (
          <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{bioMsg}</p>
        )}
      </div>

      {/* Connected Devices (Google Fit API) */}
      <div className="glass-card rounded-3xl p-5 space-y-3.5">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-600">
            <Watch className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800">
              Kết nối thiết bị (Google Fit)
            </h2>
            <p className="text-[11px] text-slate-500">
              Đồng bộ tự động bước chân & calo từ Android / Đồng hồ liên kết Google Fit
            </p>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            Google OAuth Client ID (Web)
          </label>
          <input
            type="text"
            value={fitClientId}
            onChange={(e) => setFitClientId(e.target.value)}
            placeholder="884472396739-xxx.apps.googleusercontent.com"
            className="w-full rounded-2xl border border-slate-200 bg-white/90 px-3.5 py-2 text-xs text-slate-800 outline-none focus:border-sky-500"
          />
        </div>

        <button
          type="button"
          disabled={fitBusy}
          onClick={handleConnectGoogleFit}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-500 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-60 transition"
        >
          <RefreshCw className={`h-4 w-4 ${fitBusy ? 'animate-spin' : ''}`} />
          {fitBusy ? 'Đang đồng bộ Google Fit...' : 'Kết nối & Đồng bộ Google Fit'}
        </button>

        {fitErr && (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{fitErr}</p>
        )}
        {fitMsg && (
          <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{fitMsg}</p>
        )}
      </div>

      {firebaseError && (
        <p className="rounded-2xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-600">
          Firebase: {firebaseError}
        </p>
      )}

      {/* Firebase Auth Section */}
      {firebaseAuth && (
        <div className="glass-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-800">Tài khoản đồng bộ Firebase</h2>
            </div>
          </div>

          {firebaseUser ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-emerald-50/80 border border-emerald-200 p-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  {firebaseUser.photoURL ? (
                    <img
                      src={firebaseUser.photoURL}
                      alt={firebaseUser.displayName || 'Avatar'}
                      className="h-11 w-11 rounded-full border-2 border-white shadow-xs object-cover shrink-0"
                    />
                  ) : (
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500 text-sm font-extrabold text-white shrink-0">
                      {(firebaseUser.displayName || firebaseUser.email || 'U')[0].toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-emerald-900">
                      {firebaseUser.displayName || 'Người dùng NutriMint'}
                    </p>
                    <p className="truncate text-xs text-emerald-700">
                      {firebaseUser.email || firebaseUser.uid}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => logoutFirebase(firebaseAuth)}
                  className="flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-rose-600 border border-rose-200 hover:bg-rose-50 shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Đăng xuất
                </button>
              </div>
              <button
                type="button"
                disabled={authBusy}
                onClick={handleSyncNow}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-white py-2.5 text-xs font-bold text-emerald-700 hover:bg-emerald-50"
              >
                <RefreshCw className={`h-4 w-4 ${authBusy ? 'animate-spin' : ''}`} />
                Đẩy dữ liệu hiện tại lên Firestore
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <button
                type="button"
                disabled={authBusy}
                onClick={handleGoogleLogin}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50 active:scale-[0.99] transition"
              >
                <span className="text-sm font-extrabold text-emerald-600">G</span>
                Đăng nhập 1 chạm với Google
              </button>

              <form onSubmit={handleEmailAuth} className="space-y-3 pt-2 border-t border-slate-100">
                <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setAuthMode('login')}
                    className={`rounded-xl py-1.5 text-xs font-bold ${
                      authMode === 'login' ? 'bg-white text-emerald-600 shadow-2xs' : 'text-slate-500'
                    }`}
                  >
                    Đăng nhập Email
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode('register')}
                    className={`rounded-xl py-1.5 text-xs font-bold ${
                      authMode === 'register'
                        ? 'bg-white text-emerald-600 shadow-2xs'
                        : 'text-slate-500'
                    }`}
                  >
                    Đăng ký
                  </button>
                </div>

                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email"
                  className="w-full rounded-2xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mật khẩu (tối thiểu 6 ký tự)"
                  className="w-full rounded-2xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />

                <button
                  type="submit"
                  disabled={authBusy}
                  className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  <LogIn className="h-4 w-4" />
                  {authMode === 'login' ? 'Đăng nhập bằng Email' : 'Tạo tài khoản'}
                </button>
              </form>
            </div>
          )}

          {authError && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{authError}</p>
          )}
          {authMessage && (
            <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
              {authMessage}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
