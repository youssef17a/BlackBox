import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Printer,
  X,
} from 'lucide-react';
import type {
  Appointment,
  AppointmentStatus,
  Barber,
  Chair,
  Client,
  Service,
  StudioSettings,
} from '../../types.ts';
import { apiFetch } from '../../lib/api.ts';
import {
  addDaysISO,
  DAY_NAMES_ES,
  formatCurrency,
  formatDateLongES,
  formatDateShortES,
  formatDuration,
  formatTodayISO,
  getMonthGridDates,
  getStartOfWeekISO,
  STATUS_META,
} from '../../lib/format.ts';
import { TicketPrintModal } from './TicketPrintModal.tsx';

type CalendarView = 'day' | 'week' | 'month' | 'barber' | 'chair';

interface AdminCalendarProps {
  studio: StudioSettings;
  services: Service[];
  barbers: Barber[];
  chairs: Chair[];
  clients: Client[];
  openCreateSignal?: number;
  onChanged: () => void;
}

export function AdminCalendar({
  studio,
  services,
  barbers,
  chairs,
  clients,
  openCreateSignal,
  onChanged,
}: AdminCalendarProps) {
  const [view, setView] = useState<CalendarView>('day');
  const [cursorDate, setCursorDate] = useState<string>(formatTodayISO());
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ appointments: Appointment[] }>('/api/admin/appointments');
      setAppointments(res.appointments);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando citas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  useEffect(() => {
    if (openCreateSignal && openCreateSignal > 0) {
      setCreateOpen(true);
    }
  }, [openCreateSignal]);

  const weekDates = useMemo(() => {
    const start = getStartOfWeekISO(cursorDate);
    return Array.from({ length: 7 }, (_, i) => addDaysISO(start, i));
  }, [cursorDate]);

  const monthInfo = useMemo(() => {
    const [y, m] = cursorDate.split('-').map(Number);
    return {
      year: y,
      month0: (m || 1) - 1,
      cells: getMonthGridDates(y, (m || 1) - 1),
      label: new Date(y, (m || 1) - 1, 1).toLocaleDateString('es-ES', {
        month: 'long',
        year: 'numeric',
      }),
    };
  }, [cursorDate]);

  const dayAppointments = useMemo(
    () => appointments.filter((a) => a.date === cursorDate),
    [appointments, cursorDate],
  );

  function shiftCursor(dir: -1 | 1) {
    if (view === 'week') {
      setCursorDate(addDaysISO(cursorDate, dir * 7));
    } else if (view === 'month') {
      const [y, m] = cursorDate.split('-').map(Number);
      const dt = new Date(Date.UTC(y, (m || 1) - 1 + dir, 1, 12, 0, 0));
      setCursorDate(
        `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-01`,
      );
    } else {
      setCursorDate(addDaysISO(cursorDate, dir));
    }
  }

  function AppointmentChip({ apt }: { apt: Appointment }) {
    const meta = STATUS_META[apt.status];
    return (
      <button
        type="button"
        onClick={() => setSelectedAppointment(apt)}
        className={`w-full text-left border px-2.5 py-2 transition-colors hover:brightness-110 cursor-pointer ${meta.surface} ${meta.border}`}
      >
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
          <span className="text-[#F4F3EF]">
            {apt.startTime}–{apt.endTime}
          </span>
          <span className={meta.text}>{meta.label}</span>
        </div>
        <div className="mt-1 text-xs font-semibold text-[#F4F3EF] truncate">
          {apt.clientFirstName} {apt.clientLastName}
        </div>
        <div className="text-[11px] text-[#A9A7B2] truncate">
          {apt.serviceSnapshot.name} · {apt.barberName}
        </div>
      </button>
    );
  }

  const views: Array<{ id: CalendarView; label: string }> = [
    { id: 'day', label: 'Día' },
    { id: 'week', label: 'Semana' },
    { id: 'month', label: 'Mes' },
    { id: 'barber', label: 'Por peluquero' },
    { id: 'chair', label: 'Por silla' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F3EF]">
            Calendario y citas
          </h1>
          <p className="mt-1 text-sm text-[#9A98A3]">
            Comprobación automática de disponibilidad por peluquero y silla en cada cambio.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Crear cita manual</span>
        </button>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#272730]">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#151519] border border-[#272730]">
          {views.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setView(v.id)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === v.id
                  ? 'bg-[#C8A97E] text-[#0E0E10]'
                  : 'text-[#A9A7B2] hover:text-[#F4F3EF]'
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftCursor(-1)}
            aria-label="Anterior"
            className="p-2 border border-[#272730] bg-[#151519] text-[#F4F3EF] hover:border-[#C8A97E]/60 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setCursorDate(formatTodayISO())}
            className="px-3 py-2 text-xs border border-[#272730] bg-[#151519] text-[#F4F3EF] hover:border-[#C8A97E]/60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Hoy
          </button>
          <input
            type="date"
            value={cursorDate}
            onChange={(e) => setCursorDate(e.target.value)}
            className="px-3 py-1.5 text-xs border border-[#272730] bg-[#151519] text-[#F4F3EF] focus:outline-none focus:border-[#C8A97E] [color-scheme:dark]"
          />
          <button
            type="button"
            onClick={() => shiftCursor(1)}
            aria-label="Siguiente"
            className="p-2 border border-[#272730] bg-[#151519] text-[#F4F3EF] hover:border-[#C8A97E]/60 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Legend with explicit text */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#9A98A3]">
        {(Object.keys(STATUS_META) as AppointmentStatus[]).map((st) => (
          <span key={st} className="inline-flex items-center gap-1.5">
            <span className={`w-2 h-2 ${STATUS_META[st].dot}`} aria-hidden="true" />
            <span>{STATUS_META[st].label}</span>
          </span>
        ))}
      </div>

      {error && (
        <div className="p-3 border border-[#DC2626]/45 bg-[#DC2626]/10 text-xs text-[#F09A9A]">
          {error}
        </div>
      )}

      {loading && appointments.length === 0 ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-[#9A98A3]">
          <Loader2 className="w-4 h-4 animate-spin text-[#C8A97E]" />
          <span>Cargando agenda…</span>
        </div>
      ) : (
        <>
          {/* DAY VIEW */}
          {view === 'day' && (
            <div className="bg-[#151519] border border-[#272730]">
              <div className="px-5 py-3.5 border-b border-[#272730] flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#F4F3EF] capitalize">
                  {formatDateLongES(cursorDate)}
                </h2>
                <span className="font-mono text-xs text-[#9A98A3] tabular-nums">
                  {dayAppointments.length} cita{dayAppointments.length === 1 ? '' : 's'}
                </span>
              </div>
              {dayAppointments.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#9A98A3]">
                  Sin citas programadas para este día.
                </div>
              ) : (
                <div className="divide-y divide-[#272730]">
                  {dayAppointments.map((apt) => {
                    const meta = STATUS_META[apt.status];
                    return (
                      <button
                        key={apt.id}
                        type="button"
                        onClick={() => setSelectedAppointment(apt)}
                        className="w-full px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left hover:bg-[#1C1C23] transition-colors cursor-pointer"
                      >
                        <div className="flex items-start sm:items-center gap-4">
                          <div className="font-mono text-sm font-medium text-[#C8A97E] tabular-nums whitespace-nowrap w-28 shrink-0">
                            {apt.startTime} – {apt.endTime}
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-[#F4F3EF]">
                              {apt.clientFirstName} {apt.clientLastName}{' '}
                              <span className="font-mono text-xs font-normal text-[#7D7B88]">
                                · {apt.code}
                              </span>
                            </div>
                            <div className="text-xs text-[#A9A7B2] mt-0.5">
                              {apt.serviceSnapshot.name} · {apt.barberName} · {apt.chairName}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 shrink-0 text-xs">
                          <span className="font-mono tabular-nums text-[#F4F3EF]">
                            {formatCurrency(apt.serviceSnapshot.priceCents, studio.currencySymbol)}
                          </span>
                          <span className={`font-medium ${meta.text}`}>{meta.label}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* WEEK VIEW */}
          {view === 'week' && (
            <div className="grid grid-cols-1 md:grid-cols-7 border-t border-l border-[#272730]">
              {weekDates.map((d) => {
                const list = appointments.filter((a) => a.date === d);
                const isToday = d === formatTodayISO();
                const [, , dayNum] = d.split('-');
                const dow = new Date(`${d}T12:00:00Z`).getUTCDay();
                return (
                  <div
                    key={d}
                    className={`min-h-[220px] border-r border-b border-[#272730] p-2.5 flex flex-col gap-2 ${
                      isToday ? 'bg-[#1A1916]' : 'bg-[#151519]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCursorDate(d);
                        setView('day');
                      }}
                      className="flex items-center justify-between text-xs pb-1.5 border-b border-[#272730] cursor-pointer"
                    >
                      <span className="text-[#9A98A3]">{DAY_NAMES_ES[dow].slice(0, 3)}</span>
                      <span
                        className={`font-mono tabular-nums font-semibold ${
                          isToday ? 'text-[#C8A97E]' : 'text-[#F4F3EF]'
                        }`}
                      >
                        {dayNum}
                      </span>
                    </button>
                    <div className="space-y-1.5">
                      {list.map((apt) => (
                        <AppointmentChip key={apt.id} apt={apt} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* MONTH VIEW */}
          {view === 'month' && (
            <div className="space-y-3">
              <div className="text-sm font-semibold text-[#F4F3EF] capitalize">
                {monthInfo.label}
              </div>
              <div className="grid grid-cols-7 border-t border-l border-[#272730]">
                {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((lbl) => (
                  <div
                    key={lbl}
                    className="border-r border-b border-[#272730] bg-[#121216] px-2 py-2 text-[11px] text-[#9A98A3] font-medium text-center"
                  >
                    {lbl}
                  </div>
                ))}
                {monthInfo.cells.map((cellDate) => {
                  const [, mStr, dStr] = cellDate.split('-');
                  const inMonth = Number(mStr) - 1 === monthInfo.month0;
                  const list = appointments.filter((a) => a.date === cellDate);
                  const isToday = cellDate === formatTodayISO();
                  return (
                    <div
                      key={cellDate}
                      className={`min-h-[88px] border-r border-b border-[#272730] p-1.5 flex flex-col gap-1 ${
                        inMonth ? 'bg-[#151519]' : 'bg-[#101013] opacity-55'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setCursorDate(cellDate);
                          setView('day');
                        }}
                        className={`text-right font-mono text-[11px] tabular-nums cursor-pointer ${
                          isToday ? 'text-[#C8A97E] font-semibold' : 'text-[#A9A7B2]'
                        }`}
                      >
                        {dStr}
                      </button>
                      {list.slice(0, 2).map((apt) => (
                        <button
                          key={apt.id}
                          type="button"
                          onClick={() => setSelectedAppointment(apt)}
                          className={`text-left text-[10px] px-1.5 py-0.5 truncate border cursor-pointer ${STATUS_META[apt.status].surface} ${STATUS_META[apt.status].border} ${STATUS_META[apt.status].text}`}
                        >
                          {apt.startTime} {apt.clientFirstName}
                        </button>
                      ))}
                      {list.length > 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            setCursorDate(cellDate);
                            setView('day');
                          }}
                          className="text-[10px] text-[#9A98A3] hover:text-[#F4F3EF] text-left cursor-pointer"
                        >
                          +{list.length - 2} más
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* BY BARBER VIEW */}
          {view === 'barber' && (
            <div className="space-y-2">
              <div className="text-xs text-[#9A98A3] capitalize">
                Vista por peluquero · {formatDateShortES(cursorDate)} ({cursorDate})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {barbers
                  .filter((b) => b.active)
                  .map((barber) => {
                    const list = dayAppointments.filter((a) => a.barberId === barber.id);
                    return (
                      <div
                        key={barber.id}
                        className="bg-[#151519] border border-[#272730] flex flex-col"
                      >
                        <div className="px-4 py-3 border-b border-[#272730]">
                          <div className="text-sm font-semibold text-[#F4F3EF]">
                            {barber.name}
                          </div>
                          <div className="text-[11px] text-[#9A98A3]">
                            {list.length} cita{list.length === 1 ? '' : 's'} hoy
                          </div>
                        </div>
                        <div className="p-3 space-y-2 flex-1">
                          {list.length === 0 ? (
                            <p className="text-xs text-[#6D6B77] py-4 text-center">
                              Agenda libre
                            </p>
                          ) : (
                            list.map((apt) => <AppointmentChip key={apt.id} apt={apt} />)
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* BY CHAIR VIEW */}
          {view === 'chair' && (
            <div className="space-y-2">
              <div className="text-xs text-[#9A98A3] capitalize">
                Vista por silla · {formatDateShortES(cursorDate)} ({cursorDate})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {chairs
                  .filter((c) => c.active)
                  .map((chair) => {
                    const list = dayAppointments.filter((a) => a.chairId === chair.id);
                    return (
                      <div
                        key={chair.id}
                        className="bg-[#151519] border border-[#272730] flex flex-col"
                      >
                        <div className="px-4 py-3 border-b border-[#272730]">
                          <div className="text-sm font-semibold text-[#F4F3EF]">
                            {chair.name}
                          </div>
                          <div className="font-mono text-[11px] text-[#9A98A3]">
                            {chair.code} · {list.length} ocupacion{list.length === 1 ? '' : 'es'}
                          </div>
                        </div>
                        <div className="p-3 space-y-2 flex-1">
                          {list.length === 0 ? (
                            <p className="text-xs text-[#6D6B77] py-4 text-center">
                              Silla disponible
                            </p>
                          ) : (
                            list.map((apt) => <AppointmentChip key={apt.id} apt={apt} />)
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </>
      )}

      {createOpen && (
        <ManualAppointmentModal
          studio={studio}
          defaultDate={cursorDate}
          services={services}
          barbers={barbers}
          chairs={chairs}
          clients={clients}
          onClose={() => setCreateOpen(false)}
          onSaved={async () => {
            setCreateOpen(false);
            await loadAppointments();
            onChanged();
          }}
        />
      )}

      {selectedAppointment && (
        <EditAppointmentModal
          studio={studio}
          appointment={selectedAppointment}
          services={services}
          barbers={barbers}
          chairs={chairs}
          onClose={() => setSelectedAppointment(null)}
          onSaved={async () => {
            setSelectedAppointment(null);
            await loadAppointments();
            onChanged();
          }}
        />
      )}
    </div>
  );
}

function ManualAppointmentModal({
  studio,
  defaultDate,
  services,
  barbers,
  chairs,
  clients,
  onClose,
  onSaved,
}: {
  studio: StudioSettings;
  defaultDate: string;
  services: Service[];
  barbers: Barber[];
  chairs: Chair[];
  clients: Client[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [clientId, setClientId] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [serviceId, setServiceId] = useState(services[0]?.id || '');
  const [barberId, setBarberId] = useState(barbers[0]?.id || '');
  const [chairId, setChairId] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState('10:00');
  const [notes, setNotes] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function handleSelectExistingClient(id: string) {
    setClientId(id);
    const found = clients.find((c) => c.id === id);
    if (found) {
      setFirstName(found.firstName);
      setLastName(found.lastName);
      setPhone(found.phone);
      setEmail(found.email);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiFetch('/api/admin/appointments', {
        method: 'POST',
        body: JSON.stringify({
          clientId: clientId || undefined,
          clientFirstName: firstName,
          clientLastName: lastName,
          clientPhone: phone,
          clientEmail: email,
          serviceId,
          barberId,
          chairId: chairId || null,
          date,
          startTime,
          status: 'confirmed',
          notes,
          sendEmail,
        }),
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la cita.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-[#151519] border border-[#2F2F3A] my-auto">
        <div className="px-6 py-4 border-b border-[#272730] flex items-center justify-between">
          <h3 className="font-display text-2xl font-semibold text-[#F4F3EF]">
            Crear cita manualmente
          </h3>
          <button type="button" onClick={onClose} className="text-[#9A98A3] hover:text-[#F4F3EF] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 border border-[#DC2626]/45 bg-[#DC2626]/10 text-xs text-[#F09A9A]">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs text-[#9A98A3] mb-1">
              Cliente existente (opcional)
            </label>
            <select
              value={clientId}
              onChange={(e) => handleSelectExistingClient(e.target.value)}
              className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
            >
              <option value="">— Registrar nuevo cliente —</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.firstName} {c.lastName} ({c.phone})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              required
              placeholder="Nombre"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
            />
            <input
              required
              placeholder="Apellidos"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
            />
            <input
              required
              placeholder="Teléfono"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
            />
            <input
              required
              type="email"
              placeholder="Correo electrónico"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9A98A3] mb-1">Servicio</label>
              <select
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({formatCurrency(s.priceCents, studio.currencySymbol)} · {formatDuration(s.durationMinutes)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#9A98A3] mb-1">Peluquero</label>
              <select
                value={barberId}
                onChange={(e) => setBarberId(e.target.value)}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
              >
                {barbers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#9A98A3] mb-1">Fecha</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] [color-scheme:dark]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9A98A3] mb-1">Hora de inicio</label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] [color-scheme:dark]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#9A98A3] mb-1">Silla (opcional — automática si se deja libre)</label>
              <select
                value={chairId}
                onChange={(e) => setChairId(e.target.value)}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
              >
                <option value="">Asignación automática según disponibilidad</option>
                {chairs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <textarea
            rows={2}
            placeholder="Notas internas o del cliente"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
          />

          <label className="flex items-center gap-2 text-xs text-[#A9A7B2] cursor-pointer">
            <input
              type="checkbox"
              checked={sendEmail}
              onChange={(e) => setSendEmail(e.target.checked)}
              className="accent-[#C8A97E]"
            />
            <span>Enviar correo de confirmación al cliente y administración</span>
          </label>

          <div className="pt-3 border-t border-[#272730] flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs text-[#A9A7B2] hover:text-[#F4F3EF] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] disabled:opacity-50 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Guardar cita</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditAppointmentModal({
  studio,
  appointment,
  services,
  barbers,
  chairs,
  onClose,
  onSaved,
}: {
  studio: StudioSettings;
  appointment: Appointment;
  services: Service[];
  barbers: Barber[];
  chairs: Chair[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [date, setDate] = useState(appointment.date);
  const [startTime, setStartTime] = useState(appointment.startTime);
  const [barberId, setBarberId] = useState(appointment.barberId);
  const [chairId, setChairId] = useState(appointment.chairId);
  const [serviceId, setServiceId] = useState(appointment.serviceId);
  const [firstName, setFirstName] = useState(appointment.clientFirstName);
  const [lastName, setLastName] = useState(appointment.clientLastName);
  const [phone, setPhone] = useState(appointment.clientPhone);
  const [email, setEmail] = useState(appointment.clientEmail);
  const [status, setStatus] = useState<AppointmentStatus>(appointment.status);
  const [notes, setNotes] = useState(appointment.notes);
  const [sendEmail, setSendEmail] = useState(true);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function saveWithStatus(nextStatus: AppointmentStatus, reason = '') {
    setSaving(true);
    setError('');
    const isCancel = nextStatus === 'cancelled' && appointment.status !== 'cancelled';
    const isCompleted = nextStatus === 'completed' && appointment.status !== 'completed';
    const isReconfirm =
      nextStatus === 'confirmed' &&
      (appointment.status === 'cancelled' || appointment.status === 'pending');
    try {
      await apiFetch(`/api/admin/appointments/${appointment.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          date,
          startTime,
          barberId,
          chairId: chairId || null,
          serviceId,
          clientFirstName: firstName,
          clientLastName: lastName,
          clientPhone: phone,
          clientEmail: email,
          status: nextStatus,
          notes,
          sendEmail: isCancel || isReconfirm || isCompleted ? true : sendEmail,
          ...(isCancel ? { cancellationReason: reason } : {}),
        }),
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar la cita.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-[#151519] border border-[#2F2F3A] my-auto">
        <div className="px-6 py-4 border-b border-[#272730] flex items-center justify-between">
          <div>
            <h3 className="font-display text-2xl font-semibold text-[#F4F3EF]">
              Cita {appointment.code}
            </h3>
            <p className="text-xs text-[#9A98A3] mt-0.5">
              Última modificación por {appointment.updatedByName} · Snapshot original:{' '}
              {formatCurrency(appointment.serviceSnapshot.priceCents, studio.currencySymbol)} ·{' '}
              {formatDuration(appointment.serviceSnapshot.durationMinutes)}
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-[#9A98A3] hover:text-[#F4F3EF] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveWithStatus(status);
          }}
          className="p-6 space-y-4"
        >
          {error && (
            <div className="p-3 border border-[#DC2626]/45 bg-[#DC2626]/10 text-xs text-[#F09A9A]">
              {error}
            </div>
          )}

          {/* Quick Status Actions */}
          <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-[#272730]">
            <button
              type="button"
              disabled={saving}
              onClick={() => saveWithStatus('completed')}
              className="px-3 py-1.5 text-xs font-medium border border-[#16A34A]/50 bg-[#16A34A]/15 text-[#7DD3A2] hover:bg-[#16A34A]/25 cursor-pointer"
            >
              Marcar finalizada
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => saveWithStatus('no_show')}
              className="px-3 py-1.5 text-xs font-medium border border-[#52525B]/60 bg-[#52525B]/20 text-[#D4D4D8] hover:bg-[#52525B]/35 cursor-pointer"
            >
              No presentado
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setShowTicketModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#2563EB]/50 bg-[#2563EB]/15 text-[#93C5FD] hover:bg-[#2563EB]/25 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir tiquet</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setConfirmCancel((v) => !v);
                setCancelReason('');
              }}
              className="px-3 py-1.5 text-xs font-medium border border-[#DC2626]/50 bg-[#DC2626]/15 text-[#F09A9A] hover:bg-[#DC2626]/25 cursor-pointer"
            >
              Cancelar reserva
            </button>
          </div>

          {confirmCancel && (
            <div className="p-4 border border-[#DC2626]/45 bg-[#DC2626]/10 space-y-3">
              <p className="text-xs text-[#F4F3EF] leading-relaxed">
                Se cancelará la cita <strong>{appointment.code}</strong> y se enviará un correo
                automático de cancelación a <strong className="text-[#C8A97E]">{email}</strong>.
              </p>
              <textarea
                rows={2}
                maxLength={300}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Motivo para el cliente (opcional; aparecerá en el correo)"
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-xs text-[#F4F3EF]"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setConfirmCancel(false)}
                  className="px-3 py-1.5 text-xs text-[#A9A7B2] hover:text-[#F4F3EF] cursor-pointer"
                >
                  Volver
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => saveWithStatus('cancelled', cancelReason.trim())}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#EF4444] disabled:opacity-50 cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirmar cancelación y avisar</span>
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9A98A3] mb-1">Fecha</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] [color-scheme:dark]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9A98A3] mb-1">Hora</label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] [color-scheme:dark]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9A98A3] mb-1">Peluquero</label>
              <select
                value={barberId}
                onChange={(e) => setBarberId(e.target.value)}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
              >
                {barbers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#9A98A3] mb-1">Silla</label>
              <select
                value={chairId}
                onChange={(e) => setChairId(e.target.value)}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
              >
                {chairs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#9A98A3] mb-1">Servicio</label>
              <select
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({formatCurrency(s.priceCents, studio.currencySymbol)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#9A98A3] mb-1">Estado</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AppointmentStatus)}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
              >
                {(Object.keys(STATUS_META) as AppointmentStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#272730]">
            <input
              required
              placeholder="Nombre"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
            />
            <input
              required
              placeholder="Apellidos"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
            />
            <input
              required
              placeholder="Teléfono"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
            />
            <input
              required
              type="email"
              placeholder="Correo electrónico"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
            />
          </div>

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notas de la cita"
            className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
          />

          <label className="flex items-center gap-2 text-xs text-[#A9A7B2] cursor-pointer">
            <input
              type="checkbox"
              checked={sendEmail}
              onChange={(e) => setSendEmail(e.target.checked)}
              className="accent-[#C8A97E]"
            />
            <span>Notificar los cambios por correo electrónico al cliente y administración</span>
          </label>

          <div className="pt-3 border-t border-[#272730] flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs text-[#A9A7B2] hover:text-[#F4F3EF] cursor-pointer"
            >
              Cerrar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] disabled:opacity-50 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Guardar cambios</span>
            </button>
          </div>
        </form>
      </div>

      {showTicketModal && (
        <TicketPrintModal
          studio={studio}
          appointment={appointment}
          onClose={() => setShowTicketModal(false)}
        />
      )}
    </div>
  );
}
