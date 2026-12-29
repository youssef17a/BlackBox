import blackboxThermalLogo from '../../assets/images/blackbox_studio_logo_black.png';

interface ThermalReceiptLogoProps {
  logoUrl?: string;
  compact?: boolean;
}

/**
 * Displays the authentic BlackBox Studio logo in pure black, optimized for
 * 80mm / 58mm thermal receipt printers. Uses a custom uploaded studio logo when set.
 */
export function ThermalReceiptLogo({ logoUrl, compact = false }: ThermalReceiptLogoProps) {
  const trimmed = (logoUrl || '').trim();
  const src = trimmed || blackboxThermalLogo;

  return (
    <img
      src={src}
      alt="BlackBox Studio"
      className={`block mx-auto mb-2 object-contain ${
        trimmed ? 'grayscale contrast-200' : ''
      } ${compact ? 'max-h-12 max-w-[140px]' : 'max-h-14 max-w-[175px]'}`}
    />
  );
}

