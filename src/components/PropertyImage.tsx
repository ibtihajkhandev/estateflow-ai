import { useEffect, useState } from 'react';
import { Building2 } from 'lucide-react';

interface PropertyImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

function isSafeImageSrc(value?: string): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'blob:'
    );
  } catch {
    return false;
  }
}

export function PropertyImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
}: PropertyImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const safeSrc = isSafeImageSrc(src) ? src : undefined;

  if (!safeSrc || failed) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-surface-container-low to-surface-container flex flex-col items-center justify-center p-3 text-center">
        <Building2 className="w-7 h-7 text-primary/70 mb-1.5" strokeWidth={1.6} />
        {fallbackLabel && (
          <span className="text-[11px] font-mono font-medium text-on-surface-variant line-clamp-2">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={safeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
