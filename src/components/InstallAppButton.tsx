import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function InstallAppButton() {
  const { isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    const result = await promptInstall();
    if (result !== 'prompted') {
      setShowGuideModal(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="flex items-center gap-1 rounded-full bg-gradient-to-r from-[#34D399] to-[#10B981] px-2.5 py-1 text-[10px] font-bold text-white shadow-xs hover:opacity-95 active:scale-95 transition"
        title="Tạo lối tắt ra màn hình chính như app"
      >
        <Download className="h-3 w-3" />
        <span>Cài App</span>
      </button>

      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm p-0 sm:p-4">
          <div className="glass-card w-full max-w-sm rounded-t-3xl sm:rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-800">
                    Tạo lối tắt ra màn hình chính
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Mở toàn màn hình như ứng dụng bình thường
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2.5 rounded-2xl bg-emerald-50/70 border border-emerald-100 p-3.5 text-xs text-slate-700">
                <p className="font-bold text-emerald-900">Hướng dẫn cho iPhone / iPad:</p>
                <p className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-[11px] font-bold text-white shrink-0">
                    1
                  </span>
                  <span>
                    Bấm biểu tượng <strong>Chia sẻ</strong>{' '}
                    <Share className="inline h-3.5 w-3.5 text-sky-600" /> ở thanh công cụ trình duyệt.
                  </span>
                </p>
                <p className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-[11px] font-bold text-white shrink-0">
                    2
                  </span>
                  <span>
                    Cuộn xuống chọn <strong>&quot;Thêm vào MH chính&quot;</strong> (Add to Home Screen) → bấm <strong>Thêm</strong>.
                  </span>
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 rounded-2xl bg-emerald-50/70 border border-emerald-100 p-3.5 text-xs text-slate-700">
                <p className="font-bold text-emerald-900">Hướng dẫn cho Android / Máy tính:</p>
                <p>
                  1. Bấm menu <strong>⋮</strong> (góc trên bên phải trình duyệt Chrome/Edge).
                </p>
                <p>
                  2. Chọn <strong>&quot;Cài đặt ứng dụng&quot;</strong> hoặc <strong>&quot;Thêm vào màn hình chính&quot;</strong>.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full rounded-2xl bg-emerald-500 py-2.5 text-xs font-bold text-white hover:bg-emerald-600"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}
    </>
  );
}
