import React, { useState, useEffect } from 'react';
import { Download, X, Smartphone, Share } from 'lucide-react';
import { labSound } from '@/utils/soundEngine';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export const PWAInstallBanner: React.FC = () => {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isDismissed, setIsDismissed] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem('ruanglab:pwa-banner-dismissed') === '1';
    } catch {
      return false;
    }
  });
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    if (isStandalone) {
      setIsInstalled(true);
      return;
    }

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDetected = /iphone|ipad|ipod/.test(ua) && !('MSStream' in window);
    setIsIOS(iosDetected);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    labSound.playClick();
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
      setInstallPrompt(null);
      return;
    }
    if (isIOS) {
      setShowIOSGuide((prev) => !prev);
    }
  };

  if ((!installPrompt && !isIOS) || isDismissed || isInstalled) {
    return null;
  }

  return (
    <aside
      aria-label="Pemberitahuan Pasang Aplikasi RuangLABmu"
      data-testid="pwa-install-banner"
      className="fixed bottom-20 lg:bottom-4 left-3 sm:left-4 z-40 max-w-sm p-3.5 rounded-2xl bg-[var(--comfort-surface)] border border-[var(--comfort-border)] shadow-xl flex flex-col gap-2.5 transition-all"
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[var(--comfort-accent-solid)] flex items-center justify-center text-white shrink-0 shadow-xs">
          <Smartphone className="w-5 h-5" />
        </div>

        <div className="flex-1 min-w-0">
          <h4 className="text-xs font-bold text-[var(--comfort-text)] truncate">
            Pasang RuangLABmu (PWA)
          </h4>
          <p className="text-2xs text-[var(--comfort-text-muted)] leading-tight line-clamp-2">
            Praktikum sains offline tanpa internet dengan performa native.
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              void handleInstallClick();
            }}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[var(--comfort-accent-solid)] hover:opacity-90 text-white text-xs font-semibold flex items-center gap-1 shadow-xs transition-opacity cursor-pointer"
          >
            {isIOS && !installPrompt ? (
              <>
                <Share className="w-3.5 h-3.5" />
                <span>Panduan iOS</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>Pasang</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              labSound.playClick();
              setIsDismissed(true);
              try {
                window.localStorage.setItem('ruanglab:pwa-banner-dismissed', '1');
              } catch {
                // ignore storage error
              }
            }}
            aria-label="Tutup notifikasi pasang aplikasi"
            className="p-1.5 rounded-md text-[var(--comfort-text-muted)] hover:text-[var(--comfort-text)] hover:bg-[var(--comfort-surface-subtle)] cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showIOSGuide && isIOS && (
        <div className="text-2xs text-[var(--comfort-text-muted)] bg-[var(--comfort-surface-subtle)] border border-[var(--comfort-border)] rounded-xl p-2.5 leading-relaxed">
          Untuk memasang di iPhone/iPad: ketuk tombol <strong>Bagikan (Share)</strong> di bilah
          Safari, lalu pilih <strong>&quot;Tambahkan ke Layar Utama&quot; (Add to Home Screen)</strong>.
        </div>
      )}
    </aside>
  );
};
