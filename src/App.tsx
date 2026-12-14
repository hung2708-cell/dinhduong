import { useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { BiometricLockScreen } from './components/BiometricLockScreen';
import { BottomNav, type TabKey } from './components/BottomNav';
import { FoodScannerModal } from './components/FoodScannerModal';
import { HomeTab } from './components/HomeTab';
import { InstallAppButton } from './components/InstallAppButton';
import { MealPlanTab } from './components/MealPlanTab';
import { MemberSwitcherBar } from './components/MemberSwitcherBar';
import { OnboardingModal } from './components/OnboardingModal';
import { OwnerAuthModal } from './components/OwnerAuthModal';
import { ProfileTab } from './components/ProfileTab';
import { StatsTab } from './components/StatsTab';
import { VoiceFoodModal } from './components/VoiceFoodModal';
import { useAppState } from './hooks/useAppState';
import { useCalendarReminders } from './hooks/useCalendarReminders';
import { usePullToRefresh } from './hooks/usePullToRefresh';
import { useWeather } from './hooks/useWeather';
import { convertSolarToLunar } from './utils/lunarCalendar';

export function App() {
  const [activeTab, setActiveTab] = useState<TabKey>(() => {
    const saved = sessionStorage.getItem('nutrimint_active_tab_v1') as TabKey | null;
    if (saved && ['home', 'meal-plan', 'stats', 'profile'].includes(saved)) {
      return saved;
    }
    return 'home';
  });

  const handleSelectTab = (tab: TabKey) => {
    sessionStorage.setItem('nutrimint_active_tab_v1', tab);
    setActiveTab(tab);
  };

  const [scannerOpen, setScannerOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);

  const weather = useWeather();
  const { pullDistance, isRefreshing, isReadyToRelease } = usePullToRefresh();

  const {
    ownerAccount,
    loginLocalOwner,
    registerLocalOwner,
    loginQuickDemoOwner,
    logoutOwner,
    members,
    activeMemberId,
    selectMember,
    addMember,
    deleteMember,
    profile,
    metrics,
    dailyLogs,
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
    firebaseUser,
    firebaseError,
    isCloudConnected,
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
  } = useAppState();

  const [isBiometricUnlocked, setIsBiometricUnlocked] = useState(() => {
    if (!biometricLock.enabled) return true;
    const unlockedAt = Number(localStorage.getItem('nutrimint_bio_unlocked_at_v1') || '0');
    return Date.now() - unlockedAt < 24 * 60 * 60 * 1000;
  });

  const handleUnlockBiometric = () => {
    localStorage.setItem('nutrimint_bio_unlocked_at_v1', String(Date.now()));
    setIsBiometricUnlocked(true);
  };

  // Once logged in as Owner, do not force an extra vercel.app biometric verification popup
  useEffect(() => {
    if (ownerAccount) {
      localStorage.setItem('nutrimint_bio_unlocked_at_v1', String(Date.now()));
      setIsBiometricUnlocked(true);
    }
  }, [ownerAccount]);

  const calendarNotification = useCalendarReminders(reminders, markReminderNotified);

  const todayLunarInfo = useMemo(() => convertSolarToLunar(todayISO), [todayISO]);

  if (!ownerAccount) {
    return (
      <OwnerAuthModal
        firebaseAuth={firebaseAuth}
        onLoginLocal={loginLocalOwner}
        onRegisterLocal={registerLocalOwner}
        onQuickDemo={loginQuickDemoOwner}
      />
    );
  }

  if (biometricLock.enabled && !isBiometricUnlocked) {
    return (
      <BiometricLockScreen
        settings={biometricLock}
        onUnlock={handleUnlockBiometric}
      />
    );
  }

  return (
    <div className="min-h-screen flex justify-center">
      {/* Pull-to-refresh floating indicator */}
      {(pullDistance > 0 || isRefreshing) && (
        <div
          className="fixed top-3 inset-x-0 z-50 flex justify-center pointer-events-none transition-transform duration-150"
          style={{ transform: `translateY(${Math.max(0, pullDistance - 28)}px)` }}
        >
          <div className="flex items-center gap-2 rounded-full bg-white/95 px-4 py-2 text-xs font-bold text-emerald-700 shadow-lg border border-emerald-200 backdrop-blur-md">
            <RefreshCw
              className={`h-4 w-4 text-emerald-600 ${isRefreshing ? 'animate-spin' : ''}`}
            />
            <span>
              {isRefreshing
                ? 'Đang cập nhật dữ liệu...'
                : isReadyToRelease
                ? 'Thả ra để làm mới'
                : 'Kéo xuống để làm mới'}
            </span>
          </div>
        </div>
      )}

      {/* Mobile-first responsive shell */}
      <main className="w-full max-w-lg px-4 pt-3">
        {/* Top App Brand Header */}
        <header className="flex items-center justify-between gap-2 mb-3 px-1">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.png"
              alt="Quản lý dinh dưỡng"
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.dataset.fallback) {
                  img.dataset.fallback = '1';
                  img.src = '/icon.svg';
                }
              }}
              className="h-9 w-9 rounded-2xl object-cover shadow-sm border border-white/80 bg-white"
            />
            <span className="text-lg font-extrabold tracking-tight text-slate-800">
              Quản lý dinh dưỡng
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <InstallAppButton />
            <span
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold border ${
                isCloudConnected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-white/80 text-slate-500 border-slate-200'
              }`}
            >
              {isCloudConnected ? '☁️ Cloud' : '📱 Offline'}
            </span>
          </div>
        </header>

        <MemberSwitcherBar
          ownerAccount={ownerAccount}
          members={members}
          activeMemberId={activeMemberId}
          onSelectMember={selectMember}
          onAddMember={addMember}
          onLogout={logoutOwner}
        />

        {activeTab === 'home' && (
          <HomeTab
            profile={profile}
            metrics={metrics}
            todayISO={todayISO}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            selectedLog={selectedLog}
            apiKey={settings.geminiApiKey}
            waterReminder={waterReminder}
            onUpdateWaterReminder={setWaterReminder}
            fastingState={fastingState}
            onUpdateFasting={updateFastingState}
            cycleData={cycleData}
            cycleStatus={cycleStatus}
            onUpdateCycle={updateCycleData}
            weather={weather}
            customFoods={customFoods}
            reminders={reminders}
            calendarNotification={calendarNotification}
            onAddReminder={addReminder}
            onToggleReminder={toggleReminder}
            onDeleteReminder={deleteReminder}
            onSaveCustomFood={addCustomFood}
            onDeleteCustomFood={deleteCustomFood}
            onAddWater={(delta) => addWater(delta)}
            onSaveWatchData={(data) => updateWatchData(data)}
            onAddExercise={(entry) => addExerciseEntry(entry)}
            onDeleteExercise={(id) => deleteExerciseEntry(id)}
            onAddFood={(entry) => addFoodEntry(entry)}
            onUpdateFood={(id, patch) => updateFoodEntry(id, patch)}
            onDeleteFood={(id) => deleteFoodEntry(id)}
            onCopyMealsToToday={copyMealsToToday}
            onOpenScanner={() => setScannerOpen(true)}
          />
        )}

        {activeTab === 'meal-plan' && (
          <MealPlanTab
            apiKey={settings.geminiApiKey}
            profile={profile}
            metrics={metrics}
            lunarInfo={todayLunarInfo}
            weather={weather}
            cycleStatus={cycleStatus}
            onAddFood={(entry) => addFoodEntry(entry, todayISO)}
          />
        )}

        {activeTab === 'stats' && (
          <StatsTab
            profile={profile}
            metrics={metrics}
            dailyLogs={dailyLogs}
            weightHistory={weightHistory}
            onRecordWeight={(w) => recordWeight(w)}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileTab
            ownerAccount={ownerAccount}
            members={members}
            activeMemberId={activeMemberId}
            onSelectMember={selectMember}
            onDeleteMember={deleteMember}
            onLogoutOwner={logoutOwner}
            profile={profile}
            metrics={metrics}
            cycleData={cycleData}
            cycleStatus={cycleStatus}
            onUpdateCycle={updateCycleData}
            biometricLock={biometricLock}
            onUpdateBiometricLock={(next) => {
              setBiometricLock(next);
              if (next.enabled) {
                localStorage.setItem('nutrimint_bio_unlocked_at_v1', String(Date.now()));
                setIsBiometricUnlocked(true);
              } else {
                localStorage.removeItem('nutrimint_bio_unlocked_at_v1');
              }
            }}
            firebaseAuth={firebaseAuth}
            firebaseUser={firebaseUser}
            firebaseError={firebaseError}
            isCloudConnected={isCloudConnected}
            onUpdateProfile={updateProfile}
            onAddFood={(entry) => addFoodEntry(entry, todayISO)}
            onSaveWatchData={(data) => updateWatchData(data, todayISO)}
            onPushLocalToCloud={pushLocalDataToCloud}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenScanner={() => setScannerOpen(true)}
        onOpenVoiceLogger={() => setVoiceOpen(true)}
      />

      <VoiceFoodModal
        isOpen={voiceOpen}
        apiKey={settings.geminiApiKey}
        onClose={() => setVoiceOpen(false)}
        onSaveFoods={(entries) => {
          entries.forEach((entry) => addFoodEntry(entry, selectedDate));
        }}
      />

      <FoodScannerModal
        isOpen={scannerOpen}
        apiKey={settings.geminiApiKey}
        profile={profile}
        metrics={metrics}
        cycleStatus={cycleStatus}
        onClose={() => setScannerOpen(false)}
        onSaveFood={(entry) => addFoodEntry(entry, selectedDate)}
      />

      {!profile.onboardingCompleted && (
        <OnboardingModal
          profile={profile}
          metrics={metrics}
          onUpdateProfile={updateProfile}
          onComplete={() => updateProfile({ ...profile, onboardingCompleted: true })}
        />
      )}
    </div>
  );
}

export default App;
