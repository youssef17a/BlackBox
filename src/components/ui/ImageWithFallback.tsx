import { useState } from 'react';
import { Scissors } from 'lucide-react';

interface ImageWithFallbackProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  fallbackSubtitle?: string;
}

export function ImageWithFallback({
  src,
  alt,
  className = '',
  fallbackTitle,
  fallbackSubtitle,
}: ImageWithFallbackProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center bg-gradient-to-br from-[#1C1C22] via-[#151519] to-[#0E0E10] text-center px-6 py-8 select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #C8A97E 1px, transparent 1px), linear-gradient(to bottom, #C8A97E 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col items-center gap-2.5">
          <Scissors className="w-5 h-5 text-[#C8A97E]/75" strokeWidth={1.5} aria-hidden="true" />
          {fallbackTitle && (
            <span className="font-display text-xl tracking-wide text-[#F4F3EF]/90 leading-tight">
              {fallbackTitle}
            </span>
          )}
          {fallbackSubtitle && (
            <span className="text-xs text-[#9A98A3]">{fallbackSubtitle}</span>
          )}
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
