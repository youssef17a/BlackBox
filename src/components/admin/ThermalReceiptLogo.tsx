interface ThermalReceiptLogoProps {
  logoUrl?: string;
  compact?: boolean;
}

/**
 * Minimalist pure-black BlackBox Studio mark designed for 203 dpi thermal printers
 * (80mm / 58mm). Falls back to this crisp vector emblem when no custom logo is uploaded.
 */
export function ThermalReceiptLogo({ logoUrl, compact = false }: ThermalReceiptLogoProps) {
  const trimmed = (logoUrl || '').trim();
  if (trimmed) {
    return (
      <img
        src={trimmed}
        alt="BlackBox Studio"
        className={`block mx-auto mb-1.5 object-contain grayscale contrast-200 ${
          compact ? 'max-h-10 max-w-[110px]' : 'max-h-12 max-w-[140px]'
        }`}
      />
    );
  }

  return (
    <div className="flex flex-col items-center mb-2">
      <svg
        width={compact ? 38 : 44}
        height={compact ? 38 : 44}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="BlackBox Studio"
      >
        <rect x="4" y="4" width="56" height="56" stroke="#000000" strokeWidth="3.2" />
        <rect x="11" y="11" width="42" height="42" stroke="#000000" strokeWidth="1" />
        <text
          x="32"
          y="40.5"
          textAnchor="middle"
          fill="#000000"
          fontFamily="Georgia, 'Times New Roman', serif"
          fontSize="24"
          fontWeight="700"
          letterSpacing="-1"
        >
          BB
        </text>
      </svg>
      <div className="mt-1.5 w-full flex items-center justify-center gap-1.5">
        <span className="h-px w-5 bg-black" />
        <span className="text-[8px] font-bold tracking-[0.26em] uppercase text-black leading-none">
          STUDIO
        </span>
        <span className="h-px w-5 bg-black" />
      </div>
    </div>
  );
}
