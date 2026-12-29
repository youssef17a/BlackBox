import { useEffect, useState } from 'react';
import { Clock, ImagePlus, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import type {
  Barber,
  BarberTranslation,
  Chair,
  Holiday,
  ScheduleDay,
  StudioSettings,
  TranslationLocale,
} from '../../types.ts';
import { apiFetch, uploadImageFile } from '../../lib/api.ts';
import { DAY_NAMES_ES, DAY_ORDER, formatDayShiftsSummary } from '../../lib/format.ts';
import { ShiftScheduleEditor } from './ShiftScheduleEditor.tsx';
import { TranslationsEditor } from './TranslationsEditor.tsx';

interface AdminTeamProps {
  studio: StudioSettings;
  barbers: Barber[];
  chairs: Chair[];
  holidays: Holiday[];
  initialSubTab?: 'barbers' | 'chairs' | 'schedule' | 'holidays';
  onRefresh: () => Promise<void>;
}

export function AdminTeam({
  studio,
  barbers,
  chairs,
  holidays,
  initialSubTab = 'barbers',
  onRefresh,
}: AdminTeamProps) {
  const [subTab, setSubTab] = useState<'barbers' | 'chairs' | 'schedule' | 'holidays'>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const [editingBarber, setEditingBarber] = useState<Barber | null>(null);
  const [barberModalOpen, setBarberModalOpen] = useState(false);

  const [chairCode, setChairCode] = useState('');
  const [chairName, setChairName] = useState('');
  const [chairDesc, setChairDesc] = useState('');
  const [studioSchedule, setStudioSchedule] = useState<ScheduleDay[]>(studio.schedule);
  const [savingSchedule, setSavingSchedule] = useState(false);

  useEffect(() => {
    setStudioSchedule(studio.schedule);
  }, [studio.schedule]);

  const [holStart, setHolStart] = useState('');
  const [holEnd, setHolEnd] = useState('');
  const [holLabel, setHolLabel] = useState('');
  const [holScope, setHolScope] = useState<'studio' | 'barber'>('studio');
  const [holBarberId, setHolBarberId] = useState(barbers[0]?.id || '');

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function handleAddChair(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch('/api/admin/chairs', {
        method: 'POST',
        body: JSON.stringify({
          code: chairCode,
          name: chairName,
          description: chairDesc,
          active: true,
          sortOrder: chairs.length + 1,
        }),
      });
      setChairCode('');
      setChairName('');
      setChairDesc('');
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Silla añadida correctamente.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Error creando silla.' });
    }
  }

  async function handleDeleteChair(id: string) {
    if (!confirm('¿Eliminar esta silla del estudio?')) return;
    try {
      await apiFetch(`/api/admin/chairs/${id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Error eliminando silla.' });
    }
  }

  async function handleDeleteBarber(id: string) {
    if (!confirm('¿Eliminar este peluquero?')) return;
    try {
      await apiFetch(`/api/admin/barbers/${id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Error eliminando peluquero.' });
    }
  }

  async function handleSaveStudioSchedule() {
    setSavingSchedule(true);
    setFeedback(null);
    try {
      await apiFetch('/api/admin/studio', {
        method: 'PUT',
        body: JSON.stringify({ ...studio, schedule: studioSchedule }),
      });
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Horario general actualizado correctamente.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Error guardando horario.' });
    } finally {
      setSavingSchedule(false);
    }
  }

  async function handleAddHoliday(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch('/api/admin/holidays', {
        method: 'POST',
        body: JSON.stringify({
          startDate: holStart,
          endDate: holEnd || holStart,
          label: holLabel,
          scope: holScope,
          barberId: holScope === 'barber' ? holBarberId : null,
        }),
      });
      setHolStart('');
      setHolEnd('');
      setHolLabel('');
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Festivo o vacaciones registradas.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Error guardando fecha.' });
    }
  }

  async function handleDeleteHoliday(id: string) {
    try {
      await apiFetch(`/api/admin/holidays/${id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Error eliminando fecha.' });
    }
  }


  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F3EF]">
            Equipo, sillas y horarios
          </h1>
          <p className="mt-1 text-sm text-[#9A98A3]">
            Asigna cada peluquero a su estación y gestiona jornadas, festivos y vacaciones.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#151519] border border-[#272730]">
          {[
            { id: 'barbers', label: `Peluqueros (${barbers.length})` },
            { id: 'chairs', label: `Sillas (${chairs.length})` },
            { id: 'schedule', label: 'Horario general' },
            { id: 'holidays', label: `Festivos (${holidays.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as typeof subTab)}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === tab.id ? 'bg-[#C8A97E] text-[#0E0E10]' : 'text-[#A9A7B2] hover:text-[#F4F3EF]'
              }`}
            >
              {tab.label}
            </button>
          ))}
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

      {subTab === 'barbers' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setEditingBarber(null);
                setBarberModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo peluquero</span>
            </button>
          </div>
          <div className="bg-[#151519] border border-[#272730] divide-y divide-[#272730]">
            {barbers.map((barber) => {
              const chair = chairs.find((c) => c.id === barber.chairId);
              return (
                <div
                  key={barber.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-[#0E0E10] border border-[#272730] flex items-center justify-center font-display text-lg text-[#C8A97E] overflow-hidden shrink-0">
                      {barber.avatarUrl ? (
                        <img src={barber.avatarUrl} alt={barber.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      ) : (
                        barber.name.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-[#F4F3EF]">
                        {barber.name}{' '}
                        <span
                          className={`ml-2 text-xs font-normal ${
                            barber.active ? 'text-[#7DD3A2]' : 'text-[#F09A9A]'
                          }`}
                        >
                          {barber.active ? 'Activo' : 'Inactivo'}
                        </span>
                      </div>
                      <div className="text-xs text-[#9A98A3] mt-0.5">
                        {barber.specialty} · {chair ? chair.name : 'Sin silla fija'} ·{' '}
                        {barber.useCustomSchedule ? 'Horario individual' : 'Horario general'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBarber(barber);
                        setBarberModalOpen(true);
                      }}
                      className="p-2 text-[#A9A7B2] hover:text-[#F4F3EF] cursor-pointer"
                      title="Editar peluquero"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBarber(barber.id)}
                      className="p-2 text-[#9A98A3] hover:text-[#F09A9A] cursor-pointer"
                      title="Eliminar peluquero"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subTab === 'chairs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[#151519] border border-[#272730] p-5">
            <h2 className="text-sm font-semibold text-[#F4F3EF] mb-4">Añadir silla</h2>
            <form onSubmit={handleAddChair} className="space-y-3">
              <input
                required
                placeholder="Código (ej. S-05)"
                value={chairCode}
                onChange={(e) => setChairCode(e.target.value)}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF] font-mono"
              />
              <input
                required
                placeholder="Nombre (ej. Silla 05 · VIP)"
                value={chairName}
                onChange={(e) => setChairName(e.target.value)}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
              />
              <textarea
                rows={2}
                placeholder="Descripción de la estación"
                value={chairDesc}
                onChange={(e) => setChairDesc(e.target.value)}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer"
              >
                Añadir silla
              </button>
            </form>
          </div>
          <div className="lg:col-span-7 bg-[#151519] border border-[#272730] divide-y divide-[#272730]">
            {chairs.map((c) => {
              const assigned = barbers.filter((b) => b.chairId === c.id).map((b) => b.name);
              return (
                <div key={c.id} className="p-5 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-[#F4F3EF]">
                      <span className="font-mono text-[#C8A97E] mr-2">{c.code}</span>
                      {c.name}
                    </div>
                    <div className="text-xs text-[#9A98A3] mt-0.5">
                      {c.description || 'Estación operativa'} ·{' '}
                      {assigned.length > 0 ? `Asignada a: ${assigned.join(', ')}` : 'Libre para rotación'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteChair(c.id)}
                    className="p-1.5 text-[#9A98A3] hover:text-[#F09A9A] cursor-pointer"
                    title="Eliminar silla"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subTab === 'schedule' && (
        <div className="space-y-6">
          <div className="bg-[#151519] border border-[#272730] p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#272730] pb-3">
              <Clock className="w-4 h-4 text-[#C8A97E]" />
              <div>
                <h2 className="text-sm font-semibold text-[#F4F3EF]">Horario general del local</h2>
                <p className="text-xs text-[#9A98A3]">
                  Configura uno o varios turnos por día. El descanso se calcula automáticamente entre turnos consecutivos.
                </p>
              </div>
            </div>
            <ShiftScheduleEditor schedule={studioSchedule} onChange={setStudioSchedule} />
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                disabled={savingSchedule}
                onClick={handleSaveStudioSchedule}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer"
              >
                {savingSchedule && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Guardar horario del local</span>
              </button>
            </div>
          </div>

          {/* Individual barber schedules overview */}
          <div className="bg-[#151519] border border-[#272730] p-6 space-y-4">
            <div className="border-b border-[#272730] pb-3">
              <h2 className="text-sm font-semibold text-[#F4F3EF]">Horario de cada peluquero</h2>
              <p className="text-xs text-[#9A98A3] mt-0.5">
                Cada peluquero puede seguir el horario general del local o tener un horario propio con sus descansos.
              </p>
            </div>
            <div className="divide-y divide-[#272730]">
              {barbers.map((b) => {
                const effSchedule = b.useCustomSchedule && b.schedule?.length === 7 ? b.schedule : studio.schedule;
                const openDaysSummary = DAY_ORDER.map((dow) => {
                  const d = effSchedule.find((x) => x.dayOfWeek === dow);
                  if (!d || !d.enabled) return null;
                  return `${DAY_NAMES_ES[dow].slice(0, 3)} ${formatDayShiftsSummary(d)}`;
                })
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <div
                    key={b.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#F4F3EF] flex flex-wrap items-center gap-2">
                        <span>{b.name}</span>
                        <span
                          className={`text-[10px] px-2 py-0.5 border border-[#272730] ${
                            b.useCustomSchedule ? 'text-[#C8A97E]' : 'text-[#9A98A3]'
                          }`}
                        >
                          {b.useCustomSchedule ? 'Horario propio' : 'Horario del local'}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] font-mono text-[#9A98A3] tabular-nums">
                        {openDaysSummary || 'Sin días laborables'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBarber(b);
                        setBarberModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[#2F2F3A] text-[#D0CED7] hover:text-[#F4F3EF] hover:border-[#C8A97E]/60 cursor-pointer shrink-0"
                    >
                      <Pencil className="w-3.5 h-3.5 text-[#C8A97E]" />
                      <span>Editar horario</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {subTab === 'holidays' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[#151519] border border-[#272730] p-5">
            <h2 className="text-sm font-semibold text-[#F4F3EF] mb-4">Registrar festivo o vacaciones</h2>
            <form onSubmit={handleAddHoliday} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#9A98A3] mb-1">Desde</label>
                  <input
                    type="date"
                    required
                    value={holStart}
                    onChange={(e) => {
                      setHolStart(e.target.value);
                      if (!holEnd) setHolEnd(e.target.value);
                    }}
                    className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-xs text-[#F4F3EF] [color-scheme:dark]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9A98A3] mb-1">Hasta</label>
                  <input
                    type="date"
                    required
                    value={holEnd}
                    onChange={(e) => setHolEnd(e.target.value)}
                    className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-xs text-[#F4F3EF] [color-scheme:dark]"
                  />
                </div>
              </div>
              <input
                required
                placeholder="Motivo (ej. Festivo local, Vacaciones Mateo)"
                value={holLabel}
                onChange={(e) => setHolLabel(e.target.value)}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
              />
              <select
                value={holScope}
                onChange={(e) => setHolScope(e.target.value as 'studio' | 'barber')}
                className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
              >
                <option value="studio">Cierre completo del estudio</option>
                <option value="barber">Ausencia / vacaciones de un peluquero</option>
              </select>
              {holScope === 'barber' && (
                <select
                  value={holBarberId}
                  onChange={(e) => setHolBarberId(e.target.value)}
                  className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]"
                >
                  {barbers.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer"
              >
                Añadir bloqueo de fecha
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-[#151519] border border-[#272730] divide-y divide-[#272730]">
            {holidays.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#9A98A3]">
                No hay festivos ni vacaciones registradas.
              </div>
            ) : (
              holidays.map((h) => {
                const barberName =
                  h.scope === 'barber'
                    ? barbers.find((b) => b.id === h.barberId)?.name || 'Peluquero'
                    : 'Todo el estudio';
                return (
                  <div key={h.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-[#F4F3EF]">{h.label}</div>
                      <div className="text-xs text-[#9A98A3] font-mono tabular-nums mt-0.5">
                        {h.startDate}
                        {h.endDate !== h.startDate ? ` → ${h.endDate}` : ''} · {barberName}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteHoliday(h.id)}
                      className="p-1.5 text-[#9A98A3] hover:text-[#F09A9A] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {barberModalOpen && (
        <BarberModal
          barber={editingBarber}
          chairs={chairs}
          studioSchedule={studio.schedule}
          defaultOrder={barbers.length + 1}
          onClose={() => {
            setBarberModalOpen(false);
            setEditingBarber(null);
          }}
          onSaved={async () => {
            setBarberModalOpen(false);
            setEditingBarber(null);
            await onRefresh();
          }}
        />
      )}
    </div>
  );
}

function BarberModal({
  barber,
  chairs,
  studioSchedule,
  defaultOrder,
  onClose,
  onSaved,
}: {
  barber: Barber | null;
  chairs: Chair[];
  studioSchedule: ScheduleDay[];
  defaultOrder: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(barber?.name || '');
  const [specialty, setSpecialty] = useState(barber?.specialty || '');
  const [bio, setBio] = useState(barber?.bio || '');
  const [phone, setPhone] = useState(barber?.phone || '');
  const [email, setEmail] = useState(barber?.email || '');
  const [avatarUrl, setAvatarUrl] = useState(barber?.avatarUrl || '');
  const [chairId, setChairId] = useState(barber?.chairId || '');
  const [active, setActive] = useState(barber?.active ?? true);
  const [useCustomSchedule, setUseCustomSchedule] = useState(barber?.useCustomSchedule ?? false);
  const [schedule, setSchedule] = useState<ScheduleDay[]>(
    barber?.schedule?.length === 7 ? barber.schedule : studioSchedule.map((d) => ({ ...d })),
  );
  const [translations, setTranslations] = useState<
    Partial<Record<TranslationLocale, BarberTranslation>>
  >(barber?.translations || {});
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadImageFile(file, 'barber');
      setAvatarUrl(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error subiendo foto.');
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        name,
        specialty,
        bio,
        phone,
        email,
        avatarUrl,
        chairId: chairId || null,
        active,
        sortOrder: barber?.sortOrder ?? defaultOrder,
        useCustomSchedule,
        schedule,
        translations,
      };
      if (barber) {
        await apiFetch(`/api/admin/barbers/${barber.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/admin/barbers', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error guardando peluquero.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-[#151519] border border-[#2F2F3A] my-auto max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-[#272730] flex items-center justify-between shrink-0">
          <h3 className="font-display text-2xl font-semibold text-[#F4F3EF]">
            {barber ? `Editar: ${barber.name}` : 'Nuevo peluquero'}
          </h3>
          <button type="button" onClick={onClose} className="text-[#9A98A3] hover:text-[#F4F3EF] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 border border-[#DC2626]/45 bg-[#DC2626]/10 text-xs text-[#F09A9A]">
              {error}
            </div>
          )}

          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-[#0E0E10] border border-[#272730] flex items-center justify-center overflow-hidden text-[#C8A97E] font-display text-xl">
              {avatarUrl ? (
                <img src={avatarUrl} alt={name} className="w-full h-full object-cover" />
              ) : (
                (name || 'BB').slice(0, 2).toUpperCase()
              )}
            </div>
            <label className="inline-flex items-center gap-2 px-3 py-2 text-xs border border-[#2F2F3A] hover:border-[#C8A97E]/60 cursor-pointer">
              {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
              <span>Subir foto</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required placeholder="Nombre completo" value={name} onChange={(e) => setName(e.target.value)} className="bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]" />
            <input placeholder="Especialidad" value={specialty} onChange={(e) => setSpecialty(e.target.value)} className="bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]" />
            <input placeholder="Teléfono" value={phone} onChange={(e) => setPhone(e.target.value)} className="bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]" />
            <input type="email" placeholder="Correo" value={email} onChange={(e) => setEmail(e.target.value)} className="bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]" />
          </div>

          <textarea rows={2} placeholder="Biografía breve" value={bio} onChange={(e) => setBio(e.target.value)} className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]" />

          <TranslationsEditor
            title="Traducciones del perfil (CA, EN, FR, IT, DE, AR)"
            value={translations}
            onChange={setTranslations}
            fields={[
              { key: 'specialty', label: 'Especialidad' },
              { key: 'bio', label: 'Biografía breve', multiline: true, rows: 2 },
            ]}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9A98A3] mb-1">Silla asignada</label>
              <select value={chairId} onChange={(e) => setChairId(e.target.value)} className="w-full bg-[#0E0E10] border border-[#2F2F3A] px-3 py-2 text-sm text-[#F4F3EF]">
                <option value="">Sin silla fija</option>
                {chairs.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="flex items-end pb-2 gap-5">
              <label className="flex items-center gap-2 text-xs text-[#F4F3EF] cursor-pointer">
                <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="accent-[#C8A97E]" />
                <span>Activo</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-[#F4F3EF] cursor-pointer">
                <input type="checkbox" checked={useCustomSchedule} onChange={(e) => setUseCustomSchedule(e.target.checked)} className="accent-[#C8A97E]" />
                <span>Horario propio</span>
              </label>
            </div>
          </div>

          {useCustomSchedule && (
            <div className="border-t border-[#272730] pt-3 space-y-2.5">
              <div>
                <div className="text-xs text-[#C8A97E] font-medium">
                  Turnos individuales de {name || 'este peluquero'}
                </div>
                <p className="text-[11px] text-[#9A98A3] mt-0.5">
                  Añade uno o varios turnos por día; el descanso se calcula automáticamente entre ellos.
                </p>
              </div>
              <ShiftScheduleEditor schedule={schedule} onChange={setSchedule} compact />
            </div>
          )}

          <div className="pt-3 border-t border-[#272730] flex justify-end gap-3">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs text-[#A9A7B2] cursor-pointer">Cancelar</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-[#0E0E10] bg-[#C8A97E] hover:bg-[#D6BC96] cursor-pointer">
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Guardar peluquero</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
