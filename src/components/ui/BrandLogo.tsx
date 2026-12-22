import blackboxLogo from '../../assets/images/blackbox_studio_logo.png';

interface BrandLogoProps {
  name?: string;
  logoUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Renders the BlackBox Studio brand lockup as a crisp, transparent RGBA graphic
 * restored directly from the physical storefront sign (matching exact letterforms
 * including the ornate "B", curled "k", unmistakable gothic "x", and hairline bars).
 * If a custom logo is uploaded from Admin Settings, that image takes priority.
 */
export function BrandLogo({
  name = 'BlackBox Studio',
  logoUrl,
  size = 'sm',
  className = '',
}: BrandLogoProps) {
  const heightClass =
    size === 'lg'
      ? 'h-24 sm:h-32'
      : size === 'md'
        ? 'h-16 sm:h-20'
        : size === 'xs'
          ? 'h-9'
          : 'h-10 sm:h-11';

  const src = logoUrl || blackboxLogo;

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      className={`${heightClass} w-auto object-contain select-none shrink-0 ${className}`}
    />
  );
}
