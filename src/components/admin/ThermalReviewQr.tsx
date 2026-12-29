import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export const DEFAULT_REVIEW_QR_URL = 'https://maps.app.goo.gl/ojsTi8Khqo4fHnWv9';
export const DEFAULT_REVIEW_QR_LABEL =
  '¿Te gustó nuestro servicio?\nDéjanos tu valoración en Google Maps';

export function resolveReviewQrUrl(customUrl?: string, fallbackUrl?: string): string {
  for (const candidate of [customUrl, fallbackUrl, DEFAULT_REVIEW_QR_URL]) {
    const trimmed = (candidate || '').trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
  }
  return DEFAULT_REVIEW_QR_URL;
}

interface ThermalReviewQrProps {
  url?: string;
  fallbackUrl?: string;
  label?: string;
  compact?: boolean;
}

/**
 * Pure black-on-white Google Maps review QR block for thermal receipt previews.
 */
export function ThermalReviewQr({
  url,
  fallbackUrl,
  label,
  compact = false,
}: ThermalReviewQrProps) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const resolvedUrl = resolveReviewQrUrl(url, fallbackUrl);
  const text = (label ?? DEFAULT_REVIEW_QR_LABEL).trim();

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(resolvedUrl, {
      width: 260,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#FFFFFF' },
    })
      .then((res) => {
        if (active) setDataUrl(res);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [resolvedUrl]);

  return (
    <div className="mt-2.5 pt-2.5 border-t border-dashed border-black text-center">
      {text && <div className="text-[10px] font-bold leading-tight whitespace-pre-line">{text}</div>}
      <div className="text-[11px] tracking-[0.22em] leading-none my-1.5 text-black" aria-hidden="true">
        ★★★★★
      </div>
      {dataUrl && (
        <img
          src={dataUrl}
          alt="QR valoración Google Maps"
          className={`mx-auto block [image-rendering:pixelated] ${compact ? 'w-[100px] h-[100px]' : 'w-[116px] h-[116px]'}`}
        />
      )}
      <div className="text-[9px] mt-1">Escanea con tu cámara</div>
    </div>
  );
}
