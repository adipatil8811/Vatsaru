import { useEffect, useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!showIOSGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIOSGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showIOSGuide]);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E4D3B]/30 bg-[#EAF1ED] px-3 py-1.5 text-xs font-semibold text-[#1E4D3B] transition-colors hover:bg-[#DCE8E1] whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DED5C5] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1F22] hover:bg-[#FAF8F3] whitespace-nowrap shrink-0"
        >
          <Smartphone className="h-3.5 w-3.5 text-[#1E4D3B]" aria-hidden="true" />
          Install App
        </button>

        {showIOSGuide && (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1F22]/55 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[#E4DDD0] bg-white p-5 shadow-xl">
              <div className="flex items-center justify-between">
                <h3
                  id="ios-install-title"
                  className="font-display text-base font-semibold text-[#1C1F22]"
                >
                  Install Vatsaru on iOS
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#787F87] hover:bg-[#F5F2EB] hover:text-[#1C1F22]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-[#4A5058]">
                1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                <br />
                2. Scroll down and tap <strong>Add to Home Screen</strong> for
                instant offline access.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 min-h-[40px] w-full rounded-lg bg-[#1E4D3B] py-2 text-xs font-semibold text-white hover:bg-[#163A2C]"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 z-50 flex items-center gap-2 rounded-xl border border-[#D97724]/40 bg-[#FFF8F0] px-3.5 py-2.5 text-xs font-semibold text-[#7A3F0B] shadow-lg sm:right-auto"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#D97724]" aria-hidden="true" />
      <span>Offline Mode — Cached trips &amp; notes stay available.</span>
    </div>
  );
}
