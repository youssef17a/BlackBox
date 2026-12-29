import QRCode from 'qrcode';
import blackboxThermalLogo from '../assets/images/blackbox_studio_logo_black.png';
import type { PaymentMethod, Receipt, ReceiptExtraItem } from '../types.ts';
import {
  DEFAULT_REVIEW_QR_LABEL,
  resolveReviewQrUrl,
} from '../components/admin/ThermalReviewQr.tsx';

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  efectivo: 'Efectivo',
  tarjeta: 'Tarjeta',
  bizum: 'Bizum',
};

function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatMoney(cents: number, symbol: string): string {
  return `${(cents / 100).toFixed(2).replace('.', ',')} ${symbol}`;
}

export function formatReceiptDateTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  try {
    return dt.toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function computeReceiptTotalsLocal(
  items: ReceiptExtraItem[],
  vatRate: number,
  vatIncluded: boolean,
): { subtotalCents: number; vatCents: number; totalCents: number } {
  const sumCents = items.reduce((acc, item) => acc + item.quantity * item.unitPriceCents, 0);
  const safeRate = Math.max(0, Math.min(50, Number(vatRate) || 0));
  if (vatIncluded) {
    const subtotalCents = safeRate > 0 ? Math.round(sumCents / (1 + safeRate / 100)) : sumCents;
    const vatCents = sumCents - subtotalCents;
    return { subtotalCents, vatCents, totalCents: sumCents };
  }
  const vatCents = Math.round(sumCents * (safeRate / 100));
  return { subtotalCents: sumCents, vatCents, totalCents: sumCents + vatCents };
}

function sanitizePrintLogoUrl(url?: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return `${window.location.origin}${trimmed}`;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return '';
}

function resolveBundledLogoUrl(assetUrl: string): string {
  if (!assetUrl) return '';
  if (assetUrl.startsWith('data:image/')) return assetUrl;
  if (assetUrl.startsWith('/')) return `${window.location.origin}${assetUrl}`;
  return assetUrl;
}

export function buildThermalReceiptHtml(
  receipt: Receipt,
  currencySymbol = '€',
  logoUrl?: string,
  reviewQrDataUrl?: string,
): string {
  const issuer = receipt.issuerSnapshot;
  const widthMm = issuer.paperWidth === '58mm' ? 58 : 80;
  const contentWidthMm = widthMm === 58 ? 48 : 70;
  const customLogo = issuer.showLogo ? sanitizePrintLogoUrl(logoUrl) : '';
  const defaultLogo = issuer.showLogo ? resolveBundledLogoUrl(blackboxThermalLogo) : '';
  const headerLogoHtml = issuer.showLogo
    ? customLogo
      ? `<img src="${escapeHtml(customLogo)}" alt="BlackBox Studio" class="logo" />`
      : defaultLogo
        ? `<img src="${escapeHtml(defaultLogo)}" alt="BlackBox Studio" class="logo-brand" />`
        : ''
    : '';

  const itemRows = receipt.items
    .map((item) => {
      const lineTotal = item.quantity * item.unitPriceCents;
      const qtyPrefix = item.quantity > 1 ? `${item.quantity}x ` : '';
      return `
        <tr>
          <td class="item-label">${escapeHtml(`${qtyPrefix}${item.label}`)}</td>
          <td class="item-price">${escapeHtml(formatMoney(lineTotal, currencySymbol))}</td>
        </tr>
        ${
          item.quantity > 1
            ? `<tr><td colspan="2" class="item-sub">${escapeHtml(
                `  (${item.quantity} × ${formatMoney(item.unitPriceCents, currencySymbol)})`,
              )}</td></tr>`
            : ''
        }
      `;
    })
    .join('');

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Tiquet ${escapeHtml(receipt.ticketNumber)}</title>
  <style>
    @page {
      size: ${widthMm}mm auto;
      margin: 0;
    }
    * {
      box-sizing: border-box;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #000000;
      font-family: 'Courier New', Courier, monospace;
      font-size: ${widthMm === 58 ? '11px' : '12px'};
      line-height: 1.35;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .ticket {
      width: ${contentWidthMm}mm;
      margin: 0 auto;
      padding: 4mm 1mm 8mm 1mm;
    }
    .center { text-align: center; }
    .logo {
      display: block;
      max-height: ${widthMm === 58 ? '14mm' : '16mm'};
      max-width: ${widthMm === 58 ? '34mm' : '42mm'};
      margin: 0 auto 2mm auto;
      filter: grayscale(100%) contrast(200%);
    }
    .logo-brand {
      display: block;
      max-height: ${widthMm === 58 ? '15mm' : '19mm'};
      max-width: ${widthMm === 58 ? '38mm' : '48mm'};
      width: auto;
      height: auto;
      margin: 0 auto 2.5mm auto;
    }
    .brand {
      font-size: ${widthMm === 58 ? '14px' : '16px'};
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .muted {
      font-size: ${widthMm === 58 ? '9.5px' : '10.5px'};
    }
    .sep {
      border-top: 1px dashed #000000;
      margin: 2.5mm 0;
    }
    .sep-solid {
      border-top: 1px solid #000000;
      margin: 2.5mm 0;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    td {
      padding: 0.6mm 0;
      vertical-align: top;
    }
    .item-label {
      padding-right: 2mm;
      word-break: break-word;
    }
    .item-price {
      text-align: right;
      white-space: nowrap;
      font-weight: 600;
    }
    .item-sub {
      font-size: 10px;
      padding-top: 0;
    }
    .meta-k { color: #000000; }
    .meta-v { text-align: right; white-space: nowrap; }
    .total-row td {
      font-size: ${widthMm === 58 ? '13px' : '15px'};
      font-weight: 700;
      padding-top: 1.5mm;
      padding-bottom: 1.5mm;
    }
    .footer {
      margin-top: 3mm;
      font-size: ${widthMm === 58 ? '9.5px' : '10.5px'};
      white-space: pre-line;
    }
    .qr-block {
      margin-top: 2mm;
      text-align: center;
    }
    .qr-title {
      font-size: ${widthMm === 58 ? '9.5px' : '10.5px'};
      font-weight: 700;
      line-height: 1.3;
      white-space: pre-line;
    }
    .qr-stars {
      font-size: ${widthMm === 58 ? '11px' : '13px'};
      letter-spacing: 0.18em;
      line-height: 1;
      margin: 1.6mm 0;
    }
    .qr-img {
      display: block;
      width: ${widthMm === 58 ? '28mm' : '32mm'};
      height: ${widthMm === 58 ? '28mm' : '32mm'};
      margin: 0 auto;
      image-rendering: pixelated;
    }
    .qr-hint {
      font-size: ${widthMm === 58 ? '8.5px' : '9.5px'};
      margin-top: 1.2mm;
    }
  </style>
</head>
<body>
  <div class="ticket">
    <div class="center">
      ${headerLogoHtml}
      <div class="brand">${escapeHtml(issuer.legalName)}</div>
      ${issuer.cif ? `<div class="muted">CIF/NIF: ${escapeHtml(issuer.cif)}</div>` : ''}
      ${issuer.address ? `<div class="muted">${escapeHtml(issuer.address)}</div>` : ''}
      ${issuer.city ? `<div class="muted">${escapeHtml(issuer.city)}</div>` : ''}
      ${issuer.phone ? `<div class="muted">Tel: ${escapeHtml(issuer.phone)}</div>` : ''}
      ${issuer.email ? `<div class="muted">${escapeHtml(issuer.email)}</div>` : ''}
    </div>

    <div class="sep"></div>

    <table>
      <tr>
        <td class="meta-k"><strong>FACTURA SIMPLIFICADA</strong></td>
        <td class="meta-v"><strong>${escapeHtml(receipt.ticketNumber)}</strong></td>
      </tr>
      <tr>
        <td class="meta-k">Fecha:</td>
        <td class="meta-v">${escapeHtml(formatReceiptDateTime(receipt.issuedAt))}</td>
      </tr>
      ${
        receipt.appointmentCode
          ? `<tr><td class="meta-k">Cita:</td><td class="meta-v">${escapeHtml(receipt.appointmentCode)}</td></tr>`
          : ''
      }
      ${
        receipt.barberName
          ? `<tr><td class="meta-k">Barbero:</td><td class="meta-v">${escapeHtml(receipt.barberName)}</td></tr>`
          : ''
      }
      ${
        receipt.clientName
          ? `<tr><td class="meta-k">Cliente:</td><td class="meta-v">${escapeHtml(receipt.clientName)}</td></tr>`
          : ''
      }
    </table>

    <div class="sep"></div>

    <table>
      <tr>
        <td class="item-label"><strong>CONCEPTO</strong></td>
        <td class="item-price"><strong>IMPORTE</strong></td>
      </tr>
      ${itemRows}
    </table>

    <div class="sep"></div>

    <table>
      <tr>
        <td>Base imponible:</td>
        <td class="item-price">${escapeHtml(formatMoney(receipt.subtotalCents, currencySymbol))}</td>
      </tr>
      <tr>
        <td>IVA (${escapeHtml(String(receipt.vatRate))}%):</td>
        <td class="item-price">${escapeHtml(formatMoney(receipt.vatCents, currencySymbol))}</td>
      </tr>
      <tr class="total-row">
        <td>TOTAL:</td>
        <td class="item-price">${escapeHtml(formatMoney(receipt.totalCents, currencySymbol))}</td>
      </tr>
    </table>

    <div class="sep-solid"></div>

    <table>
      <tr>
        <td><strong>Método de pago:</strong></td>
        <td class="item-price"><strong>${escapeHtml(PAYMENT_METHOD_LABELS[receipt.paymentMethod])}</strong></td>
      </tr>
    </table>

    ${
      receipt.notes
        ? `<div class="sep"></div><div class="muted">${escapeHtml(receipt.notes)}</div>`
        : ''
    }

    ${
      issuer.footerMessage
        ? `<div class="sep"></div><div class="center footer">${escapeHtml(issuer.footerMessage)}</div>`
        : ''
    }
    ${
      issuer.website
        ? `<div class="center muted" style="margin-top:2mm;">${escapeHtml(issuer.website)}</div>`
        : ''
    }
    ${
      issuer.showReviewQr !== false && reviewQrDataUrl
        ? `<div class="sep"></div>
           <div class="qr-block">
             <div class="qr-title">${escapeHtml(
               (issuer.reviewQrLabel ?? DEFAULT_REVIEW_QR_LABEL).trim() || DEFAULT_REVIEW_QR_LABEL,
             )}</div>
             <div class="qr-stars">&#9733;&#9733;&#9733;&#9733;&#9733;</div>
             <img src="${escapeHtml(reviewQrDataUrl)}" alt="QR Google Maps" class="qr-img" />
             <div class="qr-hint">Escanea con tu cámara</div>
           </div>`
        : ''
    }
  </div>
</body>
</html>`;
}

export function printThermalReceipt(
  receipt: Receipt,
  currencySymbol = '€',
  logoUrl?: string,
  reviewFallbackUrl?: string,
): void {
  const showReviewQr = receipt.issuerSnapshot.showReviewQr !== false;
  const qrUrl = resolveReviewQrUrl(receipt.issuerSnapshot.reviewQrUrl, reviewFallbackUrl);

  const openAndPrint = (reviewQrDataUrl?: string) => {
    const html = buildThermalReceiptHtml(receipt, currencySymbol, logoUrl, reviewQrDataUrl);
    const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  let printed = false;
  const triggerPrint = () => {
    if (printed) return;
    printed = true;
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      window.setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  };

  const waitForImagesAndPrint = () => {
    const imgs = Array.from(iframe.contentWindow?.document.images || []);
    const pending = imgs.filter((img) => !img.complete);
    if (pending.length === 0) {
      window.setTimeout(triggerPrint, 120);
      return;
    }
    let remaining = pending.length;
    const onDone = () => {
      remaining -= 1;
      if (remaining <= 0) window.setTimeout(triggerPrint, 80);
    };
    pending.forEach((img) => {
      img.addEventListener('load', onDone, { once: true });
      img.addEventListener('error', onDone, { once: true });
    });
    window.setTimeout(triggerPrint, 1200);
  };

    if (iframe.contentWindow?.document.readyState === 'complete') {
      waitForImagesAndPrint();
    } else {
      iframe.onload = waitForImagesAndPrint;
    }
  };

  if (!showReviewQr) {
    openAndPrint(undefined);
    return;
  }

  QRCode.toDataURL(qrUrl, {
    width: 320,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: '#000000', light: '#FFFFFF' },
  })
    .then((dataUrl) => openAndPrint(dataUrl))
    .catch(() => openAndPrint(undefined));
}
