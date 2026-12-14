import { getApps, initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  onSnapshot,
  collection,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  CalendarReminder,
  CustomFood,
  CycleData,
  DailyLog,
  FastingState,
  FirebaseConfigData,
  TrackedMember,
  UserProfile,
  WeightRecord,
} from '../types/nutrition';

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let currentConfigHash = '';

export function isValidFirebaseConfig(cfg: FirebaseConfigData | null): cfg is FirebaseConfigData {
  return Boolean(cfg && cfg.apiKey && cfg.authDomain && cfg.projectId && cfg.appId);
}

export async function initFirebase(cfg: FirebaseConfigData | null): Promise<{
  auth: Auth | null;
  db: Firestore | null;
}> {
  if (!isValidFirebaseConfig(cfg)) {
    return { auth: null, db: null };
  }

  const hash = JSON.stringify(cfg);
  if (appInstance && hash === currentConfigHash && authInstance && dbInstance) {
    return { auth: authInstance, db: dbInstance };
  }

  if (getApps().length > 0) {
    for (const app of getApps()) {
      await deleteApp(app);
    }
  }

  appInstance = initializeApp(cfg);
  authInstance = getAuth(appInstance);
  dbInstance = getFirestore(appInstance);
  currentConfigHash = hash;

  return { auth: authInstance, db: dbInstance };
}

export function subscribeAuth(
  auth: Auth,
  callback: (user: User | null) => void
): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

export async function loginWithEmail(auth: Auth, email: string, password: string) {
  return signInWithEmailAndPassword(auth, email, password);
}

export async function registerWithEmail(auth: Auth, email: string, password: string) {
  return createUserWithEmailAndPassword(auth, email, password);
}

export async function loginWithGoogle(auth: Auth) {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, provider);
}

export async function logoutFirebase(auth: Auth) {
  return signOut(auth);
}

export async function saveUserProfileCloud(
  db: Firestore,
  uid: string,
  profile: UserProfile
) {
  await setDoc(doc(db, 'users', uid), { profile, updatedAt: Date.now() }, { merge: true });
}

export async function saveFastingStateCloud(
  db: Firestore,
  uid: string,
  fastingState: FastingState
) {
  await setDoc(doc(db, 'users', uid), { fastingState, updatedAt: Date.now() }, { merge: true });
}

export async function saveCustomFoodsCloud(
  db: Firestore,
  uid: string,
  customFoods: CustomFood[]
) {
  await setDoc(doc(db, 'users', uid), { customFoods, updatedAt: Date.now() }, { merge: true });
}

export async function saveRemindersCloud(
  db: Firestore,
  uid: string,
  reminders: CalendarReminder[]
) {
  await setDoc(doc(db, 'users', uid), { reminders, updatedAt: Date.now() }, { merge: true });
}

export async function saveDailyLogCloud(db: Firestore, uid: string, log: DailyLog) {
  const totals = log.meals.reduce(
    (acc, m) => ({
      totalCalories: acc.totalCalories + m.calories,
      totalProtein: acc.totalProtein + m.protein,
      totalCarbs: acc.totalCarbs + m.carbs,
      totalFat: acc.totalFat + m.fat,
    }),
    { totalCalories: 0, totalProtein: 0, totalCarbs: 0, totalFat: 0 }
  );

  await setDoc(
    doc(db, 'users', uid, 'days', log.date),
    {
      ...log,
      ...totals,
      updatedAt: Date.now(),
    },
    { merge: true }
  );
}

export async function saveWeightRecordCloud(
  db: Firestore,
  uid: string,
  record: WeightRecord
) {
  await setDoc(doc(db, 'users', uid, 'weight_history', record.date), record, {
    merge: true,
  });
}

