import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type {
  Appointment,
  AvailableSlot,
  PublicCatalogResponse,
  Service,
} from '../../types.ts';
import { apiFetch } from '../../lib/api.ts';
import { formatCurrency, formatTodayISO, getPrimaryServiceImage } from '../../lib/format.ts';
import {
  formatDateLongLocalized,
  formatDurationLocalized,
  getLocaleMeta,
  getLocalizedBarberSpecialty,
  getLocalizedServiceDescription,
  getLocalizedServiceName,
  TRANSLATIONS,
  type SupportedLocale,
} from '../../lib/i18n.ts';
import { ImageWithFallback } from '../ui/ImageWithFallback.tsx';

interface BookingModalProps {
  catalog: PublicCatalogResponse;
  locale: SupportedLocale;
  initialService: Service | null;
  initialBarberId?: string | null;
  onClose: () => void;
  onOpenPrivacy: () => void;
  onOpenTerms?: () => void;
  onBooked?: (appointment: Appointment) => void;
}

type Step = 'service' | 'barber' | 'datetime' | 'details' | 'confirmed';

export function BookingModal({
  catalog,
  locale,
  initialService,
  initialBarberId = null,
  onClose,
  onOpenPrivacy,
  onOpenTerms,
  onBooked,
}: BookingModalProps) {
  const { studio, services, barbers, legalInfo } = catalog;
  const t = TRANSLATIONS[locale].booking;
  const isRtl = getLocaleMeta(locale).dir === 'rtl';

  const [step, setStep] = useState<Step>(
    initialService ? (initialBarberId ? 'datetime' : 'barber') : 'service',
  );
  const [selectedService, setSelectedService] = useState<Service | null>(initialService);
  const [selectedBarberId, setSelectedBarberId] = useState<string>(initialBarberId || 'auto');
  const [date, setDate] = useState<string>(formatTodayISO());
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState('');
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [gdprAccepted, setGdprAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmedAppointment, setConfirmedAppointment] = useState<Appointment | null>(null);
  const [emailStatus, setEmailStatus] = useState('');

  const eligibleBarbers = useMemo(() => {
    if (!selectedService) return barbers;
    if (selectedService.barberIds.length === 0) return barbers;
    return barbers.filter((b) => selectedService.barberIds.includes(b.id));
  }, [barbers, selectedService]);

  useEffect(() => {
    if (step !== 'datetime' || !selectedService || !date) return;
    let cancelled = false;
    setLoadingSlots(true);
    setSlotsError('');
    setSelectedSlot(null);

    apiFetch<{ slots: AvailableSlot[] }>(
      `/api/public/availability?serviceId=${encodeURIComponent(selectedService.id)}&barberId=${encodeURIComponent(selectedBarberId)}&date=${encodeURIComponent(date)}`,
    )
      .then((res) => {
        if (!cancelled) setSlots(res.slots);
      })
      .catch((err) => {
        if (!cancelled) {
          setSlots([]);
          setSlotsError(err instanceof Error ? err.message : t.slotsErrorFallback);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });

    return () => {
      cancelled = true;
    };
  }, [step, selectedService, selectedBarberId, date, t.slotsErrorFallback]);

  async function handleConfirmBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedService || !selectedSlot) return;
    if (!gdprAccepted) {
      setSubmitError(t.gdprRequiredError);
      return;
    }
    setSubmitting(true);
    setSubmitError('');

    try {
      const res = await apiFetch<{ appointment: Appointment; emailStatus: string }>(
        '/api/public/bookings',
        {
          method: 'POST',
          body: JSON.stringify({
            serviceId: selectedService.id,
            barberId: selectedBarberId,
            date,
            time: selectedSlot.time,
            firstName,
            lastName,
            phone,
            email,
            notes,
            gdprAccepted: true,
            gdprVersion: '2.0',
            locale,
          }),
        },
      );
      setConfirmedAppointment(res.appointment);
      setEmailStatus(res.emailStatus || '');
      setStep('confirmed');
      onBooked?.(res.appointment);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : t.confirmErrorFallback);
    } finally {
      setSubmitting(false);
    }
  }

  const stepsMeta: Array<{ id: Step; label: string }> = [
    { id: 'service', label: t.stepService },
    { id: 'barber', label: t.stepBarber },
    { id: 'datetime', label: t.stepDatetime },
    { id: 'details', label: t.stepDetails },
  ];

  const currentIdx = stepsMeta.findIndex((s) => s.id === step);
  const selectedServiceLabel = selectedService
    ? getLocalizedServiceName(selectedService, locale)
    : '';

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t.dialogLabel}
    >
      <div className="relative w-full max-w-3xl bg-[#151519] border border-[#2F2F3A] max-h-[92vh] flex flex-col overflow-hidden my-auto">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#272730] flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#F4F3EF]">
              {step === 'confirmed' ? t.confirmedTitle : t.title}
            </h2>
            {step !== 'confirmed' && (
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9A98A3]">
                {stepsMeta.map((s, idx) => (
                  <span
                    key={s.id}
                    className={
                      idx === currentIdx
                        ? 'text-[#C8A97E] font-medium'
                        : idx < currentIdx
                          ? 'text-[#F4F3EF]'
                          : 'text-[#6D6B77]'
                    }
                  >
                    {s.label}
                  </span>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeAria}
            className="p-2 text-[#9A98A3] hover:text-[#F4F3EF] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {step === 'service' && (
            <div className="space-y-4">
              <p className="text-sm text-[#A9A7B2]">
                {t.selectServiceIntro} {studio.name}.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(initialBarberId
                  ? services.filter(
                      (s) => s.barberIds.length === 0 || s.barberIds.includes(initialBarberId),
                    )
                  : services
                ).map((srv) => {
                  const selected = selectedService?.id === srv.id;
                  const localizedName = getLocalizedServiceName(srv, locale);
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => {
                        setSelectedService(srv);
                        if (
                          initialBarberId &&
                          (srv.barberIds.length === 0 || srv.barberIds.includes(initialBarberId))
                        ) {
                          setSelectedBarberId(initialBarberId);
                          setStep('datetime');
                        } else {
                          setSelectedBarberId('auto');
                          setStep('barber');
                        }
                      }}
                      className={`text-start border p-4 transition-colors flex gap-4 items-center cursor-pointer ${
                        selected
                          ? 'border-[#C8A97E] bg-[#C8A97E]/10'
                          : 'border-[#272730] bg-[#1A1A20] hover:border-[#3F3F4D]'
                      }`}
                    >
                      <div className="w-16 h-16 shrink-0 overflow-hidden bg-[#0E0E10] border border-[#272730]">
                        <ImageWithFallback
                          src={getPrimaryServiceImage(srv)}
                          alt={localizedName}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-sm text-[#F4F3EF] truncate">
                          {localizedName}
                        </div>
                        <div className="mt-1 text-xs text-[#9A98A3] font-mono tabular-nums">
                          {formatCurrency(srv.priceCents, studio.currencySymbol)} ·{' '}
                          {formatDurationLocalized(srv.durationMinutes, locale)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 'barber' && selectedService && (
            <div className="space-y-6">
              {/* Selected Service Summary */}
              <div className="flex flex-col sm:flex-row gap-4 p-4 bg-[#0E0E10] border border-[#272730]">
                <div className="w-full sm:w-28 h-24 shrink-0 overflow-hidden bg-[#151519]">
                  <ImageWithFallback
                    src={getPrimaryServiceImage(selectedService)}
                    alt={selectedServiceLabel}
                    className="w-full h-full object-cover"
                    fallbackTitle={selectedServiceLabel}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-xl font-semibold text-[#F4F3EF]">
                      {selectedServiceLabel}
                    </h3>
                    <span className="font-mono text-sm font-medium text-[#C8A97E] tabular-nums shrink-0">
                      {formatCurrency(selectedService.priceCents, studio.currencySymbol)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#A9A7B2] leading-relaxed">
                    {getLocalizedServiceDescription(selectedService, locale)}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-xs text-[#9A98A3]">
                    <span className="font-mono tabular-nums">
                      {t.estimatedDuration}{' '}
                      {formatDurationLocalized(selectedService.durationMinutes, locale)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setStep('service')}
                      className="text-[#C8A97E] hover:underline cursor-pointer"
                    >
                      {t.changeService}
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <p className="text-sm font-medium text-[#F4F3EF] mb-3">{t.chooseBarberTitle}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBarberId('auto');
                      setStep('datetime');
                    }}
                    className={`text-start border p-4 transition-colors cursor-pointer ${
                      selectedBarberId === 'auto'
                        ? 'border-[#C8A97E] bg-[#C8A97E]/10'
                        : 'border-[#272730] bg-[#1A1A20] hover:border-[#3F3F4D]'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F3EF]">
                      <Sparkles className="w-4 h-4 text-[#C8A97E]" />
                      <span>{t.autoAssignTitle}</span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#9A98A3]">{t.autoAssignDesc}</p>
                  </button>

                  {eligibleBarbers.map((barber) => (
                    <button
                      key={barber.id}
                      type="button"
                      onClick={() => {
                        setSelectedBarberId(barber.id);
                        setStep('datetime');
                      }}
                      className={`text-start border p-4 transition-colors cursor-pointer ${
                        selectedBarberId === barber.id
                          ? 'border-[#C8A97E] bg-[#C8A97E]/10'
                          : 'border-[#272730] bg-[#1A1A20] hover:border-[#3F3F4D]'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F3EF]">
                        <User className="w-4 h-4 text-[#C8A97E]" />
                        <span>{barber.name}</span>
                      </div>
                      <p className="mt-1.5 text-xs text-[#9A98A3]">
                        {getLocalizedBarberSpecialty(barber, locale)}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 'datetime' && selectedService && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end gap-4">
                <div className="flex-1">
                  <label className="block text-xs text-[#9A98A3] mb-1.5" htmlFor="booking-date">
                    {t.selectDate}
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-[#C8A97E] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="booking-date"
                      type="date"
                      min={formatTodayISO()}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full bg-[#0E0E10] border border-[#2F2F3A] ps-10 pe-3 py-2.5 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#C8A97E] [color-scheme:dark]"
                    />
                  </div>
                </div>
                <div className="text-xs text-[#9A98A3] sm:text-end">
                  <div>
                    {selectedServiceLabel} ·{' '}
                    {formatDurationLocalized(selectedService.durationMinutes, locale)}
                  </div>
                  <div className="text-[#C8A97E] mt-0.5">
                    {selectedBarberId === 'auto'
                      ? t.autoAssignTitle
                      : barbers.find((b) => b.id === selectedBarberId)?.name}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs text-[#9A98A3] mb-3 capitalize">
                  {t.availableTimesFor} {formatDateLongLocalized(date, locale)}
                </div>

                {loadingSlots ? (
                  <div className="py-12 flex items-center justify-center gap-2 text-sm text-[#A9A7B2]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#C8A97E]" />
                    <span>{t.checkingSlots}</span>
                  </div>
                ) : slotsError ? (
                  <div className="p-4 border border-[#DC2626]/40 bg-[#DC2626]/10 text-sm text-[#F09A9A]">
                    {slotsError}
                  </div>
                ) : slots.length === 0 ? (
                  <div className="p-8 border border-[#272730] bg-[#0E0E10] text-center text-sm text-[#9A98A3]">
                    {t.noSlots}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                    {slots.map((slot) => {
                      const active = selectedSlot?.time === slot.time;
                      return (
                        <button
                          key={slot.time}
                          type="button"
                          onClick={() => setSelectedSlot(slot)}
                          className={`py-2.5 px-2 border text-center transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#2563EB] text-white border-[#3B82F6] font-semibold'
                              : 'bg-[#0E0E10] text-[#F4F3EF] border-[#272730] hover:border-[#C8A97E]/70'
                          }`}
                        >
                          <div className="font-mono text-sm tabular-nums">{slot.time}</div>
                          {selectedBarberId === 'auto' && (
                            <div
                              className={`text-[10px] truncate mt-0.5 ${
                                active ? 'text-[#0E0E10]/80' : 'text-[#9A98A3]'
                              }`}
                            >
                              {slot.barberName.split(' ')[0]}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 'details' && selectedService && selectedSlot && (
            <form id="booking-details-form" onSubmit={handleConfirmBooking} className="space-y-5">
              <div className="p-4 bg-[#0E0E10] border border-[#272730] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-[#9A98A3]">{t.summaryService}</span>
                  <div className="text-[#F4F3EF] font-medium mt-0.5">{selectedServiceLabel}</div>
                </div>
                <div>
                  <span className="text-[#9A98A3]">{t.summaryDatetime}</span>
                  <div className="text-[#F4F3EF] font-mono tabular-nums mt-0.5">
                    {date} · {selectedSlot.time}
                  </div>
                </div>
                <div>
                  <span className="text-[#9A98A3]">{t.summaryBarber}</span>
                  <div className="text-[#F4F3EF] font-medium mt-0.5">{selectedSlot.barberName}</div>
                </div>
                <div>
                  <span className="text-[#9A98A3]">{t.summaryPrice}</span>
                  <div className="text-[#C8A97E] font-mono tabular-nums font-medium mt-0.5">
                    {formatCurrency(selectedService.priceCents, studio.currencySymbol)}
                  </div>
                </div>
              </div>

              {submitError && (
                <div className="p-3.5 border border-[#DC2626]/45 bg-[#DC2626]/10 text-sm text-[#F09A9A]">
                  {submitError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#9A98A3] mb-1.5" htmlFor="bk-first">
                    {t.firstName}
                  </label>
                  <input
                    id="bk-first"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Carlos"
                    className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3.5 py-2.5 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#C8A97E]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9A98A3] mb-1.5" htmlFor="bk-last">
                    {t.lastName}
                  </label>
                  <input
                    id="bk-last"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Méndez García"
                    className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3.5 py-2.5 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#C8A97E]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9A98A3] mb-1.5" htmlFor="bk-phone">
                    {t.phone}
                  </label>
                  <input
                    id="bk-phone"
                    required
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+34 600 000 000"
                    className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3.5 py-2.5 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#C8A97E]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9A98A3] mb-1.5" htmlFor="bk-email">
                    {t.email}
                  </label>
                  <input
                    id="bk-email"
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="carlos@correo.es"
                    className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3.5 py-2.5 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#C8A97E]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#9A98A3] mb-1.5" htmlFor="bk-notes">
                  {t.notes}
                </label>
                <textarea
                  id="bk-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t.notesPlaceholder}
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3.5 py-2.5 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#C8A97E]"
                />
              </div>

              {/* Mandatory GDPR / RGPD Explicit Opt-in */}
              <div className="p-4 bg-[#0E0E10] border border-[#272730] space-y-2.5">
                <label className="flex items-start gap-3 cursor-pointer text-xs text-[#D0CED7]">
                  <input
                    type="checkbox"
                    checked={gdprAccepted}
                    onChange={(e) => {
                      setGdprAccepted(e.target.checked);
                      if (e.target.checked) setSubmitError('');
                    }}
                    className="mt-0.5 w-4 h-4 accent-[#C8A97E] shrink-0 cursor-pointer"
                  />
                  <span className="leading-relaxed">
                    {t.gdprLabelBefore}{' '}
                    <button
                      type="button"
                      onClick={onOpenPrivacy}
                      className="text-[#C8A97E] hover:underline font-medium cursor-pointer"
                    >
                      {t.gdprLinkText}
                    </button>
                    {onOpenTerms && (
                      <>
                        {' '}
                        {t.gdprAndTermsConnector}{' '}
                        <button
                          type="button"
                          onClick={onOpenTerms}
                          className="text-[#C8A97E] hover:underline font-medium cursor-pointer"
                        >
                          {t.termsLinkText}
                        </button>
                      </>
                    )}{' '}
                    {t.gdprLabelAfter} *
                  </span>
                </label>
                <p className="text-[11px] leading-relaxed text-[#7F7D8A] flex items-start gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C8A97E]/80 shrink-0 mt-0.5" />
                  <span>
                    {legalInfo?.legalName
                      ? `${legalInfo.legalName}${legalInfo.cif ? ` (NIF/CIF: ${legalInfo.cif})` : ''} · `
                      : ''}
                    {t.gdprInfoNote}
                  </span>
                </p>
              </div>
            </form>
          )}

          {step === 'confirmed' && confirmedAppointment && (
            <div className="py-4 space-y-6">
              <div className="text-center">
                <CheckCircle2 className="w-11 h-11 text-[#7DD3A2] mx-auto" strokeWidth={1.6} />
                <h3 className="mt-3 font-display text-3xl font-semibold text-[#F4F3EF]">
                  {t.thanksPrefix} {confirmedAppointment.clientFirstName}!
                </h3>
                <p className="mt-2 text-sm text-[#A9A7B2]">{t.confirmedSubtitle}</p>
                <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-[#0E0E10] border border-[#C8A97E]/45 font-mono text-sm text-[#C8A97E] tabular-nums">
                  <span>{t.bookingCode}</span>
                  <strong>{confirmedAppointment.code}</strong>
                </div>
              </div>

              <div className="border-t border-b border-[#272730] divide-y divide-[#272730] text-sm">
                <div className="py-3 flex justify-between gap-4">
                  <span className="text-[#9A98A3]">{t.summaryService}</span>
                  <span className="text-[#F4F3EF] font-medium">
                    {confirmedAppointment.serviceSnapshot.name}
                  </span>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <span className="text-[#9A98A3]">{t.summaryBarber}</span>
                  <span className="text-[#F4F3EF]">{confirmedAppointment.barberName}</span>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <span className="text-[#9A98A3]">{t.assignedChair}</span>
                  <span className="text-[#F4F3EF]">{confirmedAppointment.chairName}</span>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <span className="text-[#9A98A3]">{t.summaryDatetime}</span>
                  <span className="text-[#F4F3EF] font-mono tabular-nums" dir="ltr">
                    {confirmedAppointment.date} · {confirmedAppointment.startTime}–
                    {confirmedAppointment.endTime}
                  </span>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <span className="text-[#9A98A3]">{t.durationLabel}</span>
                  <span className="text-[#F4F3EF] font-mono tabular-nums">
                    {formatDurationLocalized(
                      confirmedAppointment.serviceSnapshot.durationMinutes,
                      locale,
                    )}
                  </span>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <span className="text-[#9A98A3]">{t.priceLabel}</span>
                  <span className="text-[#C8A97E] font-mono font-semibold tabular-nums">
                    {formatCurrency(
                      confirmedAppointment.serviceSnapshot.priceCents,
                      studio.currencySymbol,
                    )}
                  </span>
                </div>
              </div>

              <div className="text-xs text-[#9A98A3] text-center">
                {emailStatus
                  ? `${t.emailStatusPrefix} ${emailStatus}.`
                  : `${t.emailSentFallback} ${confirmedAppointment.clientEmail}.`}
              </div>

              {confirmedAppointment.manageToken && (
                <div className="p-4 bg-[#0E0E10] border border-[#272730] text-center space-y-2">
                  <p className="text-xs text-[#A9A7B2]">
                    También puedes gestionar, modificar o cancelar tu reserva desde este enlace:
                  </p>
                  <a
                    href={`#cita/${confirmedAppointment.manageToken}`}
                    onClick={onClose}
                    className="inline-block px-4 py-2 text-xs font-medium text-[#C8A97E] border border-[#C8A97E]/45 hover:bg-[#C8A97E]/10"
                  >
                    Gestionar o cancelar mi cita
                  </a>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="px-6 py-4 border-t border-[#272730] bg-[#111115] flex items-center justify-between gap-4 shrink-0">
          {step === 'confirmed' ? (
            <button
              type="button"
              onClick={onClose}
              className="ms-auto px-6 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#3B82F6] transition-colors cursor-pointer"
            >
              {t.backToStudio} {studio.name}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  if (step === 'service') onClose();
                  else if (step === 'barber') setStep('service');
                  else if (step === 'datetime') setStep('barber');
                  else if (step === 'details') setStep('datetime');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm text-[#A9A7B2] hover:text-[#F4F3EF] transition-colors cursor-pointer"
              >
                <ArrowLeft className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
                <span>{step === 'service' ? t.cancel : t.previous}</span>
              </button>

              {step === 'datetime' && (
                <button
                  type="button"
                  disabled={!selectedSlot}
                  onClick={() => setStep('details')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#3B82F6] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <Clock className="w-4 h-4" />
                  <span>
                    {t.continueWith} {selectedSlot?.time || t.hourPlaceholder}
                  </span>
                  <ArrowRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
                </button>
              )}

              {step === 'details' && (
                <button
                  type="submit"
                  form="booking-details-form"
                  disabled={submitting || !gdprAccepted}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#3B82F6] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{t.confirmBtn}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
