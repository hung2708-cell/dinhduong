import { useState } from 'react';
import type { Auth } from 'firebase/auth';
import { Lock, LogIn, ShieldCheck, Sparkles, UserPlus } from 'lucide-react';
import { loginWithGoogle } from '../services/firebaseService';

interface OwnerAuthModalProps {
  firebaseAuth: Auth | null;
  onLoginLocal: (email: string, password: string) => { ok: boolean; error?: string };
  onRegisterLocal: (name: string, email: string, password: string) => { ok: boolean; error?: string };
  onQuickDemo: () => void;
}

export function OwnerAuthModal({
  firebaseAuth,
  onLoginLocal,
  onRegisterLocal,
  onQuickDemo,
}: OwnerAuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === 'register') {
      const res = onRegisterLocal(name, email, password);
      if (!res.ok) setError(res.error || 'Không thể đăng ký');
    } else {
      const res = onLoginLocal(email, password);
      if (!res.ok) setError(res.error || 'Đăng nhập thất bại');
    }
  };

  const handleGoogle = async () => {
    if (!firebaseAuth) return;
    setBusy(true);
    setError(null);
    localStorage.removeItem('nutrimint_logged_out_v1');
    try {
      await loginWithGoogle(firebaseAuth);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đăng nhập Google');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="glass-card w-full max-w-md rounded-3xl p-6 space-y-5">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-gradient-to-br from-[#34D399] to-[#10B981] text-white shadow-lg shadow-emerald-500/30">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-800">
            Đăng nhập Chính chủ
          </h1>
          <p className="text-xs text-slate-500">
            Quản lý dinh dưỡng cá nhân & theo dõi nhiều thành viên trong cùng tài khoản
          </p>
        </div>

        {/* Google 1-tap if Firebase configured */}
        {firebaseAuth && (
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogle}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-3 text-xs font-bold text-slate-700 shadow-xs hover:bg-slate-50 active:scale-[0.99] transition"
          >
            <span className="text-base font-extrabold text-emerald-600">G</span>
            Đăng nhập 1 chạm với Google (Firebase)
          </button>
        )}

        {/* Mode toggle */}
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              mode === 'login' ? 'bg-white text-emerald-600 shadow-2xs' : 'text-slate-500'
            }`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              mode === 'register' ? 'bg-white text-emerald-600 shadow-2xs' : 'text-slate-500'
            }`}
          >
            Tạo tài khoản Chính chủ
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' && (
            <div>
              <label className="text-[11px] font-semibold text-slate-600">
                Tên Chính chủ (Admin / Huấn luyện viên / Chủ gia đình)
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ví dụ: Hùng Lâm"
                className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
              />
            </div>
          )}

          <div>
            <label className="text-[11px] font-semibold text-slate-600">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-600">Mật khẩu</label>
            <div className="relative mt-1">
              <input
                type="password"
                required
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 4 ký tự"
                className="w-full rounded-2xl border border-slate-200 bg-white pl-3.5 pr-9 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
              />
              <Lock className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#34D399] to-[#10B981] py-3 text-sm font-bold text-white shadow-md hover:opacity-95 active:scale-[0.99] transition"
          >
            {mode === 'login' ? (
              <>
                <LogIn className="h-4 w-4" />
                Đăng nhập Chính chủ
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" />
                Đăng ký & Bắt đầu
              </>
            )}
          </button>
        </form>

        <div className="pt-2 border-t border-slate-100 text-center space-y-2">
          <button
            type="button"
            onClick={onQuickDemo}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Vào nhanh không cần mật khẩu (Dùng thử)
          </button>
        </div>
      </div>
    </div>
  );
}
