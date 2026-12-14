import { useState } from 'react';
import type { Auth } from 'firebase/auth';
import { Lock, LogIn, ShieldCheck } from 'lucide-react';
import { loginWithEmail, loginWithGoogle } from '../services/firebaseService';

interface OwnerAuthModalProps {
  firebaseAuth: Auth | null;
  onLoginLocal: (email: string, password: string) => { ok: boolean; error?: string };
}

export function OwnerAuthModal({ firebaseAuth, onLoginLocal }: OwnerAuthModalProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    localStorage.removeItem('nutrimint_logged_out_v1');

    if (firebaseAuth) {
      setBusy(true);
      try {
        await loginWithEmail(firebaseAuth, email, password);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Email hoặc mật khẩu chưa đúng với tài khoản đã liên kết.'
        );
      } finally {
        setBusy(false);
      }
      return;
    }

    const res = onLoginLocal(email, password);
    if (!res.ok) setError(res.error || 'Tài khoản chưa được liên kết.');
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
            className="mx-auto h-14 w-14 rounded-3xl object-cover shadow-lg border border-white bg-white"
          />
          <h1 className="text-2xl font-extrabold text-slate-800">
            Quản lý dinh dưỡng
          </h1>
          <p className="text-xs text-slate-500 flex items-center justify-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Đăng nhập bằng tài khoản Chính chủ đã liên kết
          </p>
        </div>

        {/* Google 1-tap if Firebase configured */}
        {firebaseAuth && (
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogle}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#34D399] to-[#10B981] py-3.5 text-sm font-bold text-white shadow-md hover:opacity-95 active:scale-[0.99] disabled:opacity-60 transition"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-sm font-extrabold text-emerald-600">
              G
            </span>
            Đăng nhập bằng Google
          </button>
        )}

        <div className="relative flex items-center justify-center">
          <div className="border-t border-slate-200 w-full" />
          <span className="bg-white/90 px-3 text-[11px] font-semibold text-slate-400 whitespace-nowrap">
            Hoặc Email đã liên kết
          </span>
          <div className="border-t border-slate-200 w-full" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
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
                placeholder="Nhập mật khẩu"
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
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-white py-3 text-sm font-bold text-emerald-700 hover:bg-emerald-50 disabled:opacity-60 transition"
          >
            <LogIn className="h-4 w-4" />
            {busy ? 'Đang xác thực...' : 'Đăng nhập Email'}
          </button>
        </form>
      </div>
    </div>
  );
}
