import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  Phone,
  Sparkles,
  User,
  XCircle,
} from 'lucide-react';
import type { AvailableSlot, AppointmentStatus } from '../../types.ts';
import { apiFetch } from '../../lib/api.ts';
import {
  formatCurrency,
  formatDateLongES,
  formatDuration,
  formatTodayISO,
  STATUS_META,
} from '../../lib/format.ts';
import { BrandLogo } from '../ui/BrandLogo.tsx';

interface ManagedAppointment {
  id: string;
  code: string;
  clientFirstName: string;
  clientLastName: string;
  clientPhone: string;
  clientEmail: string;
  serviceId: string;
  serviceSnapshot: {
    name: string;
    description: string;
    priceCents: number;
    durationMinutes: number;
    imageUrl: string;
    categoryName: string;
  };
  barberId: string;
  barberName: string;
  chairName: string;
  date: string;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  notes: string;
}

interface ManagePayload {
  appointment: ManagedAppointment;
  studio: {
    name: string;
    address: string;
    city: string;
    phone: string;
    email: string;
    currencySymbol: string;
    cancellationPolicy: string;
    mapsUrl: string;
    logoUrl: string;
  };
  barbers: Array<{ id: string; name: string; specialty: string; avatarUrl: string }>;
}

export function ManageBookingView({
  token,
  onBackToSite,
}: {
  token: string;
  onBackToSite: () => void;
}) {
  const [data, setData] = useState<ManagePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [mode, setMode] = useState<'view' | 'edit' | 'confirm_cancel'>('view');
  const [editDate, setEditDate] = useState('');
  const [editBarberId, setEditBarberId] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    apiFetch<ManagePayload>(`/api/public/manage/${encodeURIComponent(token)}`)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setEditDate(res.appointment.date);
        setEditBarberId(res.appointment.barberId);
        setEditNotes(res.appointment.notes || '');
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'No se pudo cargar la información de tu reserva.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (mode !== 'edit' || !data || !editDate) return;
    let cancelled = false;
    setLoadingSlots(true);
    setSelectedSlot(null);
    const params = new URLSearchParams({
      serviceId: data.appointment.serviceId,
      barberId: editBarberId || 'auto',
      date: editDate,
      excludeAppointmentId: data.appointment.id,
    });
    apiFetch<{ slots: AvailableSlot[] }>(`/api/public/availability?${params.toString()}`)
      .then((res) => {
        if (!cancelled) {
          setSlots(res.slots);
          const matching = res.slots.find(
            (s) => s.time === data.appointment.startTime && editDate === data.appointment.date,
          );
          if (matching) setSelectedSlot(matching);
        }
      })
      .catch(() => {
        if (!cancelled) setSlots([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, data, editDate, editBarberId]);

  async function handleSaveChanges(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSlot) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ appointment: ManagedAppointment; emailStatus: string }>(
        `/api/public/manage/${encodeURIComponent(token)}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            date: editDate,
            time: selectedSlot.time,
            barberId: editBarberId || 'auto',
            notes: editNotes,
          }),
        },
      );
      setData((prev) => (prev ? { ...prev, appointment: res.appointment } : prev));
      setMode('view');
      setFeedback({
        type: 'ok',
        text: `Tu cita ha sido actualizada para el ${res.appointment.date} a las ${res.appointment.startTime} con ${res.appointment.barberName}. Te hemos enviado la confirmación por correo.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo actualizar la cita.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelBooking() {
    setBusy(true);
    setFeedback(null);
    try {
      await apiFetch(`/api/public/manage/${encodeURIComponent(token)}/cancel`, {
        method: 'POST',
      });
      setData((prev) =>
        prev ? { ...prev, appointment: { ...prev.appointment, status: 'cancelled' } } : prev,
      );
      setMode('view');
      setFeedback({
        type: 'ok',
        text: 'Tu cita ha sido cancelada y el horario ha quedado liberado. Te hemos enviado un correo de confirmación.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo cancelar la cita.',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0E0E10] text-[#F4F3EF] flex flex-col">
      <header className="border-b border-[#272730] bg-[#111115]">
        <div className="max-w-3xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToSite}
            className="flex items-center cursor-pointer"
          >
            <BrandLogo
              name={data?.studio.name || 'BlackBox Studio'}
              logoUrl={data?.studio.logoUrl}
              size="sm"
            />
          </button>
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-1.5 text-xs text-[#A9A7B2] hover:text-[#F4F3EF] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver a la web</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-5 py-10">
        {loading ? (
          <div className="py-20 flex items-center justify-center gap-2 text-sm text-[#9A98A3]">
            <Loader2 className="w-4 h-4 animate-spin text-[#C8A97E]" />
            <span>Cargando tu reserva…</span>
          </div>
        ) : error || !data ? (
          <div className="bg-[#151519] border border-[#272730] p-8 text-center space-y-4">
            <XCircle className="w-10 h-10 text-[#F09A9A] mx-auto" />
            <h1 className="font-display text-2xl font-semibold text-[#F4F3EF]">
              Enlace no disponible
            </h1>
            <p className="text-sm text-[#A9A7B2] max-w-md mx-auto">
              {error || 'No se encontró ninguna cita asociada a este enlace.'}
            </p>
            <button
              type="button"
              onClick={onBackToSite}
              className="px-5 py-2.5 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer"
            >
              Ir a blackboxstudio.es
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-[#C8A97E]">
                Gestión de reserva
              </p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#F4F3EF]">
                  Hola, {data.appointment.clientFirstName}
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs border ${STATUS_META[data.appointment.status].surface} ${STATUS_META[data.appointment.status].border} ${STATUS_META[data.appointment.status].text}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${STATUS_META[data.appointment.status].dot}`} />
                  {STATUS_META[data.appointment.status].label}
                </span>
              </div>
              <p className="mt-1 text-xs font-mono text-[#9A98A3] tabular-nums">
                Referencia: <strong className="text-[#C8A97E]">{data.appointment.code}</strong>
              </p>
            </div>

            {feedback && (
              <div
                className={`p-4 border text-sm flex items-start gap-2.5 ${
                  feedback.type === 'ok'
                    ? 'border-[#16A34A]/45 bg-[#16A34A]/10 text-[#7DD3A2]'
                    : 'border-[#DC2626]/45 bg-[#DC2626]/10 text-[#F09A9A]'
                }`}
              >
                {feedback.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            {/* Appointment Summary Card */}
            <div className="bg-[#151519] border border-[#272730] divide-y divide-[#272730] text-sm">
              <div className="p-5 flex justify-between gap-4">
                <span className="text-[#9A98A3]">Servicio</span>
                <span className="font-medium text-[#F4F3EF] text-right">
                  {data.appointment.serviceSnapshot.name}
                </span>
              </div>
              <div className="p-5 flex justify-between gap-4">
                <span className="text-[#9A98A3]">Fecha</span>
                <span className="text-[#F4F3EF] capitalize text-right">
                  {formatDateLongES(data.appointment.date)}
                </span>
              </div>
              <div className="p-5 flex justify-between gap-4">
                <span className="text-[#9A98A3]">Hora</span>
                <span className="font-mono text-[#C8A97E] font-semibold tabular-nums">
                  {data.appointment.startTime} – {data.appointment.endTime} (
                  {formatDuration(data.appointment.serviceSnapshot.durationMinutes)})
                </span>
              </div>
              <div className="p-5 flex justify-between gap-4">
                <span className="text-[#9A98A3]">Peluquero y estación</span>
                <span className="text-[#F4F3EF] text-right">
                  {data.appointment.barberName} · {data.appointment.chairName}
                </span>
              </div>
              <div className="p-5 flex justify-between gap-4">
                <span className="text-[#9A98A3]">Precio</span>
                <span className="font-mono font-semibold text-[#F4F3EF] tabular-nums">
                  {formatCurrency(
                    data.appointment.serviceSnapshot.priceCents,
                    data.studio.currencySymbol,
                  )}
                </span>
              </div>
              {data.appointment.notes && (
                <div className="p-5 flex justify-between gap-4">
                  <span className="text-[#9A98A3]">Notas</span>
                  <span className="text-[#D0CED7] text-right max-w-md">
                    {data.appointment.notes}
                  </span>
                </div>
              )}
            </div>

            {/* Action buttons */}
            {data.appointment.status !== 'cancelled' &&
              data.appointment.status !== 'completed' &&
              data.appointment.status !== 'no_show' &&
              mode === 'view' && (
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setFeedback(null);
                      setEditDate(data.appointment.date);
                      setEditBarberId(data.appointment.barberId);
                      setEditNotes(data.appointment.notes || '');
                      setMode('edit');
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer"
                  >
                    <Calendar className="w-4 h-4" />
                    <span>Modificar fecha, hora o peluquero</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFeedback(null);
                      setMode('confirm_cancel');
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-[#F09A9A] border border-[#DC2626]/45 hover:bg-[#DC2626]/10 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Cancelar cita</span>
                  </button>
                </div>
              )}

            {/* Edit Form */}
            {mode === 'edit' && (
              <form
                onSubmit={handleSaveChanges}
                className="bg-[#151519] border border-[#2F2F3A] p-6 space-y-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-2xl font-semibold text-[#F4F3EF]">
                    Cambiar cita
                  </h2>
                  <button
                    type="button"
                    onClick={() => setMode('view')}
                    className="text-xs text-[#9A98A3] hover:text-[#F4F3EF] cursor-pointer"
                  >
                    Cerrar
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-[#9A98A3] mb-1.5">Nueva fecha</label>
                    <input
                      type="date"
                      required
                      min={formatTodayISO()}
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] [color-scheme:dark]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9A98A3] mb-1.5">Peluquero</label>
                    <select
                      value={editBarberId}
                      onChange={(e) => setEditBarberId(e.target.value)}
                      className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
                    >
                      <option value="auto">Cualquier peluquero disponible</option>
                      {data.barbers.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <div className="text-xs text-[#9A98A3] mb-2 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#C8A97E]" />
                    <span>Elige una nueva hora disponible</span>
                  </div>
                  {loadingSlots ? (
                    <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#9A98A3]">
                      <Loader2 className="w-4 h-4 animate-spin text-[#C8A97E]" />
                      <span>Consultando disponibilidad…</span>
                    </div>
                  ) : slots.length === 0 ? (
                    <div className="p-5 bg-[#0E0E10] border border-[#272730] text-center text-xs text-[#9A98A3]">
                      No hay turnos disponibles para esa fecha y peluquero. Prueba otro día.
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                      {slots.map((slot) => {
                        const active = selectedSlot?.time === slot.time;
                        return (
                          <button
                            key={slot.time}
                            type="button"
                            onClick={() => setSelectedSlot(slot)}
                            className={`py-2 px-2 border text-center cursor-pointer ${
                              active
                                ? 'bg-[#C8A97E] text-[#0E0E10] border-[#C8A97E] font-semibold'
                                : 'bg-[#0E0E10] text-[#F4F3EF] border-[#272730] hover:border-[#C8A97E]/70'
                            }`}
                          >
                            <div className="font-mono text-xs tabular-nums">{slot.time}</div>
                            {editBarberId === 'auto' && (
                              <div
                                className={`text-[10px] truncate ${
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

                <div>
                  <label className="block text-xs text-[#9A98A3] mb-1.5">Notas (opcional)</label>
                  <textarea
                    rows={2}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
                  />
                </div>

                <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-[#272730]">
                  <button
                    type="button"
                    onClick={() => setMode('view')}
                    className="px-4 py-2 text-xs text-[#A9A7B2] hover:text-[#F4F3EF] cursor-pointer"
                  >
                    Cancelar cambios
                  </button>
                  <button
                    type="submit"
                    disabled={busy || !selectedSlot}
                    className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] disabled:opacity-45 cursor-pointer"
                  >
                    {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    <span>Confirmar nuevo horario</span>
                  </button>
                </div>
              </form>
            )}

            {/* Cancel confirmation */}
            {mode === 'confirm_cancel' && (
              <div className="bg-[#151519] border border-[#DC2626]/45 p-6 space-y-4">
                <h2 className="font-display text-2xl font-semibold text-[#F4F3EF]">
                  ¿Seguro que deseas cancelar esta cita?
                </h2>
                <p className="text-sm text-[#A9A7B2]">
                  El turno del <strong className="text-[#F4F3EF]">{data.appointment.date}</strong> a
                  las <strong className="text-[#F4F3EF]">{data.appointment.startTime}</strong> con{' '}
                  <strong className="text-[#F4F3EF]">{data.appointment.barberName}</strong> quedará
                  liberado inmediatamente.
                </p>
                <div className="flex flex-wrap justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setMode('view')}
                    className="px-4 py-2 text-xs text-[#A9A7B2] hover:text-[#F4F3EF] cursor-pointer"
                  >
                    Mantener mi cita
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleCancelBooking}
                    className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] cursor-pointer"
                  >
                    {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Sí, cancelar cita</span>
                  </button>
                </div>
              </div>
            )}

            {/* Studio contact info */}
            <div className="p-5 bg-[#111115] border border-[#272730] text-xs text-[#9A98A3] space-y-2">
              {data.studio.cancellationPolicy && (
                <p className="text-[#A9A7B2]">{data.studio.cancellationPolicy}</p>
              )}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#C8A97E]" />
                  {data.studio.address}, {data.studio.city}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono">
                  <Phone className="w-3.5 h-3.5 text-[#C8A97E]" />
                  {data.studio.phone}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#C8A97E]" />
                  {data.studio.email}
                </span>
                {data.studio.mapsUrl && (
                  <a
                    href={data.studio.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#C8A97E] hover:underline"
                  >
                    <span>Cómo llegar</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
