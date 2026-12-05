import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'subtle';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'subtle' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          variant === 'primary'
            ? 'inline-flex items-center gap-2 rounded-lg bg-[#542719] px-4 py-2 text-sm font-semibold text-[#FFF8E8] hover:bg-[#3e1c12] dark:bg-[#FFC928] dark:text-[#24100A] dark:hover:bg-[#FFD83D] transition-colors whitespace-nowrap shrink-0'
            : 'inline-flex items-center gap-2 rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-xs font-semibold text-[#542719] hover:bg-[#FFF8E8] dark:border-[#FFC928]/25 dark:bg-[#241611] dark:text-[#F8EFE4] dark:hover:bg-[#311E17] transition-colors whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-4 h-4" />
        <span className="hidden sm:inline">Install Aplikasi</span>
        <span className="sm:hidden">Install</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={
          variant === 'primary'
            ? 'inline-flex items-center gap-2 rounded-lg bg-[#542719] px-4 py-2 text-sm font-semibold text-[#FFF8E8] hover:bg-[#3e1c12] dark:bg-[#FFC928] dark:text-[#24100A] dark:hover:bg-[#FFD83D] transition-colors whitespace-nowrap shrink-0'
            : 'inline-flex items-center gap-2 rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-xs font-semibold text-[#542719] hover:bg-[#FFF8E8] dark:border-[#FFC928]/25 dark:bg-[#241611] dark:text-[#F8EFE4] dark:hover:bg-[#311E17] transition-colors whitespace-nowrap shrink-0'
        }
      >
        <Smartphone className="w-4 h-4" />
        <span className="hidden sm:inline">Pasang di HP (PWA)</span>
        <span className="sm:hidden">PWA</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#542719]/15 bg-white p-6 shadow-xl dark:border-[#FFC928]/20 dark:bg-[#1F130F]">
            <div className="flex items-start justify-between gap-4">
              <h3 id="pwa-guide-title" className="text-lg font-bold text-[#33231D] dark:text-[#F8EFE4]">
                Pasang Wekker’s di Layar Utama
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Tutup panduan instalasi"
                className="rounded-lg p-1.5 text-[#542719]/70 hover:bg-[#FFF8E8] dark:text-[#F5E6D3]/70 dark:hover:bg-[#2D1B14]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2 text-sm text-[#33231D]/85 dark:text-[#F5E6D3]/85">
              {isIOS ? (
                <>
                  <p>1. Ketuk tombol <strong>Bagikan (Share)</strong> pada bilah Safari.</p>
                  <p>2. Gulir ke bawah dan pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.</p>
                </>
              ) : (
                <>
                  <p>1. Buka menu browser (ikon titik tiga di pojok kanan atas).</p>
                  <p>2. Pilih <strong>Install App</strong> atau <strong>Tambahkan ke Layar Utama</strong> untuk akses cepat kartu member.</p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-lg bg-[#C62828] py-2.5 text-sm font-semibold text-white hover:bg-[#8E1B1B] transition-colors"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
