import { useEffect, useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface InstallPwaButtonProps {
  variant?: 'light' | 'dark';
}

export function InstallPwaButton({ variant = 'light' }: InstallPwaButtonProps) {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;
    if (standalone) {
      setIsInstalled(true);
      return;
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (isInstalled) return null;

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstall()}
        className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
          variant === 'dark'
            ? 'border-gold/30 bg-gold/10 text-gold-light hover:bg-gold/20'
            : 'border-navy/15 bg-navy-soft/70 text-navy hover:bg-navy-soft'
        }`}
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>Pasang Aplikasi</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          onClick={() => setShowGuide(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="animate-panel-reveal w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-5 text-slate-800 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-navy-soft text-navy">
                <Smartphone className="h-5 w-5" />
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Tutup panduan"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h3 className="mt-3 text-base font-extrabold text-navy">
              Pasang di Layar Utama HP
            </h3>
            <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-600">
              <p>
                <strong className="text-slate-800">Android (Chrome):</strong>{' '}
                Ketuk ikon titik tiga di pojok kanan atas browser, lalu pilih{' '}
                <em>Tambahkan ke layar utama</em> atau <em>Instal aplikasi</em>.
              </p>
              <p>
                <strong className="text-slate-800">iPhone (Safari):</strong>{' '}
                Ketuk tombol <em>Bagikan</em> (ikon panah ke atas), lalu pilih{' '}
                <em>Tambah ke Layar Utama</em>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="btn-navy mt-4 w-full py-2 text-xs"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export default InstallPwaButton;
