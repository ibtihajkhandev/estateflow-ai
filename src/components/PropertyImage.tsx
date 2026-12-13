import { useEffect, useState } from 'react';
import { Building2 } from 'lucide-react';

interface PropertyImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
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

  if (!src || failed) {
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
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
