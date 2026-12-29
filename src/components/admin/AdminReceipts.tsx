import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Loader2,
  Pencil,
  Printer,
  Save,
  Search,
} from 'lucide-react';
import type {
  Receipt,
  ReceiptPaperWidth,
  ReceiptSettings,
  StudioSettings,
} from '../../types.ts';
import { apiFetch } from '../../lib/api.ts';
import { formatCurrency } from '../../lib/format.ts';
import {
  computeReceiptTotalsLocal,
  formatReceiptDateTime,
  PAYMENT_METHOD_LABELS,
  printThermalReceipt,
} from '../../lib/printReceipt.ts';
import { TicketPrintModal } from './TicketPrintModal.tsx';
import { ThermalReceiptLogo } from './ThermalReceiptLogo.tsx';
import {
  DEFAULT_REVIEW_QR_LABEL,
  ThermalReviewQr,
} from './ThermalReviewQr.tsx';

interface AdminReceiptsProps {
  studio: StudioSettings;
}

export function AdminReceipts({ studio }: AdminReceiptsProps) {
  const [subTab, setSubTab] = useState<'settings' | 'history'>('settings');
  const [settings, setSettings] = useState<ReceiptSettings | null>(null);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [search, setSearch] = useState('');
  const [rectifyTarget, setRectifyTarget] = useState<Receipt | null>(null);

  const loadAll = useCallback(async () => {
    setFeedback(null);
    try {
      const [settingsRes, receiptsRes] = await Promise.all([
        apiFetch<{ settings: ReceiptSettings }>('/api/admin/receipt-settings'),
        apiFetch<{ receipts: Receipt[] }>('/api/admin/receipts'),
      ]);
      setSettings(settingsRes.settings);
      setReceipts(receiptsRes.receipts || []);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudieron cargar los datos de tiquets.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ settings: ReceiptSettings }>('/api/admin/receipt-settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      setSettings(res.settings);
      setFeedback({
        type: 'ok',
        text: 'Datos fiscales y configuración de impresora guardados correctamente.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error guardando los datos fiscales.',
      });
    } finally {
      setSaving(false);
    }
  }

  function handlePrintTest() {
    if (!settings) return;
    const sampleItems = [
      { id: 'test-1', label: 'Corte clásico', quantity: 1, unitPriceCents: 2200 },
      { id: 'test-2', label: 'Arreglo de barba', quantity: 1, unitPriceCents: 1400 },
    ];
    const totals = computeReceiptTotalsLocal(sampleItems, settings.vatRate, settings.vatIncluded);
    const sampleReceipt: Receipt = {
      id: 'test-print',
      ticketNumber: `${settings.ticketPrefix || 'T'}-PRUEBA`,
      appointmentId: 'test',
      appointmentCode: 'BB-PRUEBA',
      issuedAt: new Date().toISOString(),
      barberName: 'Equipo BlackBox',
      clientName: 'Cliente de prueba',
      paymentMethod: 'tarjeta',
      items: sampleItems,
      ...totals,
      vatRate: settings.vatRate,
      notes: 'Tiquet de prueba de impresora térmica.',
      issuedByName: 'Super Admin',
      issuerSnapshot: settings,
    };
    printThermalReceipt(sampleReceipt, studio.currencySymbol, studio.logoUrl, studio.mapsUrl);
  }

  const filteredReceipts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return receipts;
    return receipts.filter(
      (r) =>
        r.ticketNumber.toLowerCase().includes(q) ||
        r.clientName.toLowerCase().includes(q) ||
        r.barberName.toLowerCase().includes(q) ||
        r.appointmentCode.toLowerCase().includes(q) ||
        PAYMENT_METHOD_LABELS[r.paymentMethod].toLowerCase().includes(q),
    );
  }, [receipts, search]);

  const sampleTotals = useMemo(() => {
    const sampleItems = [
      { id: 's1', label: 'Corte clásico', quantity: 1, unitPriceCents: 2200 },
      { id: 's2', label: 'Cera mate', quantity: 1, unitPriceCents: 1200 },
    ];
    return computeReceiptTotalsLocal(
      sampleItems,
      settings?.vatRate ?? 21,
      settings?.vatIncluded ?? true,
    );
  }, [settings?.vatRate, settings?.vatIncluded]);

  if (loading || !settings) {
    return <div className="py-16 text-center text-sm text-[#9A98A3]">Cargando tiquets…</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F3EF]">
            Tiquets e impresora térmica
          </h1>
          <p className="mt-1 text-sm text-[#9A98A3]">
            Configura los datos fiscales (CIF, dirección, IVA, pie de tiquet) y rectifica tiquets emitidos.
          </p>
        </div>
        <button
          type="button"
          onClick={handlePrintTest}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#3B82F6] transition-colors cursor-pointer shrink-0"
        >
          <Printer className="w-4 h-4" />
          <span>Imprimir tiquet de prueba</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3 border text-xs ${
            feedback.type === 'ok'
              ? 'border-[#16A34A]/45 bg-[#16A34A]/10 text-[#7DD3A2]'
              : 'border-[#DC2626]/45 bg-[#DC2626]/10 text-[#F09A9A]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="flex gap-2 border-b border-[#272730] pb-3">
        <button
          type="button"
          onClick={() => setSubTab('settings')}
          className={`px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
            subTab === 'settings'
              ? 'bg-[#C8A97E]/15 text-[#C8A97E] border border-[#C8A97E]/40'
              : 'text-[#A9A7B2] border border-[#272730] hover:text-[#F4F3EF]'
          }`}
        >
          Datos fiscales e impresora
        </button>
        <button
          type="button"
          onClick={() => setSubTab('history')}
          className={`px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
            subTab === 'history'
              ? 'bg-[#C8A97E]/15 text-[#C8A97E] border border-[#C8A97E]/40'
              : 'text-[#A9A7B2] border border-[#272730] hover:text-[#F4F3EF]'
          }`}
        >
          Historial y rectificaciones ({receipts.length})
        </button>
      </div>

      {subTab === 'settings' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-8 bg-[#151519] border border-[#272730] p-6 space-y-5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">
                  Nombre fiscal / Razón social *
                </label>
                <input
                  required
                  value={settings.legalName}
                  onChange={(e) => setSettings({ ...settings, legalName: e.target.value })}
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">CIF / NIF</label>
                <input
                  value={settings.cif}
                  onChange={(e) => setSettings({ ...settings, cif: e.target.value })}
                  placeholder="Ej. B12345678 o 12345678A"
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">Dirección fiscal</label>
                <input
                  value={settings.address}
                  onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">CP y ciudad</label>
                <input
                  value={settings.city}
                  onChange={(e) => setSettings({ ...settings, city: e.target.value })}
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">Teléfono</label>
                <input
                  value={settings.phone}
                  onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">Correo electrónico</label>
                <input
                  type="email"
                  value={settings.email}
                  onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[#272730]">
              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">Prefijo numeración</label>
                <input
                  required
                  maxLength={8}
                  value={settings.ticketPrefix}
                  onChange={(e) => setSettings({ ...settings, ticketPrefix: e.target.value.toUpperCase() })}
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">IVA (%)</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step="1"
                  value={settings.vatRate}
                  onChange={(e) => setSettings({ ...settings, vatRate: Number(e.target.value) || 0 })}
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">Ancho de papel térmico</label>
                <select
                  value={settings.paperWidth}
                  onChange={(e) =>
                    setSettings({ ...settings, paperWidth: e.target.value as ReceiptPaperWidth })
                  }
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
                >
                  <option value="80mm">80 mm (estándar)</option>
                  <option value="58mm">58 mm (compacto)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-6 text-xs text-[#F4F3EF]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.vatIncluded}
                  onChange={(e) => setSettings({ ...settings, vatIncluded: e.target.checked })}
                  className="accent-[#C8A97E]"
                />
                <span>Los precios ya incluyen IVA</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.showLogo}
                  onChange={(e) => setSettings({ ...settings, showLogo: e.target.checked })}
                  className="accent-[#C8A97E]"
                />
                <span>Mostrar logotipo en el tiquet</span>
              </label>
            </div>

            <div>
              <label className="block text-xs text-[#9A98A3] mb-1">Mensaje de pie de tiquet</label>
              <textarea
                rows={2}
                value={settings.footerMessage}
                onChange={(e) => setSettings({ ...settings, footerMessage: e.target.value })}
                placeholder="¡Gracias por tu visita! Vuelve pronto."
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#9A98A3] mb-1">Web en el pie</label>
              <input
                value={settings.website}
                onChange={(e) => setSettings({ ...settings, website: e.target.value })}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
              />
            </div>

            <div className="pt-3 border-t border-[#272730] space-y-3">
              <label className="flex items-center gap-2 text-xs text-[#F4F3EF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.showReviewQr !== false}
                  onChange={(e) => setSettings({ ...settings, showReviewQr: e.target.checked })}
                  className="accent-[#C8A97E]"
                />
                <span>Mostrar código QR de valoración en Google Maps al final del tiquet</span>
              </label>

              {settings.showReviewQr !== false && (
                <div className="grid grid-cols-1 gap-3 pl-6">
                  <div>
                    <label className="block text-xs text-[#9A98A3] mb-1">
                      Texto sobre el QR
                    </label>
                    <textarea
                      rows={2}
                      value={settings.reviewQrLabel ?? DEFAULT_REVIEW_QR_LABEL}
                      onChange={(e) =>
                        setSettings({ ...settings, reviewQrLabel: e.target.value })
                      }
                      placeholder={DEFAULT_REVIEW_QR_LABEL}
                      className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9A98A3] mb-1">
                      Enlace de Google Maps para el QR
                    </label>
                    <input
                      type="url"
                      value={settings.reviewQrUrl || ''}
                      onChange={(e) => setSettings({ ...settings, reviewQrUrl: e.target.value })}
                      placeholder={studio.mapsUrl || 'https://maps.app.goo.gl/...'}
                      className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
                    />
                    <p className="mt-1 text-[11px] text-[#7D7B88]">
                      Si lo dejas vacío, se usa automáticamente el enlace de Google Maps guardado en Ajustes del estudio.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] disabled:opacity-60 cursor-pointer"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Guardar datos del tiquet</span>
              </button>
            </div>

            <div className="pt-4 border-t border-[#272730] space-y-2 text-xs text-[#A9A7B2] leading-relaxed">
              <div className="font-semibold text-[#F4F3EF]">
                Cómo conectar la impresora térmica en el local
              </div>
              <ol className="list-decimal list-inside space-y-1">
                <li>
                  Instala la impresora térmica (USB, Wi-Fi/red o Bluetooth) con su driver en el ordenador o tablet del mostrador.
                </li>
                <li>
                  Ponla como impresora predeterminada y en las opciones de impresión elige el tamaño de papel ({settings.paperWidth}), <strong>Márgenes: Ninguno</strong> y desactiva <strong>Encabezados y pies de página</strong>.
                </li>
                <li>
                  Pulsa <strong>Imprimir tiquet de prueba</strong> arriba para comprobar el corte y el centrado.
                </li>
              </ol>
            </div>
          </form>

          {/* Preview Column */}
          <div className="lg:col-span-4 flex flex-col items-center">
            <div className="text-[11px] uppercase tracking-wider text-[#9A98A3] mb-2">
              Ejemplo de tiquet ({settings.paperWidth})
            </div>
            <div
              className={`bg-white text-black font-mono text-[11px] leading-snug p-4 shadow-xl border border-[#2F2F3A] ${
                settings.paperWidth === '58mm' ? 'w-[215px]' : 'w-[280px]'
              }`}
            >
              <div className="text-center space-y-0.5">
                {settings.showLogo && (
                  <ThermalReceiptLogo
                    logoUrl={studio.logoUrl}
                    compact={settings.paperWidth === '58mm'}
                  />
                )}
                <div className="text-sm font-bold uppercase tracking-wide">
                  {settings.legalName || studio.name}
                </div>
                {settings.cif && <div className="text-[10px]">CIF/NIF: {settings.cif}</div>}
                {settings.address && <div className="text-[10px]">{settings.address}</div>}
                {settings.city && <div className="text-[10px]">{settings.city}</div>}
                {settings.phone && <div className="text-[10px]">Tel: {settings.phone}</div>}
              </div>

              <div className="border-t border-dashed border-black my-2.5" />

              <div className="text-[10px] space-y-0.5">
                <div className="flex justify-between font-bold">
                  <span>FACTURA SIMPLIFICADA</span>
                  <span>{settings.ticketPrefix || 'T'}-2026-0001</span>
                </div>
                <div className="flex justify-between">
                  <span>Fecha:</span>
                  <span>{formatReceiptDateTime(new Date().toISOString())}</span>
                </div>
              </div>

              <div className="border-t border-dashed border-black my-2.5" />

              <div className="text-[10px] space-y-1">
                <div className="flex justify-between">
                  <span>Corte clásico</span>
                  <span>{formatCurrency(2200, studio.currencySymbol)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Cera mate</span>
                  <span>{formatCurrency(1200, studio.currencySymbol)}</span>
                </div>
              </div>

              <div className="border-t border-dashed border-black my-2.5" />

              <div className="text-[10px] space-y-0.5">
                <div className="flex justify-between">
                  <span>Base imponible:</span>
                  <span>{formatCurrency(sampleTotals.subtotalCents, studio.currencySymbol)}</span>
                </div>
                <div className="flex justify-between">
                  <span>IVA ({settings.vatRate}%):</span>
                  <span>{formatCurrency(sampleTotals.vatCents, studio.currencySymbol)}</span>
                </div>
                <div className="flex justify-between font-bold text-xs pt-1">
                  <span>TOTAL:</span>
                  <span>{formatCurrency(sampleTotals.totalCents, studio.currencySymbol)}</span>
                </div>
              </div>

              <div className="border-t border-black my-2.5" />
              <div className="flex justify-between text-[10px] font-bold">
                <span>Método de pago:</span>
                <span>Bizum</span>
              </div>

              {settings.footerMessage && (
                <>
                  <div className="border-t border-dashed border-black my-2.5" />
                  <div className="text-center text-[10px] whitespace-pre-line">
                    {settings.footerMessage}
                  </div>
                </>
              )}
              {settings.website && (
                <div className="text-center text-[10px] mt-1">{settings.website}</div>
              )}
              {settings.showReviewQr !== false && (
                <ThermalReviewQr
                  url={settings.reviewQrUrl}
                  fallbackUrl={studio.mapsUrl}
                  label={settings.reviewQrLabel}
                  compact={settings.paperWidth === '58mm'}
                />
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="w-4 h-4 text-[#7D7B88] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nº tiquet, cliente, pago…"
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#151519] border border-[#272730] text-[#F4F3EF]"
            />
          </div>

          {filteredReceipts.length === 0 ? (
            <div className="bg-[#151519] border border-[#272730] p-10 text-center">
              <p className="text-sm text-[#F4F3EF] font-medium">Aún no hay tiquets emitidos</p>
              <p className="mt-1 text-xs text-[#9A98A3]">
                Cuando emitas un tiquet desde la agenda o el calendario, aparecerá aquí para reimprimir o rectificar.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredReceipts.map((rcp) => (
                <div
                  key={rcp.id}
                  className="bg-[#151519] border border-[#272730] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm font-semibold text-[#C8A97E]">
                        {rcp.ticketNumber}
                      </span>
                      <span className="text-sm font-medium text-[#F4F3EF]">{rcp.clientName}</span>
                      <span className="px-2 py-0.5 text-[11px] border border-[#2F2F3A] text-[#D7D5DF]">
                        {PAYMENT_METHOD_LABELS[rcp.paymentMethod]}
                      </span>
                      <span className="font-mono text-sm font-semibold text-[#F4F3EF]">
                        {formatCurrency(rcp.totalCents, studio.currencySymbol)}
                      </span>
                      {rcp.rectifiedAt && (
                        <span className="text-[10px] text-[#FCD34D] border border-[#F59E0B]/40 px-1.5 py-0.5">
                          Rectificado
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#9A98A3]">
                      {formatReceiptDateTime(rcp.issuedAt)} · {rcp.barberName} ·{' '}
                      {rcp.items.map((i) => (i.quantity > 1 ? `${i.quantity}x ${i.label}` : i.label)).join(', ')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        printThermalReceipt(rcp, studio.currencySymbol, studio.logoUrl, studio.mapsUrl)
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#F4F3EF] border border-[#2F2F3A] hover:border-[#C8A97E] cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Reimprimir</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRectifyTarget(rcp)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#C8A97E] border border-[#C8A97E]/40 hover:bg-[#C8A97E]/15 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Rectificar</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {rectifyTarget && (
        <TicketPrintModal
          studio={studio}
          existingReceipt={rectifyTarget}
          canRectify
          onClose={() => setRectifyTarget(null)}
          onIssued={(updated) => {
            setReceipts((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
          }}
        />
      )}
    </div>
  );
}
