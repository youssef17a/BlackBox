import { ArrowRight, Calendar, Plus } from 'lucide-react';
import type { AdminStatsResponse, StudioSettings } from '../../types.ts';
import { formatCurrency, formatDuration, STATUS_META } from '../../lib/format.ts';

interface AdminDashboardProps {
  stats: AdminStatsResponse | null;
  studio: StudioSettings;
  loading: boolean;
  isSuperAdmin: boolean;
  onNavigate: (tab: string) => void;
  onOpenNewAppointment: () => void;
}

export function AdminDashboard({
  stats,
  studio,
  loading,
  isSuperAdmin,
  onNavigate,
  onOpenNewAppointment,
}: AdminDashboardProps) {
  if (loading && !stats) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-[#151519] border border-[#272730]" />
          ))}
        </div>
        <div className="h-64 bg-[#151519] border border-[#272730]" />
      </div>
    );
  }

  if (!stats) return null;

  const kpis = [
    { label: 'Citas hoy', value: String(stats.todayAppointments), hint: `${stats.upcomingAppointments} próximas activas` },
    { label: 'Ingresos estimados (mes)', value: formatCurrency(stats.estimatedRevenueMonthCents, studio.currencySymbol), hint: `${stats.completedMonth} finalizadas` },
    { label: 'Clientes registrados', value: String(stats.totalClients), hint: `${stats.cancelledMonth} cancelaciones este mes` },
    { label: 'Capacidad activa', value: `${stats.activeBarbers} / ${stats.activeChairs}`, hint: `${stats.activeServices} servicios activos` },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F3EF]">
            Resumen operativo
          </h1>
          <p className="mt-1 text-sm text-[#9A98A3]">
            Control central de agenda, facturación estimada y actividad reciente en {studio.name}.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#F4F3EF] border border-[#2F2F3A] hover:border-[#C8A97E]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Ver calendario</span>
          </button>
          <button
            type="button"
            onClick={onOpenNewAppointment}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nueva cita</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-[#272730]">
        {kpis.map((item) => (
          <div
            key={item.label}
            className="bg-[#151519] border-r border-b border-[#272730] p-5"
          >
            <div className="text-xs text-[#9A98A3]">{item.label}</div>
            <div className="mt-2 font-mono text-2xl font-medium text-[#F4F3EF] tabular-nums">
              {item.value}
            </div>
            <div className="mt-1 text-xs text-[#7D7B88]">{item.hint}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Next Appointments */}
        <section className="xl:col-span-7 bg-[#151519] border border-[#272730]">
          <div className="px-5 py-4 border-b border-[#272730] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F4F3EF]">Próximas citas</h2>
            <button
              type="button"
              onClick={() => onNavigate('agenda')}
              className="inline-flex items-center gap-1 text-xs text-[#C8A97E] hover:underline cursor-pointer"
            >
              <span>Abrir panel de citas</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {stats.nextAppointments.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#9A98A3]">
              No hay citas próximas programadas.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#272730] text-[#9A98A3]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Fecha / Hora</th>
                    <th className="px-3 py-3 font-medium">Cliente</th>
                    <th className="px-3 py-3 font-medium">Servicio</th>
                    <th className="px-3 py-3 font-medium">Peluquero</th>
                    <th className="px-5 py-3 font-medium text-right">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#272730]">
                  {stats.nextAppointments.map((apt) => {
                    const meta = STATUS_META[apt.status];
                    return (
                      <tr key={apt.id} className="hover:bg-[#1B1B21] transition-colors">
                        <td className="px-5 py-3 font-mono tabular-nums text-[#F4F3EF] whitespace-nowrap">
                          {apt.date} · {apt.startTime}
                        </td>
                        <td className="px-3 py-3 text-[#F4F3EF] whitespace-nowrap">
                          {apt.clientFirstName} {apt.clientLastName}
                        </td>
                        <td className="px-3 py-3 text-[#A9A7B2] whitespace-nowrap">
                          {apt.serviceSnapshot.name} ·{' '}
                          <span className="font-mono tabular-nums">
                            {formatDuration(apt.serviceSnapshot.durationMinutes)}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-[#A9A7B2] whitespace-nowrap">
                          {apt.barberName}
                        </td>
                        <td className={`px-5 py-3 text-right whitespace-nowrap ${meta.text}`}>
                          {meta.label}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Top Services & Barber Load */}
        <div className="xl:col-span-5 space-y-6">
          <section className="bg-[#151519] border border-[#272730] p-5">
            <h2 className="text-sm font-semibold text-[#F4F3EF] mb-4">Servicios más solicitados</h2>
            {stats.topServices.length === 0 ? (
              <p className="text-xs text-[#9A98A3]">Sin datos todavía.</p>
            ) : (
              <div className="space-y-3">
                {stats.topServices.map((srv) => {
                  const maxCount = Math.max(1, stats.topServices[0].count);
                  const pct = Math.round((srv.count / maxCount) * 100);
                  return (
                    <div key={srv.name} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#F4F3EF]">{srv.name}</span>
                        <span className="font-mono tabular-nums text-[#9A98A3]">
                          {srv.count} · {formatCurrency(srv.revenueCents, studio.currencySymbol)}
                        </span>
                      </div>
                      <div className="h-1.5 bg-[#0E0E10] overflow-hidden">
                        <div
                          className="h-full bg-[#C8A97E]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {isSuperAdmin && (
            <section className="bg-[#151519] border border-[#272730] p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-[#F4F3EF]">Actividad reciente</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('audit')}
                  className="text-xs text-[#C8A97E] hover:underline cursor-pointer"
                >
                  Ver todo
                </button>
              </div>
              <div className="space-y-3">
                {stats.recentAudit.slice(0, 5).map((entry) => (
                  <div
                    key={entry.id}
                    className="pb-3 border-b border-[#272730] last:border-b-0 last:pb-0 text-xs"
                  >
                    <div className="text-[#F4F3EF] leading-snug">{entry.summary}</div>
                    <div className="mt-1 text-[#7D7B88] font-mono tabular-nums">
                      {entry.actorName} · {new Date(entry.timestamp).toLocaleString('es-ES')}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
