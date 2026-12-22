import { useMemo, useState } from 'react';
import { History, Loader2, Search, X } from 'lucide-react';
import type { Appointment, Client, StudioSettings } from '../../types.ts';
import { apiFetch } from '../../lib/api.ts';
import { formatCurrency, formatDuration, STATUS_META } from '../../lib/format.ts';

interface ClientWithSummary extends Client {
  totalAppointments?: number;
  cancelledCount?: number;
  lastVisitDate?: string | null;
}

interface AdminClientsProps {
  studio: StudioSettings;
  clients: ClientWithSummary[];
}

interface ClientHistoryResponse {
  client: Client;
  upcoming: Appointment[];
  past: Appointment[];
  cancelled: Appointment[];
}

export function AdminClients({ studio, clients }: AdminClientsProps) {
  const [query, setQuery] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [history, setHistory] = useState<ClientHistoryResponse | null>(null);
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) =>
      `${c.firstName} ${c.lastName} ${c.email} ${c.phone}`.toLowerCase().includes(q),
    );
  }, [clients, query]);

  async function openHistory(clientId: string) {
    setLoadingHistory(true);
    setError('');
    try {
      const res = await apiFetch<ClientHistoryResponse>(`/api/admin/clients/${clientId}/history`);
      setHistory(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el historial.');
    } finally {
      setLoadingHistory(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F3EF]">
            Clientes e historial
          </h1>
          <p className="mt-1 text-sm text-[#9A98A3]">
            Cada reserva conserva los datos originales de servicio, precio y duración del momento de la cita.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#7D7B88] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nombre, correo o teléfono"
            className="w-full bg-[#151519] border border-[#272730] pl-9 pr-3 py-2 text-xs text-[#F4F3EF] focus:outline-none focus:border-[#C8A97E]"
          />
        </div>
      </div>

      {error && (
        <div className="p-3 border border-[#DC2626]/45 bg-[#DC2626]/10 text-xs text-[#F09A9A]">
          {error}
        </div>
      )}

      <div className="bg-[#151519] border border-[#272730] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#272730] text-[#9A98A3]">
            <tr>
              <th className="px-5 py-3 font-medium">Cliente</th>
              <th className="px-3 py-3 font-medium">Teléfono</th>
              <th className="px-3 py-3 font-medium">Correo</th>
              <th className="px-3 py-3 font-medium text-right">Citas</th>
              <th className="px-3 py-3 font-medium text-right">Cancelaciones</th>
              <th className="px-3 py-3 font-medium">Última visita</th>
              <th className="px-5 py-3 font-medium text-right">Historial</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#272730]">
            {filtered.map((c) => (
              <tr key={c.id} className="hover:bg-[#1B1B21] transition-colors">
                <td className="px-5 py-3.5 text-sm font-medium text-[#F4F3EF] whitespace-nowrap">
                  {c.firstName} {c.lastName}
                </td>
                <td className="px-3 py-3.5 font-mono tabular-nums text-[#A9A7B2] whitespace-nowrap">
                  {c.phone}
                </td>
                <td className="px-3 py-3.5 text-[#A9A7B2] whitespace-nowrap">{c.email}</td>
                <td className="px-3 py-3.5 text-right font-mono tabular-nums text-[#F4F3EF]">
                  {c.totalAppointments ?? 0}
                </td>
                <td className="px-3 py-3.5 text-right font-mono tabular-nums text-[#F09A9A]">
                  {c.cancelledCount ?? 0}
                </td>
                <td className="px-3 py-3.5 font-mono tabular-nums text-[#9A98A3] whitespace-nowrap">
                  {c.lastVisitDate || '—'}
                </td>
                <td className="px-5 py-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => openHistory(c.id)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#C8A97E] hover:underline cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>Ver ficha</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {loadingHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
          <Loader2 className="w-6 h-6 animate-spin text-[#C8A97E]" />
        </div>
      )}

      {history && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/75">
          <div className="w-full max-w-xl h-full bg-[#151519] border-l border-[#2F2F3A] flex flex-col">
            <div className="px-6 py-5 border-b border-[#272730] flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#F4F3EF]">
                  {history.client.firstName} {history.client.lastName}
                </h2>
                <p className="text-xs text-[#9A98A3] mt-0.5 font-mono">
                  {history.client.phone} · {history.client.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistory(null)}
                className="text-[#9A98A3] hover:text-[#F4F3EF] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 space-y-6">
              {history.client.notes && (
                <div className="p-4 bg-[#0E0E10] border border-[#272730] text-xs text-[#A9A7B2]">
                  <span className="text-[#C8A97E] font-medium block mb-1">Notas de ficha</span>
                  {history.client.notes}
                </div>
              )}

              {[
                { title: 'Próximas citas', items: history.upcoming },
                { title: 'Citas anteriores', items: history.past },
                { title: 'Historial de cancelaciones', items: history.cancelled },
              ].map((section) => (
                <div key={section.title} className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-[#F4F3EF]">
                    {section.title} ({section.items.length})
                  </h3>
                  {section.items.length === 0 ? (
                    <p className="text-xs text-[#6D6B77] py-2">Sin registros.</p>
                  ) : (
                    <div className="border-t border-[#272730] divide-y divide-[#272730]">
                      {section.items.map((apt) => {
                        const meta = STATUS_META[apt.status];
                        return (
                          <div key={apt.id} className="py-3 text-xs space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-mono tabular-nums text-[#F4F3EF]">
                                {apt.date} · {apt.startTime} · {apt.code}
                              </span>
                              <span className={meta.text}>{meta.label}</span>
                            </div>
                            <div className="text-[#A9A7B2]">
                              {apt.serviceSnapshot.name} · {apt.barberName}
                            </div>
                            <div className="font-mono tabular-nums text-[#7D7B88]">
                              {formatCurrency(apt.serviceSnapshot.priceCents, studio.currencySymbol)} ·{' '}
                              {formatDuration(apt.serviceSnapshot.durationMinutes)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
