import { useCallback, useEffect, useRef, useState } from 'react';
import { Fingerprint, KeyRound, Lock } from 'lucide-react';
import type { BiometricLockSettings } from '../types/nutrition';
import { verifyPlatformBiometric } from '../utils/webauthn';

interface BiometricLockScreenProps {
  settings: BiometricLockSettings;
  onUnlock: () => void;
}

export function BiometricLockScreen({ settings, onUnlock }: BiometricLockScreenProps) {
  const [showPinInput, setShowPinInput] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const autoTriedRef = useRef(false);

  const handleBiometricUnlock = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const ok = await verifyPlatformBiometric(settings.credentialId);
      if (ok) {
        onUnlock();
      } else {
        setError('Xác thực sinh trắc học không thành công.');
      }
    } catch {
      setError('Không thể xác thực vân tay/khuôn mặt. Bạn có thể dùng mã PIN dự phòng.');
    } finally {
      setBusy(false);
    }
  }, [settings.credentialId, onUnlock]);

  useEffect(() => {
    if (!autoTriedRef.current && settings.credentialId) {
      autoTriedRef.current = true;
      handleBiometricUnlock();
    }
  }, [settings.credentialId, handleBiometricUnlock]);

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin === settings.pinCode) {
      onUnlock();
    } else {
      setError('Mã PIN không đúng. Vui lòng thử lại.');
      setPin('');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="glass-card w-full max-w-sm rounded-3xl p-7 text-center space-y-5">
        <div className="mx-auto flex flex-col items-center gap-2.5">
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
            className="h-16 w-16 rounded-3xl object-cover shadow-md border border-white bg-white"
          />
          <h1 className="text-xl font-extrabold text-slate-800">Quản lý dinh dưỡng</h1>
          <p className="text-xs text-slate-500 flex items-center gap-1">
            <Lock className="h-3.5 w-3.5 text-emerald-600" />
            Ứng dụng đang được bảo vệ bằng khóa thiết bị
          </p>
        </div>

        {error && (
          <p className="rounded-2xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-600">
            {error}
          </p>
        )}

        {!showPinInput ? (
          <div className="space-y-3">
            <button
              type="button"
              disabled={busy}
              onClick={handleBiometricUnlock}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#34D399] to-[#10B981] py-3.5 text-sm font-bold text-white shadow-md hover:opacity-95 active:scale-[0.99] disabled:opacity-60 transition"
            >
              <Fingerprint className="h-5 w-5" />
              {busy ? 'Đang xác thực...' : 'Mở khóa bằng Vân tay / Khuôn mặt'}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowPinInput(true);
                setError(null);
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
            >
              <KeyRound className="h-4 w-4 text-emerald-600" />
              Nhập mã PIN dự phòng
            </button>
          </div>
        ) : (
          <form onSubmit={handlePinSubmit} className="space-y-3">
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              autoFocus
              required
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="••••"
              className="w-full rounded-2xl border border-slate-200 bg-white py-3 text-center text-2xl font-extrabold tracking-[0.6em] text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowPinInput(false);
                  setError(null);
                }}
                className="rounded-2xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-600"
              >
                Dùng Vân tay
              </button>
              <button
                type="submit"
                className="rounded-2xl bg-emerald-500 py-2.5 text-xs font-bold text-white hover:bg-emerald-600"
              >
                Xác nhận PIN
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
