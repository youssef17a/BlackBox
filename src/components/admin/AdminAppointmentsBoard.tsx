import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  LayoutGrid,
  List,
  Loader2,
  Mail,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  Search,
  UserX,
  XCircle,
} from 'lucide-react';
import type {
  Appointment,
  AppointmentStatus,
  Barber,
  Chair,
  StudioSettings,
} from '../../types.ts';
import { apiFetch } from '../../lib/api.ts';
import {
  formatCurrency,
  formatDateLongES,
  formatDuration,
  formatTodayISO,
  STATUS_META,
} from '../../lib/format.ts';
import { TicketPrintModal } from './TicketPrintModal.tsx';

interface AdminAppointmentsBoardProps {
  studio: StudioSettings;
  barbers: Barber[];
  chairs: Chair[];
  onOpenNewAppointment: () => void;
  onChanged: () => Promise<void> | void;
}

function shiftDateISO(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function AdminAppointmentsBoard({
  studio,
  barbers,
  chairs,
  onOpenNewAppointment,
  onChanged,
}: AdminAppointmentsBoardProps) {
  const today = formatTodayISO();
  const [date, setDate] = useState(today);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AppointmentStatus>('all');
  const [barberFilter, setBarberFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'timeline' | 'by_barber'>('timeline');
  const [sendEmailOnChange, setSendEmailOnChange] = useState(true);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [ticketTarget, setTicketTarget] = useState<Appointment | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ appointments: Appointment[] }>(
        `/api/admin/appointments?from=${encodeURIComponent(date)}&to=${encodeURIComponent(date)}`,
      );
      setAppointments(res.appointments);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudieron cargar las citas.',
      });
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const activeBarbers = useMemo(
    () => barbers.filter((b) => b.active).sort((a, b) => a.sortOrder - b.sortOrder),
    [barbers],
  );

  const stats = useMemo(() => {
    const total = appointments.length;
    const pendingOrConfirmed = appointments.filter(
      (a) => a.status === 'confirmed' || a.status === 'pending',
    ).length;
    const completed = appointments.filter((a) => a.status === 'completed').length;
    const cancelledOrNoShow = appointments.filter(
      (a) => a.status === 'cancelled' || a.status === 'no_show',
    ).length;
    const revenueCents = appointments
      .filter((a) => a.status === 'completed' || a.status === 'confirmed')
      .reduce((sum, a) => sum + a.serviceSnapshot.priceCents, 0);
    return { total, pendingOrConfirmed, completed, cancelledOrNoShow, revenueCents };
  }, [appointments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (barberFilter !== 'all' && a.barberId !== barberFilter) return false;
      if (!q) return true;
      return (
        `${a.clientFirstName} ${a.clientLastName}`.toLowerCase().includes(q) ||
        a.clientPhone.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        a.serviceSnapshot.name.toLowerCase().includes(q) ||
        a.barberName.toLowerCase().includes(q)
      );
    });
  }, [appointments, statusFilter, barberFilter, search]);

  async function updateAppointment(
    appt: Appointment,
    patch: Partial<{
      status: AppointmentStatus;
      barberId: string;
      chairId: string | null;
      cancellationReason: string;
    }>,
    okMessage: string,
  ) {
    setBusyId(appt.id);
    setFeedback(null);
    const isCancel = patch.status === 'cancelled';
    const isCompleted = patch.status === 'completed' && appt.status !== 'completed';
    const isReconfirm =
      patch.status === 'confirmed' &&
      (appt.status === 'cancelled' || appt.status === 'pending');
    try {
      const res = await apiFetch<{ appointment: Appointment; emailStatus?: string }>(
        `/api/admin/appointments/${appt.id}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            date: appt.date,
            startTime: appt.startTime,
            barberId: patch.barberId ?? appt.barberId,
            chairId: patch.chairId !== undefined ? patch.chairId : appt.chairId,
            serviceId: appt.serviceId,
            clientId: appt.clientId,
            clientFirstName: appt.clientFirstName,
            clientLastName: appt.clientLastName,
            clientPhone: appt.clientPhone,
            clientEmail: appt.clientEmail,
            status: patch.status ?? appt.status,
            notes: appt.notes,
            sendEmail: isCancel || isReconfirm || isCompleted ? true : sendEmailOnChange,
            ...(isCancel ? { cancellationReason: patch.cancellationReason || '' } : {}),
          }),
        },
      );
      setAppointments((prev) =>
        prev.map((item) => (item.id === appt.id ? res.appointment : item)),
      );
      const emailNote =
        (isCancel || isReconfirm || isCompleted) && res.emailStatus
          ? ` · Correo al cliente: ${res.emailStatus}`
          : '';
      setFeedback({ type: 'ok', text: `${okMessage}${emailNote}` });
      if (isCancel) {
        setCancelTarget(null);
        setCancelReason('');
      }
      await onChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo actualizar la cita.',
      });
    } finally {
      setBusyId(null);
    }
  }

  function renderCard(appt: Appointment) {
    const meta = STATUS_META[appt.status];
    const isBusy = busyId === appt.id;
    return (
      <article
        key={appt.id}
        className={`bg-[#151519] border border-[#272730] hover:border-[#3D3D4A] transition-colors p-4 flex flex-col gap-3 ${
          isBusy ? 'opacity-65 pointer-events-none' : ''
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-center shrink-0">
              <div className="font-mono text-base font-semibold text-[#C8A97E] tabular-nums leading-none">
                {appt.startTime}
              </div>
              <div className="font-mono text-[10px] text-[#7D7B88] tabular-nums mt-1">
                {appt.endTime}
              </div>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-[#F4F3EF]">
                  {appt.clientFirstName} {appt.clientLastName}
                </h3>
                <span className="font-mono text-[10px] text-[#7D7B88] bg-[#0E0E10] border border-[#272730] px-1.5 py-0.5">
                  {appt.code}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 border border-[#272730] bg-[#0E0E10] ${meta.text}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                  {meta.label}
                </span>
              </div>

              <div className="mt-1.5 text-xs text-[#A9A7B2] flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-[#F4F3EF]">{appt.serviceSnapshot.name}</span>
                <span className="font-mono tabular-nums text-[#C8A97E]">
                  {formatCurrency(appt.serviceSnapshot.priceCents, studio.currencySymbol)}
                </span>
                <span className="font-mono tabular-nums text-[#9A98A3]">
                  {formatDuration(appt.serviceSnapshot.durationMinutes)}
                </span>
                <span className="text-[#7D7B88]">{appt.chairName}</span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                <a
                  href={`tel:${appt.clientPhone}`}
                  className="inline-flex items-center gap-1 text-[#9A98A3] hover:text-[#C8A97E] font-mono tabular-nums"
                >
                  <Phone className="w-3 h-3" />
                  <span>{appt.clientPhone}</span>
                </a>
                <a
                  href={`mailto:${appt.clientEmail}`}
                  className="inline-flex items-center gap-1 text-[#9A98A3] hover:text-[#C8A97E]"
                >
                  <Mail className="w-3 h-3" />
                  <span className="truncate max-w-[200px]">{appt.clientEmail}</span>
                </a>
              </div>

              {appt.notes && (
                <p className="mt-2 text-xs text-[#A9A7B2] bg-[#0E0E10] border border-[#272730] px-2.5 py-1.5 italic">
                  “{appt.notes}”
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:items-end gap-2 shrink-0 w-full sm:w-auto">
            <select
              aria-label="Cambiar peluquero"
              value={appt.barberId}
              onChange={(e) => {
                const nextBarber = barbers.find((b) => b.id === e.target.value);
                if (!nextBarber) return;
                const nextChair = nextBarber.chairId
                  ? chairs.find((c) => c.id === nextBarber.chairId)?.id || appt.chairId
                  : appt.chairId;
                updateAppointment(
                  appt,
                  { barberId: nextBarber.id, chairId: nextChair },
                  `Cita ${appt.code} reasignada a ${nextBarber.name}.`,
                );
              }}
              className="bg-[#0E0E10] border border-[#2F2F3A] px-2.5 py-1.5 text-xs text-[#F4F3EF] focus:outline-none focus:border-[#C8A97E]"
            >
              {activeBarbers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-1.5">
              {appt.status !== 'confirmed' && (
                <button
                  type="button"
                  onClick={() =>
                    updateAppointment(
                      appt,
                      { status: 'confirmed' },
                      `Cita ${appt.code} marcada como confirmada.`,
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-[#2F2F3A] text-[#C8A97E] hover:bg-[#C8A97E]/15 cursor-pointer"
                >
                  <Clock className="w-3 h-3" />
                  <span>Confirmar</span>
                </button>
              )}
              {appt.status !== 'completed' && (
                <button
                  type="button"
                  onClick={() =>
                    updateAppointment(
                      appt,
                      { status: 'completed' },
                      `Cita ${appt.code} completada.`,
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-[#16A34A]/45 text-[#7DD3A2] hover:bg-[#16A34A]/15 cursor-pointer"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Completar</span>
                </button>
              )}
              {appt.status !== 'no_show' && appt.status !== 'cancelled' && (
                <button
                  type="button"
                  onClick={() =>
                    updateAppointment(
                      appt,
                      { status: 'no_show' },
                      `Cita ${appt.code} marcada como no presentado.`,
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-[#2F2F3A] text-[#A9A7B2] hover:text-[#F4F3EF] hover:border-[#4B4B5C] cursor-pointer"
                >
                  <UserX className="w-3 h-3" />
                  <span>No vino</span>
                </button>
              )}
              {appt.status !== 'cancelled' && (
                <button
                  type="button"
                  onClick={() => setTicketTarget(appt)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-[#2563EB]/50 bg-[#2563EB]/15 text-[#93C5FD] hover:bg-[#2563EB]/25 cursor-pointer"
                >
                  <Printer className="w-3 h-3" />
                  <span>Tiquet</span>
                </button>
              )}
              {appt.status !== 'cancelled' && (
                <button
                  type="button"
                  onClick={() => {
                    setCancelTarget(appt);
                    setCancelReason('');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-[#DC2626]/40 text-[#F09A9A] hover:bg-[#DC2626]/15 cursor-pointer"
                >
                  <XCircle className="w-3 h-3" />
                  <span>Cancelar</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F3EF]">
            Panel dinámico de citas
          </h1>
          <p className="mt-1 text-sm text-[#9A98A3] capitalize">
            {formatDateLongES(date)} · Control rápido para recepción y encargado
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={loadAppointments}
            title="Actualizar lista"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[#D0CED7] border border-[#2F2F3A] hover:border-[#C8A97E]/60 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualizar</span>
          </button>
          <button
            type="button"
            onClick={onOpenNewAppointment}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva cita</span>
          </button>
        </div>
      </div>

      {/* Day KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 border-t border-l border-[#272730]">
        {[
          { label: 'Total del día', value: String(stats.total), tone: 'text-[#F4F3EF]' },
          { label: 'Por atender', value: String(stats.pendingOrConfirmed), tone: 'text-[#C8A97E]' },
          { label: 'Completadas', value: String(stats.completed), tone: 'text-[#7DD3A2]' },
          { label: 'Cancel. / No vino', value: String(stats.cancelledOrNoShow), tone: 'text-[#F09A9A]' },
          {
            label: 'Estimado del día',
            value: formatCurrency(stats.revenueCents, studio.currencySymbol),
            tone: 'text-[#F4F3EF]',
          },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-[#151519] border-r border-b border-[#272730] px-4 py-3.5"
          >
            <div className="text-[11px] text-[#9A98A3]">{item.label}</div>
            <div className={`mt-1 font-mono text-xl font-medium tabular-nums ${item.tone}`}>
              {item.value}
            </div>
          </div>
        ))}
      </div>

      {/* Dynamic Toolbar */}
      <div className="bg-[#151519] border border-[#272730] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Date navigation */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDate((d) => shiftDateISO(d, -1))}
              aria-label="Día anterior"
              className="p-2 bg-[#0E0E10] border border-[#2F2F3A] text-[#F4F3EF] hover:border-[#C8A97E]/60 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setDate(today)}
              className={`px-3 py-2 text-xs border cursor-pointer ${
                date === today
                  ? 'border-[#C8A97E] bg-[#C8A97E]/15 text-[#C8A97E] font-medium'
                  : 'border-[#2F2F3A] bg-[#0E0E10] text-[#D0CED7]'
              }`}
            >
              Hoy
            </button>
            <button
              type="button"
              onClick={() => setDate(shiftDateISO(today, 1))}
              className={`px-3 py-2 text-xs border cursor-pointer ${
                date === shiftDateISO(today, 1)
                  ? 'border-[#C8A97E] bg-[#C8A97E]/15 text-[#C8A97E] font-medium'
                  : 'border-[#2F2F3A] bg-[#0E0E10] text-[#D0CED7]'
              }`}
            >
              Mañana
            </button>
            <input
              type="date"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className="bg-[#0E0E10] border border-[#2F2F3A] px-2.5 py-1.5 text-xs text-[#F4F3EF] [color-scheme:dark]"
            />
            <button
              type="button"
              onClick={() => setDate((d) => shiftDateISO(d, 1))}
              aria-label="Día siguiente"
              className="p-2 bg-[#0E0E10] border border-[#2F2F3A] text-[#F4F3EF] hover:border-[#C8A97E]/60 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-[11px] text-[#9A98A3] cursor-pointer">
              <input
                type="checkbox"
                checked={sendEmailOnChange}
                onChange={(e) => setSendEmailOnChange(e.target.checked)}
                className="accent-[#C8A97E]"
              />
              <span>Avisar por correo al cambiar</span>
            </label>

            <div className="flex items-center border border-[#2F2F3A] bg-[#0E0E10] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('timeline')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] cursor-pointer ${
                  viewMode === 'timeline' ? 'bg-[#C8A97E] text-[#0E0E10] font-semibold' : 'text-[#A9A7B2]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Por hora</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('by_barber')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] cursor-pointer ${
                  viewMode === 'by_barber' ? 'bg-[#C8A97E] text-[#0E0E10] font-semibold' : 'text-[#A9A7B2]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Por peluquero</span>
              </button>
            </div>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-col md:flex-row gap-3 pt-2 border-t border-[#272730]">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-[#7D7B88] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por cliente, teléfono, código, servicio o peluquero…"
              className="w-full bg-[#0E0E10] border border-[#2F2F3A] pl-9 pr-3 py-2 text-xs text-[#F4F3EF] focus:outline-none focus:border-[#C8A97E]"
            />
          </div>

          <select
            value={barberFilter}
            onChange={(e) => setBarberFilter(e.target.value)}
            className="bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-xs text-[#F4F3EF]"
          >
            <option value="all">Todos los peluqueros</option>
            {activeBarbers.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | AppointmentStatus)}
            className="bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-xs text-[#F4F3EF]"
          >
            <option value="all">Todos los estados</option>
            <option value="confirmed">Confirmadas</option>
            <option value="pending">Pendientes</option>
            <option value="completed">Completadas</option>
            <option value="no_show">No presentados</option>
            <option value="cancelled">Canceladas</option>
          </select>
        </div>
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

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-sm text-[#9A98A3]">
          <Loader2 className="w-4 h-4 animate-spin text-[#C8A97E]" />
          <span>Cargando citas del día…</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 bg-[#151519] border border-[#272730] text-center space-y-2">
          <p className="text-sm text-[#F4F3EF]">No hay citas que coincidan con los filtros.</p>
          <p className="text-xs text-[#9A98A3]">
            Prueba otra fecha o pulsa «Nueva cita» para agendar manualmente.
          </p>
        </div>
      ) : viewMode === 'timeline' ? (
        <div className="space-y-3">{filtered.map(renderCard)}</div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {activeBarbers
            .filter((b) => barberFilter === 'all' || b.id === barberFilter)
            .map((barber) => {
              const items = filtered.filter((a) => a.barberId === barber.id);
              const chair = chairs.find((c) => c.id === barber.chairId);
              return (
                <section
                  key={barber.id}
                  className="bg-[#121216] border border-[#272730] p-4 space-y-3"
                >
                  <div className="pb-2.5 border-b border-[#272730] flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-[#F4F3EF]">{barber.name}</h2>
                      <p className="text-[11px] text-[#9A98A3]">
                        {chair ? chair.name : 'Silla rotativa'} ·{' '}
                        {barber.useCustomSchedule ? 'Horario propio' : 'Horario del local'}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-[#C8A97E] tabular-nums">
                      {items.length} cita{items.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  {items.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#7D7B88]">
                      Sin citas asignadas este día.
                    </p>
                  ) : (
                    <div className="space-y-2.5">{items.map(renderCard)}</div>
                  )}
                </section>
              );
            })}
        </div>
      )}

      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Cancelar cita y notificar al cliente"
          onClick={() => {
            if (busyId !== cancelTarget.id) setCancelTarget(null);
          }}
        >
          <div
            className="w-full max-w-md bg-[#151519] border border-[#2F2F3A] p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#F4F3EF]">
                Cancelar cita {cancelTarget.code}
              </h3>
              <p className="mt-1 text-xs text-[#A9A7B2] leading-relaxed">
                Se liberará el horario de{' '}
                <strong className="text-[#F4F3EF]">
                  {cancelTarget.clientFirstName} {cancelTarget.clientLastName}
                </strong>{' '}
                ({cancelTarget.date} · {cancelTarget.startTime}) y se enviará un correo automático de
                cancelación a <strong className="text-[#C8A97E]">{cancelTarget.clientEmail}</strong>.
              </p>
            </div>

            <div>
              <label className="block text-xs text-[#9A98A3] mb-1.5">
                Motivo para el cliente (opcional)
              </label>
              <textarea
                rows={3}
                maxLength={300}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Ej.: Imprevisto del barbero, cierre puntual… Aparecerá en el correo."
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-xs text-[#F4F3EF] focus:outline-none focus:border-[#C8A97E]"
              />
            </div>

            <div className="pt-2 border-t border-[#272730] flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={busyId === cancelTarget.id}
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2 text-xs text-[#A9A7B2] hover:text-[#F4F3EF] cursor-pointer"
              >
                Volver
              </button>
              <button
                type="button"
                disabled={busyId === cancelTarget.id}
                onClick={() =>
                  updateAppointment(
                    cancelTarget,
                    { status: 'cancelled', cancellationReason: cancelReason.trim() },
                    `Cita ${cancelTarget.code} cancelada`,
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#EF4444] disabled:opacity-50 cursor-pointer"
              >
                {busyId === cancelTarget.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Cancelar y avisar por correo</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {ticketTarget && (
        <TicketPrintModal
          studio={studio}
          appointment={ticketTarget}
          onClose={() => setTicketTarget(null)}
        />
      )}
    </div>
  );
}
