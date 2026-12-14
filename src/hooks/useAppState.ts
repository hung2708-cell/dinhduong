import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Auth, User } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import type {
  AppSettings,
  BiometricLockSettings,
  CalendarReminder,
  CustomFood,
  CycleData,
  DailyLog,
  ExerciseEntry,
  FastingState,
  FoodEntry,
  MealType,
  OwnerAccount,
  TrackedMember,
  UserProfile,
  WatchHealthData,
  WaterReminderSettings,
  WeightRecord,
} from '../types/nutrition';
import { calculateBodyMetrics, calculateCycleStatus, getTodayISO } from '../utils/calculations';
import { getFirebaseConfig, getGeminiApiKey } from '../config/appConfig';
import { createSampleData, DEFAULT_PROFILE } from '../utils/sampleData';
import {
  initFirebase,
  isValidFirebaseConfig,
  logoutFirebase,
  saveCustomFoodsCloud,
  saveDailyLogCloud,
  saveFastingStateCloud,
  saveMemberCycleCloud,
  saveMemberDayCloud,
  saveMembersListCloud,
  saveRemindersCloud,
  saveUserProfileCloud,
  saveWeightRecordCloud,
  subscribeAuth,
  subscribeMembersListCloud,
  subscribeUserCloudData,
} from '../services/firebaseService';

const KEYS = {
  PROFILE: 'nutrimint_profile_v1',
  DAILY_LOGS: 'nutrimint_daily_logs_v1',
  WEIGHT_HISTORY: 'nutrimint_weight_history_v1',
  WATER_REMINDER: 'nutrimint_water_reminder_v1',
  SETTINGS: 'nutrimint_app_settings_v1',
  FASTING_STATE: 'nutrimint_fasting_state_v1',
  CUSTOM_FOODS: 'nutrimint_custom_foods_v1',
  OWNER_ACCOUNT: 'nutrimint_owner_account_v1',
  REGISTERED_OWNERS: 'nutrimint_registered_owners_v1',
  MEMBERS: 'nutrimint_members_v1',
  ACTIVE_MEMBER_ID: 'nutrimint_active_member_id_v1',
  BIOMETRIC_LOCK: 'nutrimint_biometric_lock_v1',
  LOGGED_OUT_FLAG: 'nutrimint_logged_out_v1',
  REMINDERS: 'nutrimint_calendar_reminders_v1',
};

const AVATAR_COLORS = [
  'from-emerald-400 to-teal-500',
  'from-sky-400 to-blue-500',
  'from-amber-400 to-orange-500',
  'from-violet-400 to-purple-500',
  'from-rose-400 to-pink-500',
];

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function stripSampleData(list: TrackedMember[]): TrackedMember[] {
  return list
    .filter((m) => m.id !== 'member-sample-1')
    .map((m) => {
      const cleanedLogs: Record<string, DailyLog> = {};
      for (const [date, log] of Object.entries(m.dailyLogs || {})) {
        const realMeals = (log.meals || []).filter(
          (item) => !item.id.startsWith('sample-') && !item.id.startsWith('hist-')
        );
        const hadOnlySample = (log.meals || []).length > 0 && realMeals.length === 0;
        if (realMeals.length > 0 || (!hadOnlySample && (log.waterMl > 0 || (log.exercises || []).length > 0))) {
          cleanedLogs[date] = {
            ...log,
            meals: realMeals,
            waterMl: hadOnlySample ? 0 : log.waterMl,
          };
        }
      }
      const cleanName = m.id === 'owner-self' && m.name === 'Minh Anh' ? 'Chính chủ' : m.name;
      return {
        ...m,
        name: cleanName,
        profile: {
          ...m.profile,
          name: cleanName,
        },
        dailyLogs: cleanedLogs,
      };
    });
}

