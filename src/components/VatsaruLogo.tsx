export type VatsaruLogoVariant = 'primary' | 'emblem' | 'compact' | 'monochrome';
export type VatsaruLogoTone = 'light' | 'dark';

export const VATSARU_LOGO_SRC =
  '/assets/aistudio/Sunset_Summit_Hiker_Emblem_6b130e59.png';

interface VatsaruLogoProps {
  variant?: VatsaruLogoVariant;
  tone?: VatsaruLogoTone;
  size?: number;
  showTagline?: boolean;
  className?: string;
}

function getSizeClasses(size: number): string {
  if (size <= 28) return 'h-7 w-7';
  if (size <= 32) return 'h-8 w-8';
  if (size <= 36) return 'h-9 w-9';
  if (size <= 40) return 'h-10 w-10';
  if (size <= 44) return 'h-11 w-11';
  if (size <= 52) return 'h-[52px] w-[52px]';
  if (size <= 64) return 'h-16 w-16';
  return 'h-[72px] w-[72px]';
}

export function VatsaruEmblemImage({
  variant = 'emblem',
  tone = 'light',
  size = 40,
  className = '',
}: {
  variant?: 'emblem' | 'compact' | 'monochrome';
  tone?: VatsaruLogoTone;
  size?: number;
  className?: string;
}) {
  const isMono = variant === 'monochrome';
  const sizeClass = getSizeClasses(size);
  const ringClass =
    tone === 'dark' ? 'ring-1 ring-[#D97724]/35' : '';
  const filterClass = isMono ? 'grayscale contrast-125 opacity-90' : '';

  return (
    <img
      src={VATSARU_LOGO_SRC}
      alt="Vatsaru emblem"
      width={size}
      height={size}
      className={`shrink-0 rounded-full object-cover aspect-square ${sizeClass} ${ringClass} ${filterClass} ${className}`}
    />
  );
}

export function VatsaruLogo({
  variant = 'primary',
  tone = 'light',
  size = 38,
  showTagline = false,
  className = '',
}: VatsaruLogoProps) {
  if (variant === 'emblem' || variant === 'compact') {
    return (
      <VatsaruEmblemImage
        variant={variant}
        tone={tone}
        size={size}
        className={className}
      />
    );
  }

  const textColor =
    tone === 'dark' ? 'text-[#F5F0E6]' : 'text-[#1C1F22]';
  const subColor =
    tone === 'dark' ? 'text-[#D6C3A5]' : 'text-[#1E4D3B]';
  const accentColor =
    tone === 'dark' ? 'bg-[#E88A38]' : 'bg-[#D97724]';

  return (
    <span
      className={`inline-flex items-center gap-2.5 select-none ${className}`}
    >
      <VatsaruEmblemImage
        variant={variant === 'monochrome' ? 'monochrome' : 'emblem'}
        tone={tone}
        size={size}
      />
      <span className="flex flex-col leading-none">
        <span className="inline-flex items-baseline gap-1">
          <span
            className={`font-display text-lg font-bold tracking-[0.06em] uppercase ${textColor}`}
          >
            Vatsaru
          </span>
          <span
            className={`inline-block h-1.5 w-1.5 rounded-full ${accentColor}`}
            aria-hidden="true"
          />
        </span>
        {showTagline && (
          <span
            className={`mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${subColor}`}
          >
            Your Journey, Your Story
          </span>
        )}
      </span>
    </span>
  );
}
