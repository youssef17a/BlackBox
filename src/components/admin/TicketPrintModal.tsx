import { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  CreditCard,
  Loader2,
  Plus,
  Printer,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Appointment,
  PaymentMethod,
  Receipt,
  ReceiptExtraItem,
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
import { ThermalReceiptLogo } from './ThermalReceiptLogo.tsx';
import { ThermalReviewQr } from './ThermalReviewQr.tsx';

const QUICK_EXTRAS: Array<{ label: string; unitPriceCents: number }> = [
  { label: 'Cera mate', unitPriceCents: 1200 },
  { label: 'Aceite barba', unitPriceCents: 1400 },
  { label: 'Arreglo cejas', unitPriceCents: 500 },
  { label: 'Lavado', unitPriceCents: 400 },
  { label: 'Diseño / líneas', unitPriceCents: 500 },
  { label: 'Toalla caliente', unitPriceCents: 600 },
];

interface TicketPrintModalProps {
  studio: StudioSettings;
  appointment?: Appointment;
  existingReceipt?: Receipt;
  canRectify?: boolean;
  onClose: () => void;
  onIssued?: (receipt: Receipt) => void;
}

export function TicketPrintModal({
  studio,
  appointment,
  existingReceipt,
  canRectify = false,
  onClose,
  onIssued,
}: TicketPrintModalProps) {
  const [settings, setSettings] = useState<ReceiptSettings | null>(
    existingReceipt?.issuerSnapshot || null,
  );
  const [linkedReceipts, setLinkedReceipts] = useState<Receipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    existingReceipt?.paymentMethod || 'efectivo',
  );
  const [items, setItems] = useState<ReceiptExtraItem[]>(() => {
    if (existingReceipt) return existingReceipt.items.map((i) => ({ ...i }));
    if (appointment) {
      return [
        {
          id: `srv-${Date.now()}`,
          label: appointment.serviceSnapshot.name,
          quantity: 1,
          unitPriceCents: appointment.serviceSnapshot.priceCents,
        },
      ];
    }
    return [];
  });
  const [notes, setNotes] = useState(existingReceipt?.notes || '');
  const [customLabel, setCustomLabel] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [issuedReceipt, setIssuedReceipt] = useState<Receipt | null>(existingReceipt || null);

  const isRectifyMode = Boolean(existingReceipt && canRectify);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const requests: Array<Promise<unknown>> = [
          apiFetch<{ settings: ReceiptSettings }>('/api/admin/receipt-settings'),
        ];
        if (appointment && !existingReceipt) {
          requests.push(
            apiFetch<{ receipts: Receipt[] }>(
              `/api/admin/receipts?appointmentId=${encodeURIComponent(appointment.id)}`,
            ),
          );
        }
        const [settingsRes, receiptsRes] = (await Promise.all(requests)) as [
          { settings: ReceiptSettings },
          { receipts: Receipt[] } | undefined,
        ];
        if (!active) return;
        if (!existingReceipt) {
          setSettings(settingsRes.settings);
        }
        if (receiptsRes?.receipts?.length) {
          setLinkedReceipts(receiptsRes.receipts);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'No se pudieron cargar los datos del tiquet.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [appointment, existingReceipt]);

  const totals = useMemo(() => {
    const rate = settings?.vatRate ?? 21;
    const included = settings?.vatIncluded ?? true;
    return computeReceiptTotalsLocal(items, rate, included);
  }, [items, settings]);

  function addItem(label: string, unitPriceCents: number) {
    setItems((prev) => [
      ...prev,
      {
        id: `itm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: label.trim(),
        quantity: 1,
        unitPriceCents: Math.max(0, Math.round(unitPriceCents)),
      },
    ]);
  }

  function handleAddCustom() {
    const label = customLabel.trim();
    const parsed = Number(customPrice.replace(',', '.'));
    if (!label || Number.isNaN(parsed) || parsed < 0) {
      setError('Indica un concepto y un importe válidos.');
      return;
    }
    setError('');
    addItem(label, Math.round(parsed * 100));
    setCustomLabel('');
    setCustomPrice('');
  }

  function updateItem(id: string, patch: Partial<ReceiptExtraItem>) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((it) => it.id !== id));
  }

  async function handleSaveAndPrint(shouldPrint: boolean) {
    setError('');
    setSuccess('');
    if (items.length === 0) {
      setError('Añade al menos un concepto para emitir el tiquet.');
      return;
    }
    if (items.some((i) => !i.label.trim())) {
      setError('Todos los conceptos deben tener un nombre.');
      return;
    }

    setSaving(true);
    try {
      let saved: Receipt;
      if (isRectifyMode && existingReceipt) {
        const res = await apiFetch<{ receipt: Receipt }>(`/api/admin/receipts/${existingReceipt.id}`, {
          method: 'PUT',
          body: JSON.stringify({ paymentMethod, items, notes }),
        });
        saved = res.receipt;
        setSuccess(`Tiquet ${saved.ticketNumber} rectificado correctamente.`);
      } else if (appointment) {
        const res = await apiFetch<{ receipt: Receipt }>('/api/admin/receipts', {
          method: 'POST',
          body: JSON.stringify({
            appointmentId: appointment.id,
            paymentMethod,
            items,
            notes,
          }),
        });
        saved = res.receipt;
        setLinkedReceipts((prev) => [saved, ...prev]);
        setSuccess(`Tiquet ${saved.ticketNumber} emitido.`);
      } else {
        throw new Error('No hay cita asociada para emitir el tiquet.');
      }

      setIssuedReceipt(saved);
      onIssued?.(saved);
      if (shouldPrint) {
        printThermalReceipt(saved, studio.currencySymbol, studio.logoUrl, studio.mapsUrl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo emitir el tiquet.');
    } finally {
      setSaving(false);
    }
  }

  const previewIssuer = settings;

  const paymentOptions: Array<{ id: PaymentMethod; label: string; icon: typeof Banknote }> = [
    { id: 'efectivo', label: 'Efectivo', icon: Banknote },
    { id: 'tarjeta', label: 'Tarjeta', icon: CreditCard },
    { id: 'bizum', label: 'Bizum', icon: Smartphone },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Emitir e imprimir tiquet"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-[#151519] border border-[#2F2F3A] my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#272730] flex items-center justify-between shrink-0">
          <div>
            <h3 className="font-display text-2xl font-semibold text-[#F4F3EF]">
              {isRectifyMode
                ? `Rectificar tiquet ${existingReceipt?.ticketNumber}`
                : `Tiquet · Cita ${appointment?.code || ''}`}
            </h3>
            <p className="text-xs text-[#9A98A3] mt-0.5">
              Añade productos o suplementos, elige el método de pago e imprime en tu impresora térmica.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#9A98A3] hover:text-[#F4F3EF] p-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-[#9A98A3]">Cargando datos del tiquet…</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 overflow-y-auto flex-1">
            {/* Form Column */}
            <div className="lg:col-span-7 space-y-5">
              {error && (
                <div className="p-3 border border-[#DC2626]/45 bg-[#DC2626]/10 text-xs text-[#F09A9A]">
                  {error}
                </div>
              )}
              {success && (
                <div className="p-3 border border-[#16A34A]/45 bg-[#16A34A]/10 text-xs text-[#7DD3A2]">
                  {success}
                </div>
              )}

              {!isRectifyMode && linkedReceipts.length > 0 && (
                <div className="p-3 border border-[#272730] bg-[#0E0E10] space-y-2">
                  <div className="text-[11px] font-medium text-[#C8A97E]">
                    Tiquets ya emitidos para esta cita
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {linkedReceipts.map((rcp) => (
                      <button
                        key={rcp.id}
                        type="button"
                        onClick={() =>
                          printThermalReceipt(rcp, studio.currencySymbol, studio.logoUrl, studio.mapsUrl)
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] border border-[#2F2F3A] text-[#F4F3EF] hover:border-[#C8A97E] cursor-pointer"
                      >
                        <Printer className="w-3 h-3 text-[#C8A97E]" />
                        <span>
                          Reimprimir {rcp.ticketNumber} (
                          {formatCurrency(rcp.totalCents, studio.currencySymbol)})
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Payment Method */}
              <div>
                <div className="text-xs text-[#9A98A3] mb-2">Método de pago</div>
                <div className="grid grid-cols-3 gap-2">
                  {paymentOptions.map((opt) => {
                    const Icon = opt.icon;
                    const active = paymentMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPaymentMethod(opt.id)}
                        className={`flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#2563EB] border-[#3B82F6] text-white'
                            : 'bg-[#0E0E10] border-[#2F2F3A] text-[#A9A7B2] hover:text-[#F4F3EF]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Line Items */}
              <div className="space-y-2.5">
                <div className="text-xs text-[#9A98A3]">Conceptos del tiquet</div>
                <div className="space-y-2">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="grid grid-cols-12 gap-2 items-center bg-[#0E0E10] border border-[#272730] p-2"
                    >
                      <input
                        type="text"
                        value={item.label}
                        onChange={(e) => updateItem(item.id, { label: e.target.value })}
                        className="col-span-6 bg-transparent border border-[#272730] px-2 py-1.5 text-xs text-[#F4F3EF]"
                        placeholder="Concepto"
                      />
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={item.quantity}
                        onChange={(e) =>
                          updateItem(item.id, { quantity: Math.max(1, Number(e.target.value) || 1) })
                        }
                        className="col-span-2 bg-transparent border border-[#272730] px-2 py-1.5 text-xs text-[#F4F3EF] font-mono text-center"
                        title="Cantidad"
                      />
                      <input
                        type="number"
                        min={0}
                        step="0.50"
                        value={(item.unitPriceCents / 100).toFixed(2)}
                        onChange={(e) => {
                          const parsed = Number(e.target.value);
                          if (!Number.isNaN(parsed) && parsed >= 0) {
                            updateItem(item.id, { unitPriceCents: Math.round(parsed * 100) });
                          }
                        }}
                        className="col-span-3 bg-transparent border border-[#272730] px-2 py-1.5 text-xs text-[#F4F3EF] font-mono text-right"
                        title="Precio unitario (€)"
                      />
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="col-span-1 flex justify-center text-[#9A98A3] hover:text-[#F09A9A] cursor-pointer"
                        title="Quitar"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Quick Extra Chips */}
                <div className="pt-1">
                  <div className="text-[11px] text-[#7D7B88] mb-1.5">Añadir extra rápido:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_EXTRAS.map((extra) => (
                      <button
                        key={extra.label}
                        type="button"
                        onClick={() => addItem(extra.label, extra.unitPriceCents)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] border border-[#2F2F3A] bg-[#0E0E10] text-[#D7D5DF] hover:border-[#C8A97E] hover:text-[#C8A97E] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>
                          {extra.label} ({formatCurrency(extra.unitPriceCents, studio.currencySymbol)})
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Extra Input */}
                <div className="grid grid-cols-12 gap-2 pt-1">
                  <input
                    type="text"
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.target.value)}
                    placeholder="Otro extra o producto…"
                    className="col-span-6 bg-[#0E0E10] border border-[#2F2F3A] px-2.5 py-1.5 text-xs text-[#F4F3EF]"
                  />
                  <input
                    type="text"
                    value={customPrice}
                    onChange={(e) => setCustomPrice(e.target.value)}
                    placeholder="Precio (€)"
                    className="col-span-3 bg-[#0E0E10] border border-[#2F2F3A] px-2.5 py-1.5 text-xs text-[#F4F3EF] font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustom}
                    className="col-span-3 inline-flex items-center justify-center gap-1 border border-[#C8A97E]/60 text-[#C8A97E] hover:bg-[#C8A97E]/15 text-xs font-medium cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Añadir</span>
                  </button>
                </div>
              </div>

              {/* Optional note */}
              <div>
                <label className="block text-xs text-[#9A98A3] mb-1">Nota en el tiquet (opcional)</label>
                <input
                  type="text"
                  maxLength={300}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ej.: Próxima cita recomendada en 3 semanas"
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-xs text-[#F4F3EF]"
                />
              </div>

              <div className="pt-3 border-t border-[#272730] flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs text-[#A9A7B2] hover:text-[#F4F3EF] cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveAndPrint(false)}
                  className="px-4 py-2 text-xs font-medium border border-[#2F2F3A] text-[#F4F3EF] hover:border-[#C8A97E] disabled:opacity-50 cursor-pointer"
                >
                  {isRectifyMode ? 'Guardar rectificación' : 'Solo guardar'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveAndPrint(true)}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#3B82F6] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Printer className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isRectifyMode ? 'Rectificar e imprimir' : 'Emitir e imprimir tiquet'}
                  </span>
                </button>
              </div>
            </div>

            {/* Live Thermal Preview Column */}
            <div className="lg:col-span-5 flex flex-col items-center">
              <div className="text-[11px] uppercase tracking-wider text-[#9A98A3] mb-2">
                Vista previa ({previewIssuer?.paperWidth || '80mm'})
              </div>
              <div
                className={`bg-white text-black font-mono text-[11px] leading-snug p-4 shadow-xl border border-[#2F2F3A] ${
                  previewIssuer?.paperWidth === '58mm' ? 'w-[215px]' : 'w-[280px]'
                }`}
              >
                <div className="text-center space-y-0.5">
                  {previewIssuer?.showLogo !== false && (
                    <ThermalReceiptLogo
                      logoUrl={studio.logoUrl}
                      compact={previewIssuer?.paperWidth === '58mm'}
                    />
                  )}
                  <div className="text-sm font-bold uppercase tracking-wide">
                    {previewIssuer?.legalName || studio.name}
                  </div>
                  {previewIssuer?.cif && (
                    <div className="text-[10px]">CIF/NIF: {previewIssuer.cif}</div>
                  )}
                  {previewIssuer?.address && (
                    <div className="text-[10px]">{previewIssuer.address}</div>
                  )}
                  {previewIssuer?.city && <div className="text-[10px]">{previewIssuer.city}</div>}
                  {previewIssuer?.phone && (
                    <div className="text-[10px]">Tel: {previewIssuer.phone}</div>
                  )}
                </div>

                <div className="border-t border-dashed border-black my-2.5" />

                <div className="space-y-0.5 text-[10px]">
                  <div className="flex justify-between font-bold">
                    <span>FACTURA SIMPLIFICADA</span>
                    <span>{issuedReceipt?.ticketNumber || `${previewIssuer?.ticketPrefix || 'T'}-NUEVO`}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Fecha:</span>
                    <span>
                      {formatReceiptDateTime(issuedReceipt?.issuedAt || new Date().toISOString())}
                    </span>
                  </div>
                  {(existingReceipt?.barberName || appointment?.barberName) && (
                    <div className="flex justify-between">
                      <span>Barbero:</span>
                      <span>{existingReceipt?.barberName || appointment?.barberName}</span>
                    </div>
                  )}
                  {(existingReceipt?.clientName || appointment) && (
                    <div className="flex justify-between">
                      <span>Cliente:</span>
                      <span className="truncate max-w-[140px]">
                        {existingReceipt?.clientName ||
                          `${appointment?.clientFirstName} ${appointment?.clientLastName}`.trim()}
                      </span>
                    </div>
                  )}
                </div>

                <div className="border-t border-dashed border-black my-2.5" />

                <div className="space-y-1 text-[10px]">
                  <div className="flex justify-between font-bold">
                    <span>CONCEPTO</span>
                    <span>IMPORTE</span>
                  </div>
                  {items.map((item) => (
                    <div key={item.id} className="flex justify-between gap-2">
                      <span className="break-words">
                        {item.quantity > 1 ? `${item.quantity}x ` : ''}
                        {item.label || '—'}
                      </span>
                      <span className="whitespace-nowrap font-semibold">
                        {formatCurrency(item.quantity * item.unitPriceCents, studio.currencySymbol)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="border-t border-dashed border-black my-2.5" />

                <div className="space-y-0.5 text-[10px]">
                  <div className="flex justify-between">
                    <span>Base imponible:</span>
                    <span>{formatCurrency(totals.subtotalCents, studio.currencySymbol)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>IVA ({previewIssuer?.vatRate ?? 21}%):</span>
                    <span>{formatCurrency(totals.vatCents, studio.currencySymbol)}</span>
                  </div>
                  <div className="flex justify-between text-xs font-bold pt-1">
                    <span>TOTAL:</span>
                    <span>{formatCurrency(totals.totalCents, studio.currencySymbol)}</span>
                  </div>
                </div>

                <div className="border-t border-black my-2.5" />

                <div className="flex justify-between text-[10px] font-bold">
                  <span>Método de pago:</span>
                  <span>{PAYMENT_METHOD_LABELS[paymentMethod]}</span>
                </div>

                {notes.trim() && (
                  <>
                    <div className="border-t border-dashed border-black my-2.5" />
                    <div className="text-[10px]">{notes}</div>
                  </>
                )}

                {previewIssuer?.footerMessage && (
                  <>
                    <div className="border-t border-dashed border-black my-2.5" />
                    <div className="text-center text-[10px] whitespace-pre-line">
                      {previewIssuer.footerMessage}
                    </div>
                  </>
                )}
                {previewIssuer?.website && (
                  <div className="text-center text-[10px] mt-1">{previewIssuer.website}</div>
                )}
                {previewIssuer?.showReviewQr !== false && (
                  <ThermalReviewQr
                    url={previewIssuer?.reviewQrUrl}
                    fallbackUrl={studio.mapsUrl}
                    label={previewIssuer?.reviewQrLabel}
                    compact={previewIssuer?.paperWidth === '58mm'}
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
