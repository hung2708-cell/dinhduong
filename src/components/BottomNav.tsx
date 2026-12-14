import { BarChart3, Camera, Home, Mic, Sparkles, User } from 'lucide-react';

export type TabKey = 'home' | 'meal-plan' | 'stats' | 'profile';

interface BottomNavProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  onOpenScanner: () => void;
  onOpenVoiceLogger: () => void;
}

export function BottomNav({
  activeTab,
  onSelectTab,
  onOpenScanner,
  onOpenVoiceLogger,
}: BottomNavProps) {
  const leftTabs: { key: TabKey; label: string; icon: typeof Home }[] = [
    { key: 'home', label: 'Trang chủ', icon: Home },
    { key: 'meal-plan', label: 'Thực đơn AI', icon: Sparkles },
  ];

  const rightTabs: { key: TabKey; label: string; icon: typeof Home }[] = [
    { key: 'stats', label: 'Thống kê', icon: BarChart3 },
    { key: 'profile', label: 'Cá nhân', icon: User },
  ];

  const renderTab = (tab: { key: TabKey; label: string; icon: typeof Home }) => {
    const Icon = tab.icon;
    const isActive = activeTab === tab.key;
    return (
      <button
        key={tab.key}
        type="button"
        onClick={() => onSelectTab(tab.key)}
        className={`flex flex-1 flex-col items-center justify-center gap-1 py-2 transition-all duration-200 ${
          isActive
            ? 'text-emerald-600 scale-[1.03]'
            : 'text-slate-400 hover:text-slate-600'
        }`}
      >
        <div
          className={`flex h-8 w-12 items-center justify-center rounded-2xl transition-colors ${
            isActive ? 'bg-emerald-500/12' : 'bg-transparent'
          }`}
        >
          <Icon className="h-5 w-5" strokeWidth={isActive ? 2.4 : 1.9} />
        </div>
        <span className={`text-[11px] leading-none ${isActive ? 'font-bold' : 'font-medium'}`}>
          {tab.label}
        </span>
      </button>
    );
  };

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex justify-center pointer-events-none">
      <div className="glass-nav pointer-events-auto relative flex w-full max-w-lg items-center justify-between px-2 pt-1 pb-safe rounded-t-3xl">
        <div className="flex flex-1 items-center">{leftTabs.map(renderTab)}</div>

        {/* Center Floating Camera FAB + Voice Mic Button */}
        <div className="relative -top-5 mx-1 flex items-end gap-1.5">
          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={onOpenScanner}
              aria-label="Quét món ăn bằng AI"
              className="group relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#34D399] to-[#10B981] text-white shadow-[0_10px_25px_-5px_rgba(16,185,129,0.55)] ring-4 ring-white/95 transition-all duration-200 hover:scale-105 active:scale-95"
            >
              <Camera className="h-6 w-6 transition-transform group-hover:scale-110" strokeWidth={2.2} />
            </button>
            <span className="mt-1 text-[10px] font-bold text-emerald-700">Quét AI</span>
          </div>

          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={onOpenVoiceLogger}
              aria-label="Ghi món bằng giọng nói"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-emerald-600 shadow-md ring-2 ring-emerald-200 transition-all duration-200 hover:bg-emerald-50 hover:scale-105 active:scale-95"
            >
              <Mic className="h-4.5 w-4.5" strokeWidth={2.3} />
            </button>
            <span className="mt-1 text-[9px] font-bold text-slate-500">Nói</span>
          </div>
        </div>

        <div className="flex flex-1 items-center">{rightTabs.map(renderTab)}</div>
      </div>
    </nav>
  );
}
