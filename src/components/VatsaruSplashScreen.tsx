import { VatsaruLogo } from './VatsaruLogo';

interface VatsaruSplashScreenProps {
  message?: string;
}

export function VatsaruSplashScreen({
  message = 'Mapping Indian routes and preparing your workspace...',
}: VatsaruSplashScreenProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-1 flex-col items-center justify-center bg-[#F5F2EB] px-6 py-12 text-center"
    >
      <div className="flex flex-col items-center rounded-2xl border border-[#E4DDD0] bg-white px-8 py-9 shadow-sm">
        <VatsaruLogo variant="primary" tone="light" size={64} showTagline />
        <div className="mt-6 h-1.5 w-44 overflow-hidden rounded-full bg-[#EAE3D4]">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-[#1E4D3B]" />
        </div>
        <p className="mt-3 text-xs font-medium text-[#5C636B]">{message}</p>
      </div>
    </div>
  );
}
