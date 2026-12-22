interface BrandLogoProps {
  name?: string;
  logoUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Renders the BlackBox Studio brand lockup matching the physical storefront sign:
 * ornate blackletter "BlackBox" over lowercase "studio" flanked by thin hairline bars.
 * Falls back gracefully to the uploaded custom logoUrl when provided.
 */
export function BrandLogo({
  name = 'BlackBox Studio',
  logoUrl,
  size = 'sm',
  className = '',
}: BrandLogoProps) {
  if (logoUrl) {
    const imgHeight =
      size === 'lg'
        ? 'h-16'
        : size === 'md'
          ? 'h-11'
          : size === 'xs'
            ? 'h-6'
            : 'h-8';
    return (
      <img
        src={logoUrl}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${imgHeight} w-auto object-contain shrink-0 ${className}`}
      />
    );
  }

  const trimmed = (name || 'BlackBox Studio').trim();
  const match = trimmed.match(/^(.*?)\s+(studio)$/i);
  const mainWord = match ? match[1] : trimmed;
  const subWord = match ? match[2].toLowerCase() : '';

  const sizeMap = {
    xs: {
      main: 'text-[1.25rem] leading-[0.88]',
      sub: 'text-[0.62rem] leading-none',
      bar: 'h-[1px]',
      gap: 'gap-1.5 mt-[2px]',
      leftFlex: 'flex-[3]',
      rightFlex: 'flex-[1]',
    },
    sm: {
      main: 'text-[1.6rem] leading-[0.86]',
      sub: 'text-[0.72rem] leading-none',
      bar: 'h-[1.25px]',
      gap: 'gap-1.5 mt-[2px]',
      leftFlex: 'flex-[3.4]',
      rightFlex: 'flex-[1]',
    },
    md: {
      main: 'text-[2.25rem] leading-[0.84]',
      sub: 'text-[0.95rem] leading-none',
      bar: 'h-[1.5px]',
      gap: 'gap-2 mt-[3px]',
      leftFlex: 'flex-[3.4]',
      rightFlex: 'flex-[1]',
    },
    lg: {
      main: 'text-[3.4rem] sm:text-[4.2rem] leading-[0.82]',
      sub: 'text-[1.25rem] sm:text-[1.5rem] leading-none',
      bar: 'h-[2px]',
      gap: 'gap-3 mt-1',
      leftFlex: 'flex-[3.2]',
      rightFlex: 'flex-[1]',
    },
  }[size];

  return (
    <span
      className={`inline-flex flex-col items-stretch select-none whitespace-nowrap shrink-0 text-[#F4F3EF] ${className}`}
      aria-label={trimmed}
    >
      <span
        className={`font-gothic font-normal tracking-[0.01em] text-[#F4F3EF] ${sizeMap.main}`}
        style={{ fontFamily: 'var(--font-gothic)' }}
      >
        {mainWord}
      </span>
      {subWord && (
        <span className={`flex items-center w-full ${sizeMap.gap}`} aria-hidden="true">
          <span className={`${sizeMap.leftFlex} ${sizeMap.bar} bg-[#D8D7D3]`} />
          <span
            className={`font-gothic font-normal text-[#EAE9E4] tracking-[0.02em] ${sizeMap.sub}`}
            style={{ fontFamily: 'var(--font-gothic)' }}
          >
            {subWord}
          </span>
          <span className={`${sizeMap.rightFlex} ${sizeMap.bar} bg-[#D8D7D3]`} />
        </span>
      )}
    </span>
  );
}