function buildInitialMembers(): TrackedMember[] {
  const existing = readStorage<TrackedMember[] | null>(KEYS.MEMBERS, null);
  if (existing && existing.length > 0) {
    const cleaned = stripSampleData(existing);
    if (cleaned.length > 0) return cleaned;
  }

  const ownerMember: TrackedMember = {
    id: 'owner-self',
    name: DEFAULT_PROFILE.name,
    role: 'Chính chủ',
    avatarColor: AVATAR_COLORS[0],
    profile: { ...DEFAULT_PROFILE },
    fastingState: { enabled: false, protocol: '16:8', startTime: null },
    dailyLogs: {},
    weightHistory: [{ date: getTodayISO(), weightKg: DEFAULT_PROFILE.weightKg }],
    createdAt: Date.now(),
  };

  return [ownerMember];
}

export function useAppState() {
  const [ownerAccount, setOwnerAccount] = useState<OwnerAccount | null>(() =>
    readStorage<OwnerAccount | null>(KEYS.OWNER_ACCOUNT, null)
  );

  const [registeredOwners, setRegisteredOwners] = useState<OwnerAccount[]>(() =>
    readStorage<OwnerAccount[]>(KEYS.REGISTERED_OWNERS, [])
  );

  const [members, setMembers] = useState<TrackedMember[]>(buildInitialMembers);

  const [activeMemberId, setActiveMemberId] = useState<string>(() =>
    readStorage<string>(KEYS.ACTIVE_MEMBER_ID, 'owner-self')
  );

  const [waterReminder, setWaterReminder] = useState<WaterReminderSettings>(() =>
    readStorage<WaterReminderSettings>(KEYS.WATER_REMINDER, {
      enabled: false,
      intervalMinutes: 60,
    })
  );

  const [customFoods, setCustomFoods] = useState<CustomFood[]>(() =>
    readStorage<CustomFood[]>(KEYS.CUSTOM_FOODS, [])
  );

  const [reminders, setReminders] = useState<CalendarReminder[]>(() =>
    readStorage<CalendarReminder[]>(KEYS.REMINDERS, [])
  );

  const settings = useMemo<AppSettings>(
    () => ({
      geminiApiKey: getGeminiApiKey(),
      firebaseConfig: getFirebaseConfig(),
    }),
    []
  );

  const [biometricLock, setBiometricLock] = useState<BiometricLockSettings>(() =>
    readStorage<BiometricLockSettings>(KEYS.BIOMETRIC_LOCK, {
      enabled: false,
      credentialId: null,
      pinCode: '1234',
    })
  );

  const todayISO = getTodayISO();
  const [selectedDate, setSelectedDateState] = useState<string>(() => {
    return sessionStorage.getItem('nutrimint_selected_date_v1') || todayISO;
  });

  const setSelectedDate = useCallback((date: string) => {
    sessionStorage.setItem('nutrimint_selected_date_v1', date);
    setSelectedDateState(date);
  }, []);

  const [firebaseAuth, setFirebaseAuth] = useState<Auth | null>(null);
  const [firebaseDb, setFirebaseDb] = useState<Firestore | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [firebaseError, setFirebaseError] = useState<string | null>(null);

  const activeMember = useMemo(
    () => members.find((m) => m.id === activeMemberId) || members[0],
    [members, activeMemberId]
  );

  const profile = activeMember.profile;
  const dailyLogs = activeMember.dailyLogs;
  const weightHistory = activeMember.weightHistory;
  const fastingState = activeMember.fastingState;
  const cycleData = activeMember.cycleData || {
    lastPeriodStart: getTodayISO(),
    cycleLengthDays: 28,
  };
  const cycleStatus = useMemo(
    () =>
      profile.gender === 'female'
        ? calculateCycleStatus(activeMember.cycleData, todayISO)
        : null,
    [profile.gender, activeMember.cycleData, todayISO]
  );

  // Persist to localStorage
  useEffect(() => {
    if (ownerAccount) {
      localStorage.setItem(KEYS.OWNER_ACCOUNT, JSON.stringify(ownerAccount));
    } else {
      localStorage.removeItem(KEYS.OWNER_ACCOUNT);
    }
  }, [ownerAccount]);

  useEffect(() => {
    localStorage.setItem(KEYS.REGISTERED_OWNERS, JSON.stringify(registeredOwners));
  }, [registeredOwners]);

  useEffect(() => {
    localStorage.setItem(KEYS.MEMBERS, JSON.stringify(members));
  }, [members]);

  useEffect(() => {
    localStorage.setItem(KEYS.ACTIVE_MEMBER_ID, JSON.stringify(activeMemberId));
  }, [activeMemberId]);

  useEffect(() => {
    localStorage.setItem(KEYS.WATER_REMINDER, JSON.stringify(waterReminder));
  }, [waterReminder]);

  useEffect(() => {
    localStorage.setItem(KEYS.CUSTOM_FOODS, JSON.stringify(customFoods));
  }, [customFoods]);

  useEffect(() => {
    localStorage.setItem(KEYS.BIOMETRIC_LOCK, JSON.stringify(biometricLock));
  }, [biometricLock]);

  useEffect(() => {
    localStorage.setItem(KEYS.REMINDERS, JSON.stringify(reminders));
  }, [reminders]);

  // Initialize Firebase when config changes
  useEffect(() => {
    let unsubAuth: (() => void) | undefined;
    let cancelled = false;

    async function setup() {
      if (!isValidFirebaseConfig(settings.firebaseConfig)) {
        setFirebaseAuth(null);
        setFirebaseDb(null);
        setFirebaseUser(null);
        setFirebaseError(null);
        return;
      }

      try {
        const { auth, db } = await initFirebase(settings.firebaseConfig);
        if (cancelled) return;
        setFirebaseAuth(auth);
        setFirebaseDb(db);
        setFirebaseError(null);

        if (auth) {
          unsubAuth = subscribeAuth(auth, (user) => {
            if (!cancelled) {
              if (user && localStorage.getItem(KEYS.LOGGED_OUT_FLAG) === '1') {
                logoutFirebase(auth).catch(console.error);
                setFirebaseUser(null);
                setOwnerAccount(null);
                return;
              }
              setFirebaseUser(user);
              if (user) {
                const displayName = user.displayName || user.email?.split('@')[0] || 'Chính chủ';
                setOwnerAccount({
                  id: user.uid,
                  name: displayName,
                  email: user.email || '',
                  avatarUrl: user.photoURL || undefined,
                  authType: user.providerData[0]?.providerId === 'google.com' ? 'google' : 'firebase-email',
                });
                setMembers((prev) =>
                  prev.map((m) =>
                    m.id === 'owner-self' && (m.name === 'Chính chủ' || m.name === 'Minh Anh')
                      ? { ...m, name: displayName, profile: { ...m.profile, name: displayName } }
                      : m
                  )
                );
              }
            }
          });
        }
      } catch (err) {
        if (!cancelled) {
          setFirebaseError(err instanceof Error ? err.message : 'Lỗi kết nối Firebase');
        }
      }
    }

    setup();

    return () => {
      cancelled = true;
      if (unsubAuth) unsubAuth();
    };
  }, [settings.firebaseConfig]);

  // Real-time Firestore subscription when user signs in
  useEffect(() => {
    if (!firebaseDb || !firebaseUser) return;

    const unsubMembers = subscribeMembersListCloud(firebaseDb, firebaseUser.uid, (cloudMembers) => {
      const cleaned = stripSampleData(cloudMembers);
      if (cleaned.length > 0) {
        setMembers(cleaned);
      }
    });

    const unsubLegacy = subscribeUserCloudData(firebaseDb, firebaseUser.uid, {
      onProfile: () => {},
      onFastingState: () => {},
      onCustomFoods: (cloudFoods) => {
        setCustomFoods(cloudFoods);
      },
      onReminders: (cloudReminders) => {
        setReminders(cloudReminders);
      },
      onDailyLogs: () => {},
      onWeightHistory: () => {},
    });

    return () => {
      unsubMembers();
      unsubLegacy();
    };
  }, [firebaseDb, firebaseUser]);

  const metrics = useMemo(
    () => calculateBodyMetrics(profile, selectedDate),
    [profile, selectedDate]
  );

  const todayLog: DailyLog = useMemo(() => {
    return (
      dailyLogs[todayISO] || {
        date: todayISO,
        meals: [],
        waterMl: 0,
      }
    );
  }, [dailyLogs, todayISO]);

  const selectedLog: DailyLog = useMemo(() => {
    return (
      dailyLogs[selectedDate] || {
        date: selectedDate,
        meals: [],
        waterMl: 0,
      }
    );
  }, [dailyLogs, selectedDate]);

  // Owner Local Auth Actions
  const registerLocalOwner = useCallback(
    (name: string, email: string, password: string): { ok: boolean; error?: string } => {
      const cleanEmail = email.trim().toLowerCase();
      if (registeredOwners.some((o) => o.email.toLowerCase() === cleanEmail)) {
        return { ok: false, error: 'Email này đã được đăng ký tài khoản Chính chủ.' };
      }
      localStorage.removeItem(KEYS.LOGGED_OUT_FLAG);
      const account: OwnerAccount = {
        id: `local-${Date.now()}`,
        name: name.trim() || 'Chính chủ',
        email: cleanEmail,
        password,
        authType: 'local',
      };
      setRegisteredOwners((prev) => [...prev, account]);
      setOwnerAccount(account);
      // Sync primary member name
      setMembers((prev) =>
        prev.map((m, idx) =>
          idx === 0 ? { ...m, name: account.name, profile: { ...m.profile, name: account.name } } : m
        )
      );
      return { ok: true };
    },
    [registeredOwners]
  );

  const loginLocalOwner = useCallback(
    (email: string, password: string): { ok: boolean; error?: string } => {
      const cleanEmail = email.trim().toLowerCase();
      const found = registeredOwners.find(
        (o) => o.email.toLowerCase() === cleanEmail && o.password === password
      );
      if (!found) {
        return { ok: false, error: 'Email hoặc mật khẩu không đúng.' };
      }
      localStorage.removeItem(KEYS.LOGGED_OUT_FLAG);
      setOwnerAccount(found);
      return { ok: true };
    },
    [registeredOwners]
  );

  const loginQuickDemoOwner = useCallback(() => {
    localStorage.removeItem(KEYS.LOGGED_OUT_FLAG);
    const demo: OwnerAccount = {
      id: 'owner-demo',
      name: members[0]?.name || 'Chính chủ',
      email: 'chinhchu@nutrimint.local',
      authType: 'local',
    };
    setOwnerAccount(demo);
  }, [members]);

  const logoutOwner = useCallback(async () => {
    localStorage.setItem(KEYS.LOGGED_OUT_FLAG, '1');
    localStorage.removeItem(KEYS.OWNER_ACCOUNT);
    localStorage.removeItem('nutrimint_bio_unlocked_at_v1');
    sessionStorage.removeItem('nutrimint_bio_unlocked_v1');
    setOwnerAccount(null);
    setFirebaseUser(null);
    if (firebaseAuth) {
      await logoutFirebase(firebaseAuth).catch(console.error);
    }
  }, [firebaseAuth]);

  // Helper to update active member and sync to cloud
  const updateActiveMember = useCallback(
    (updater: (member: TrackedMember) => TrackedMember) => {
      setMembers((prev) => {
        const next = prev.map((m) => (m.id === activeMember.id ? updater(m) : m));
        if (firebaseDb && firebaseUser) {
          saveMembersListCloud(firebaseDb, firebaseUser.uid, next).catch(console.error);
        }
        return next;
      });
    },
    [activeMember.id, firebaseDb, firebaseUser]
  );

  // Member management
  const addMember = useCallback(
    (input: { name: string; role: string; profile: UserProfile }) => {
      const id = `member-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const color = AVATAR_COLORS[members.length % AVATAR_COLORS.length];
      const newMember: TrackedMember = {
        id,
        name: input.name.trim(),
        role: input.role.trim() || 'Thành viên theo dõi',
        avatarColor: color,
        profile: { ...input.profile, name: input.name.trim(), onboardingCompleted: true },
        fastingState: { enabled: false, protocol: '16:8', startTime: null },
        dailyLogs: {},
        weightHistory: [{ date: todayISO, weightKg: input.profile.weightKg }],
        createdAt: Date.now(),
      };
      setMembers((prev) => {
        const next = [...prev, newMember];
        if (firebaseDb && firebaseUser) {
          saveMembersListCloud(firebaseDb, firebaseUser.uid, next).catch(console.error);
        }
        return next;
      });
      setActiveMemberId(id);
      return newMember;
    },
    [members.length, todayISO, firebaseDb, firebaseUser]
  );

  const deleteMember = useCallback(
    (memberId: string) => {
      if (members.length <= 1) return;
      setMembers((prev) => {
        const next = prev.filter((m) => m.id !== memberId);
        if (firebaseDb && firebaseUser) {
          saveMembersListCloud(firebaseDb, firebaseUser.uid, next).catch(console.error);
        }
        return next;
      });
      if (activeMemberId === memberId) {
        const fallback = members.find((m) => m.id !== memberId);
        if (fallback) setActiveMemberId(fallback.id);
      }
    },
    [members, activeMemberId, firebaseDb, firebaseUser]
  );

  const updateProfile = useCallback(
    (nextProfile: UserProfile) => {
      updateActiveMember((m) => ({
        ...m,
        name: nextProfile.name || m.name,
        profile: nextProfile,
      }));
      if (firebaseDb && firebaseUser && activeMember.id === 'owner-self') {
        saveUserProfileCloud(firebaseDb, firebaseUser.uid, nextProfile).catch(console.error);
      }
    },
    [updateActiveMember, firebaseDb, firebaseUser, activeMember.id]
  );

  const updateFastingState = useCallback(
    (nextFasting: FastingState) => {
      updateActiveMember((m) => ({ ...m, fastingState: nextFasting }));
      if (firebaseDb && firebaseUser && activeMember.id === 'owner-self') {
        saveFastingStateCloud(firebaseDb, firebaseUser.uid, nextFasting).catch(console.error);
      }
    },
    [updateActiveMember, firebaseDb, firebaseUser, activeMember.id]
  );

  const updateCycleData = useCallback(
    (nextCycle: CycleData) => {
      updateActiveMember((m) => ({ ...m, cycleData: nextCycle }));
      if (firebaseDb && firebaseUser) {
        saveMemberCycleCloud(firebaseDb, firebaseUser.uid, activeMember.id, nextCycle).catch(
          console.error
        );
      }
    },
    [updateActiveMember, firebaseDb, firebaseUser, activeMember.id]
  );

  const addCustomFood = useCallback(
    (food: Omit<CustomFood, 'id' | 'createdAt'>) => {
      const created: CustomFood = {
        ...food,
        id: `cf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: Date.now(),
      };
      setCustomFoods((prev) => {
        const next = [created, ...prev];
        if (firebaseDb && firebaseUser) {
          saveCustomFoodsCloud(firebaseDb, firebaseUser.uid, next).catch(console.error);
        }
        return next;
      });
      return created;
    },
    [firebaseDb, firebaseUser]
  );

  const deleteCustomFood = useCallback(
    (id: string) => {
      setCustomFoods((prev) => {
        const next = prev.filter((item) => item.id !== id);
        if (firebaseDb && firebaseUser) {
          saveCustomFoodsCloud(firebaseDb, firebaseUser.uid, next).catch(console.error);
        }
        return next;
      });
    },
    [firebaseDb, firebaseUser]
  );

  const addReminder = useCallback(
    (input: Omit<CalendarReminder, 'id' | 'completed' | 'createdAt'>) => {
      const created: CalendarReminder = {
        ...input,
        id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        completed: false,
        createdAt: Date.now(),
      };
      setReminders((prev) => {
        const next = [...prev, created].sort((a, b) =>
          `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)
        );
        if (firebaseDb && firebaseUser) {
          saveRemindersCloud(firebaseDb, firebaseUser.uid, next).catch(console.error);
        }
        return next;
      });
      return created;
    },
    [firebaseDb, firebaseUser]
  );

  const toggleReminder = useCallback(
    (id: string) => {
      setReminders((prev) => {
        const next = prev.map((r) => (r.id === id ? { ...r, completed: !r.completed } : r));
        if (firebaseDb && firebaseUser) {
          saveRemindersCloud(firebaseDb, firebaseUser.uid, next).catch(console.error);
        }
        return next;
      });
    },
    [firebaseDb, firebaseUser]
  );

  const deleteReminder = useCallback(
    (id: string) => {
      setReminders((prev) => {
        const next = prev.filter((r) => r.id !== id);
        if (firebaseDb && firebaseUser) {
          saveRemindersCloud(firebaseDb, firebaseUser.uid, next).catch(console.error);
        }
        return next;
      });
    },
    [firebaseDb, firebaseUser]
  );

  const markReminderNotified = useCallback(
    (id: string) => {
      setReminders((prev) => {
        const next = prev.map((r) => (r.id === id ? { ...r, notifiedAt: Date.now() } : r));
        if (firebaseDb && firebaseUser) {
          saveRemindersCloud(firebaseDb, firebaseUser.uid, next).catch(console.error);
        }
        return next;
      });
    },
    [firebaseDb, firebaseUser]
  );

  const upsertDailyLog = useCallback(
    (date: string, updater: (prev: DailyLog) => DailyLog) => {
      updateActiveMember((m) => {
        const current = m.dailyLogs[date] || { date, meals: [], waterMl: 0 };
        const updated = updater(current);
        if (firebaseDb && firebaseUser) {
          saveMemberDayCloud(firebaseDb, firebaseUser.uid, m.id, updated).catch(console.error);
          if (m.id === 'owner-self') {
            saveDailyLogCloud(firebaseDb, firebaseUser.uid, updated).catch(console.error);
          }
        }
        return {
          ...m,
          dailyLogs: { ...m.dailyLogs, [date]: updated },
        };
      });
    },
    [updateActiveMember, firebaseDb, firebaseUser]
  );

  const addFoodEntry = useCallback(
    (entry: Omit<FoodEntry, 'id' | 'createdAt'>, date = selectedDate) => {
      const newEntry: FoodEntry = {
        ...entry,
        id: `food-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: Date.now(),
      };
      upsertDailyLog(date, (log) => ({
        ...log,
        meals: [...log.meals, newEntry],
      }));
    },
    [selectedDate, upsertDailyLog]
  );

  const updateFoodEntry = useCallback(
    (id: string, patch: Partial<FoodEntry>, date = selectedDate) => {
      upsertDailyLog(date, (log) => ({
        ...log,
        meals: log.meals.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      }));
    },
    [selectedDate, upsertDailyLog]
  );

  const deleteFoodEntry = useCallback(
    (id: string, date = selectedDate) => {
      upsertDailyLog(date, (log) => ({
        ...log,
        meals: log.meals.filter((m) => m.id !== id),
      }));
    },
    [selectedDate, upsertDailyLog]
  );

  const copyMealsToToday = useCallback(
    (fromDate: string, mealType?: MealType): number => {
      const sourceLog = dailyLogs[fromDate];
      if (!sourceLog) return 0;
      const itemsToCopy = mealType
        ? sourceLog.meals.filter((m) => m.mealType === mealType)
        : sourceLog.meals;

      if (itemsToCopy.length === 0) return 0;

      const cloned: FoodEntry[] = itemsToCopy.map((m, idx) => ({
        ...m,
        id: `food-copy-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: Date.now() + idx,
      }));

      upsertDailyLog(todayISO, (log) => ({
        ...log,
        meals: [...log.meals, ...cloned],
      }));
      return cloned.length;
    },
    [dailyLogs, todayISO, upsertDailyLog]
  );

  const addWater = useCallback(
    (deltaMl: number, date = selectedDate) => {
      upsertDailyLog(date, (log) => ({
        ...log,
        waterMl: Math.max(0, (log.waterMl || 0) + deltaMl),
      }));
    },
    [selectedDate, upsertDailyLog]
  );

  const addExerciseEntry = useCallback(
    (entry: Omit<ExerciseEntry, 'id' | 'createdAt'>, date = selectedDate) => {
      const created: ExerciseEntry = {
        ...entry,
        id: `ex-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: Date.now(),
      };
      upsertDailyLog(date, (log) => ({
        ...log,
        exercises: [...(log.exercises || []), created],
      }));
    },
    [selectedDate, upsertDailyLog]
  );

  const deleteExerciseEntry = useCallback(
    (id: string, date = selectedDate) => {
      upsertDailyLog(date, (log) => ({
        ...log,
        exercises: (log.exercises || []).filter((e) => e.id !== id),
      }));
    },
    [selectedDate, upsertDailyLog]
  );

  const updateWatchData = useCallback(
    (watchData: WatchHealthData, date = selectedDate) => {
      upsertDailyLog(date, (log) => ({
        ...log,
        watchData,
      }));
    },
    [selectedDate, upsertDailyLog]
  );

  const recordWeight = useCallback(
    (weightKg: number, date = todayISO) => {
      const cleanWeight = Number(weightKg.toFixed(1));
      const record: WeightRecord = { date, weightKg: cleanWeight };

      updateActiveMember((m) => {
        const filtered = m.weightHistory.filter((item) => item.date !== date);
        const nextWeights = [...filtered, record].sort((a, b) => a.date.localeCompare(b.date));
        return {
          ...m,
          weightHistory: nextWeights,
          profile: { ...m.profile, weightKg: cleanWeight },
        };
      });

      if (firebaseDb && firebaseUser && activeMember.id === 'owner-self') {
        saveWeightRecordCloud(firebaseDb, firebaseUser.uid, record).catch(console.error);
      }
    },
    [todayISO, updateActiveMember, firebaseDb, firebaseUser, activeMember.id]
  );

  const pushLocalDataToCloud = useCallback(async () => {
    if (!firebaseDb || !firebaseUser) return;
    await saveMembersListCloud(firebaseDb, firebaseUser.uid, members);
    await saveCustomFoodsCloud(firebaseDb, firebaseUser.uid, customFoods);
    for (const m of members) {
      for (const log of Object.values(m.dailyLogs)) {
        await saveMemberDayCloud(firebaseDb, firebaseUser.uid, m.id, log);
      }
    }
  }, [firebaseDb, firebaseUser, members, customFoods]);

  const resetToSampleData = useCallback(() => {
    const sample = createSampleData(profile);
    updateActiveMember((m) => ({
      ...m,
      dailyLogs: sample.dailyLogs,
      weightHistory: sample.weightHistory,
    }));
  }, [profile, updateActiveMember]);

  return {
    ownerAccount,
    loginLocalOwner,
    registerLocalOwner,
    loginQuickDemoOwner,
    logoutOwner,
    members,
    activeMember,
    activeMemberId: activeMember.id,
    selectMember: setActiveMemberId,
    addMember,
    deleteMember,
    profile,
    metrics,
    dailyLogs,
    todayLog,
    todayISO,
    selectedDate,
    setSelectedDate,
    selectedLog,
    weightHistory,
    waterReminder,
    setWaterReminder,
    fastingState,
    updateFastingState,
    cycleData,
    cycleStatus,
    updateCycleData,
    customFoods,
    addCustomFood,
    deleteCustomFood,
    reminders,
    addReminder,
    toggleReminder,
    deleteReminder,
    markReminderNotified,
    settings,
    firebaseAuth,
    firebaseDb,
    firebaseUser,
    firebaseError,
    isCloudConnected: Boolean(firebaseDb && firebaseUser),
    updateProfile,
    addFoodEntry,
    updateFoodEntry,
    deleteFoodEntry,
    copyMealsToToday,
    addWater,
    addExerciseEntry,
    deleteExerciseEntry,
    updateWatchData,
    biometricLock,
    setBiometricLock,
    recordWeight,
    pushLocalDataToCloud,
    resetToSampleData,
  };
}