export function subscribeUserCloudData(
  db: Firestore,
  uid: string,
  handlers: {
    onProfile: (profile: UserProfile) => void;
    onFastingState: (fastingState: FastingState) => void;
    onCustomFoods: (customFoods: CustomFood[]) => void;
    onReminders?: (reminders: CalendarReminder[]) => void;
    onDailyLogs: (logs: Record<string, DailyLog>) => void;
    onWeightHistory: (records: WeightRecord[]) => void;
  }
): Unsubscribe {
  const unsubProfile = onSnapshot(doc(db, 'users', uid), (snap) => {
    const data = snap.data();
    if (data?.profile) {
      handlers.onProfile(data.profile as UserProfile);
    }
    if (data?.fastingState) {
      handlers.onFastingState(data.fastingState as FastingState);
    }
    if (Array.isArray(data?.customFoods)) {
      handlers.onCustomFoods(data.customFoods as CustomFood[]);
    }
    if (Array.isArray(data?.reminders) && handlers.onReminders) {
      handlers.onReminders(data.reminders as CalendarReminder[]);
    }
  });

  const unsubDays = onSnapshot(collection(db, 'users', uid, 'days'), (snap) => {
    const map: Record<string, DailyLog> = {};
    snap.forEach((d) => {
      const log = d.data() as DailyLog;
      if (log?.date) {
        map[log.date] = {
          date: log.date,
          meals: Array.isArray(log.meals) ? log.meals : [],
          waterMl: Number(log.waterMl) || 0,
        };
      }
    });
    handlers.onDailyLogs(map);
  });

  const unsubWeights = onSnapshot(collection(db, 'users', uid, 'weight_history'), (snap) => {
    const list: WeightRecord[] = [];
    snap.forEach((d) => {
      const rec = d.data() as WeightRecord;
      if (rec?.date && typeof rec.weightKg === 'number') {
        list.push(rec);
      }
    });
    list.sort((a, b) => a.date.localeCompare(b.date));
    handlers.onWeightHistory(list);
  });

  return () => {
    unsubProfile();
    unsubDays();
    unsubWeights();
  };
}

export async function saveMembersListCloud(
  db: Firestore,
  uid: string,
  members: TrackedMember[]
) {
  await setDoc(doc(db, 'users', uid), { members, updatedAt: Date.now() }, { merge: true });
}

export async function saveMemberDayCloud(
  db: Firestore,
  uid: string,
  memberId: string,
  log: DailyLog
) {
  const totals = log.meals.reduce(
    (acc, m) => ({
      totalCalories: acc.totalCalories + m.calories,
      totalProtein: acc.totalProtein + m.protein,
      totalCarbs: acc.totalCarbs + m.carbs,
      totalFat: acc.totalFat + m.fat,
    }),
    { totalCalories: 0, totalProtein: 0, totalCarbs: 0, totalFat: 0 }
  );

  const exercisesBurned = (log.exercises || []).reduce(
    (sum, ex) => sum + ex.caloriesBurned,
    0
  );
  const burnedCalories = exercisesBurned + (log.watchData?.activeCalories || 0);

  await setDoc(
    doc(db, 'users', uid, 'members', memberId, 'days', log.date),
    {
      ...log,
      ...totals,
      burnedCalories,
      updatedAt: Date.now(),
    },
    { merge: true }
  );
}

export async function saveMemberCycleCloud(
  db: Firestore,
  uid: string,
  memberId: string,
  cycleData: CycleData
) {
  await setDoc(
    doc(db, 'users', uid, 'members', memberId, 'cycle', 'current'),
    { ...cycleData, updatedAt: Date.now() },
    { merge: true }
  );
}

export function subscribeMembersListCloud(
  db: Firestore,
  uid: string,
  onMembers: (members: TrackedMember[]) => void
): Unsubscribe {
  return onSnapshot(doc(db, 'users', uid), (snap) => {
    const data = snap.data();
    if (Array.isArray(data?.members) && data.members.length > 0) {
      onMembers(data.members as TrackedMember[]);
    }
  });
}
