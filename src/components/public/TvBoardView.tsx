import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Maximize2, Minimize2, WifiOff } from 'lucide-react';
import type { TvBarberColumn, TvBoardResponse, TvTimelineItem } from '../../types.ts';
import { BrandLogo } from '../ui/BrandLogo.tsx';

interface TvBoardViewProps {
  token: string;
}

function formatDurationHuman(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

function formatSpanishDateLong(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
  try {
    const formatted = dt.toLocaleDateString('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  } catch {
    return dateStr;
  }
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function getGridColsClass(count: number): string {
  if (count <= 1) return 'grid-cols-1 max-w-3xl mx-auto w-full';
  if (count === 2) return 'grid-cols-1 md:grid-cols-2';
  if (count === 3) return 'grid-cols-1 md:grid-cols-3';
  if (count === 4) return 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4';
  return 'grid-cols-1 md:grid-cols-3 xl:grid-cols-5';
}

function BarberAvatar({ barber }: { barber: TvBarberColumn }) {
  if (barber.avatarUrl) {
    return (
      <img
        src={barber.avatarUrl}
        alt={barber.name}
        className="w-12 h-12 rounded-full object-cover object-top border border-[#353542] shrink-0"
      />
    );
  }
  return (
    <div className="w-12 h-12 rounded-full bg-[#22222A] border border-[#353542] text-[#C8A97E] font-semibold text-base flex items-center justify-center shrink-0">
      {getInitials(barber.name)}
    </div>
  );
}

function TimelineRow({ item, nowMinutes }: { item: TvTimelineItem; nowMinutes: number }) {
  if (item.kind === 'break') {
    return (
      <div className="flex items-center justify-between px-3 py-1.5 text-xs text-[#7D7B88] border-y border-dashed border-[#272730]">
        <span className="font-mono tabular-nums">
          {item.startTime} – {item.endTime}
        </span>
        <span className="uppercase tracking-[0.14em] text-[10px]">Descanso</span>
      </div>
    );
  }

  if (item.kind === 'free') {
    return (
      <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-l-2 border-emerald-400 bg-emerald-500/[0.08]">
        <div className="min-w-0">
          <div className="font-mono text-sm xl:text-base font-semibold text-emerald-300 tabular-nums leading-tight">
            {item.startTime} – {item.endTime}
          </div>
          <div className="text-xs font-medium uppercase tracking-[0.12em] text-emerald-400/90 mt-0.5">
            Hueco libre
          </div>
        </div>
        <div className="text-right font-mono text-xs xl:text-sm font-semibold text-emerald-300 tabular-nums shrink-0">
          {formatDurationHuman(item.durationMinutes)}
        </div>
      </div>
    );
  }

  const minsUntil = Math.max(0, item.startMinutes - nowMinutes);
  const soon = minsUntil > 0 && minsUntil <= 20;

  return (
    <div
      className={`flex items-center justify-between gap-3 px-3 py-2.5 border-l-2 ${
        soon ? 'border-[#C8A97E] bg-[#C8A97E]/[0.07]' : 'border-[#353542] bg-[#18181E]'
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm xl:text-base font-semibold text-[#F4F3EF] tabular-nums">
            {item.startTime}
          </span>
          <span className="text-xs text-[#6F6D78] font-mono tabular-nums">– {item.endTime}</span>
          {item.status === 'pending' && (
            <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B] shrink-0" title="Pendiente" />
          )}
        </div>
        <div className="text-base xl:text-lg font-medium text-[#F4F3EF] truncate leading-snug mt-0.5">
          {item.label}
        </div>
        <div className="text-xs text-[#A9A7B2] truncate">{item.serviceName}</div>
      </div>
      {soon && (
        <div className="text-right font-mono text-xs font-semibold text-[#C8A97E] tabular-nums shrink-0">
          en {minsUntil}m
        </div>
      )}
    </div>
  );
}

export function TvBoardView({ token }: TvBoardViewProps) {
  const [board, setBoard] = useState<TvBoardResponse | null>(null);
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const timerRef = useRef<number | null>(null);

  const loadBoard = useCallback(async () => {
    if (!token) {
      setError('Falta el enlace de acceso de la pantalla TV.');
      return;
    }
    try {
      const res = await fetch(`/api/tv/board?k=${encodeURIComponent(token)}`, {
        cache: 'no-store',
      });
      if (res.status === 403 || res.status === 401) {
        const body = await res.json().catch(() => ({}));
        setError(body?.error || 'Enlace de pantalla TV no válido o desactivado.');
        setBoard(null);
        return;
      }
      if (!res.ok) {
        throw new Error('No se pudo actualizar el tablero.');
      }
      const data = (await res.json()) as TvBoardResponse;
      setBoard(data);
      setError('');
      setOffline(false);
    } catch {
      // Keep displaying last known schedule so transient Wi-Fi blips never blank the TV
      setOffline(true);
    }
  }, [token]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  // Periodic polling using server-configured interval
  useEffect(() => {
    if (error) return;
    const ms = Math.max(10, board?.refreshSeconds || 20) * 1000;
    timerRef.current = window.setInterval(() => {
      loadBoard();
    }, ms);
    const onVisible = () => {
      if (document.visibilityState === 'visible') loadBoard();
    };
    window.addEventListener('visibilitychange', onVisible);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      window.removeEventListener('visibilitychange', onVisible);
    };
  }, [board?.refreshSeconds, error, loadBoard]);

  // Live clock tick
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Keep screen awake on compatible TV/kiosk browsers
  useEffect(() => {
    let sentinel: { release?: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release?: () => Promise<void> }> };
    };
    if (nav.wakeLock?.request) {
      nav.wakeLock
        .request('screen')
        .then((s) => {
          sentinel = s;
        })
        .catch(() => {});
    }
    return () => {
      sentinel?.release?.().catch(() => {});
    };
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Ignore if blocked by TV browser
    }
  }

  const clockHm = now.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const clockSec = now.toLocaleTimeString('es-ES', { second: '2-digit' }).padStart(2, '0');
  const nowMinutesLocal = now.getHours() * 60 + now.getMinutes();

  const workingBarbers = useMemo(
    () => (board?.barbers || []).filter((b) => b.workingToday),
    [board],
  );
  const offBarbers = useMemo(
    () => (board?.barbers || []).filter((b) => !b.workingToday),
    [board],
  );

  if (error) {
    return (
      <div className="h-screen w-screen bg-[#0E0E10] text-[#F4F3EF] flex flex-col items-center justify-center px-8 text-center gap-4">
        <BrandLogo name="BlackBox Studio" size="md" />
        <p className="text-lg text-[#F09A9A] max-w-md">{error}</p>
        <p className="text-xs text-[#9A98A3] max-w-md">
          Genera o copia el enlace correcto desde el panel de administración en{' '}
          <strong className="text-[#F4F3EF]">Pantalla TV</strong>.
        </p>
      </div>
    );
  }

  if (!board) {
    return (
      <div className="h-screen w-screen bg-[#0E0E10] text-[#F4F3EF] flex flex-col items-center justify-center gap-4">
        <BrandLogo name="BlackBox Studio" size="md" />
        <div className="text-sm text-[#9A98A3]">Cargando pantalla en directo…</div>
      </div>
    );
  }

  const displayNowMinutes = nowMinutesLocal;
  const maxVisibleRows = workingBarbers.length >= 4 ? 7 : 8;

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#0E0E10] text-[#F4F3EF] flex flex-col select-none">
      {/* Top Bar */}
      <header className="shrink-0 h-[76px] xl:h-[84px] px-6 xl:px-8 border-b border-[#272730] bg-[#121216] flex items-center justify-between gap-6">
        <div className="flex items-center gap-5 min-w-0">
          <BrandLogo name={board.studio.name} logoUrl={board.studio.logoUrl} size="sm" />
          <div className="h-8 w-px bg-[#272730] hidden sm:block" />
          <div className="min-w-0 hidden sm:block">
            <div className="text-base xl:text-lg font-medium text-[#F4F3EF] truncate">
              {formatSpanishDateLong(board.date)}
            </div>
            {!board.closedToday && (
              <div className="flex items-center gap-4 text-xs text-[#A9A7B2] mt-0.5 tabular-nums">
                <span>
                  <strong className="text-[#F4F3EF]">{board.summary.remainingToday}</strong> próximas
                </span>
                <span>
                  <strong className="text-[#C8A97E]">{board.summary.busyNow}</strong> en silla
                </span>
                <span>
                  <strong className="text-emerald-400">{board.summary.freeGapsCount}</strong> huecos
                  libres
                </span>
                <span>
                  <strong className="text-[#9A98A3]">{board.summary.completedToday}</strong>/
                  {board.summary.totalToday} hechas
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-baseline gap-1 font-mono tabular-nums shrink-0">
          <span className="text-4xl xl:text-5xl font-bold tracking-tight text-[#F4F3EF] leading-none">
            {clockHm}
          </span>
          <span className="text-lg xl:text-xl text-[#C8A97E] font-medium leading-none">
            :{clockSec}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-h-0 p-4 xl:p-6 overflow-hidden flex flex-col">
        {board.closedToday ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-6 px-6">
            <div className="space-y-2">
              <div className="text-xs uppercase tracking-[0.26em] text-[#C8A97E]">
                {board.closedReason || 'Jornada cerrada'}
              </div>
              <h1 className="font-display text-4xl xl:text-6xl font-semibold text-[#F4F3EF]">
                Estudio cerrado hoy
              </h1>
            </div>

            {board.tomorrowPreview.length > 0 && (
              <div className="w-full max-w-4xl mt-2 border-t border-[#272730] pt-6">
                <div className="text-xs uppercase tracking-[0.2em] text-[#9A98A3] mb-4">
                  Primeras citas de mañana
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-left">
                  {board.tomorrowPreview.map((item, idx) => (
                    <div
                      key={`${item.startTime}-${idx}`}
                      className="bg-[#151519] border border-[#272730] px-4 py-3"
                    >
                      <div className="font-mono text-sm font-semibold text-[#C8A97E] tabular-nums">
                        {item.startTime} – {item.endTime}
                      </div>
                      <div className="text-base font-medium text-[#F4F3EF] truncate mt-0.5">
                        {item.clientLabel}
                      </div>
                      <div className="text-xs text-[#A9A7B2] truncate">
                        {item.serviceName} · {item.barberName}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className={`flex-1 min-h-0 grid gap-4 xl:gap-5 ${getGridColsClass(workingBarbers.length)}`}>
            {workingBarbers.map((barber) => {
              const current = barber.current;
              const progressPct =
                current && current.durationMinutes > 0
                  ? Math.max(
                      0,
                      Math.min(
                        100,
                        ((displayNowMinutes - current.startMinutes) / current.durationMinutes) * 100,
                      ),
                    )
                  : 0;
              const minsLeft = current ? Math.max(0, current.endMinutes - displayNowMinutes) : 0;
              const visibleItems = barber.items.slice(0, maxVisibleRows);
              const hiddenCount = Math.max(0, barber.items.length - visibleItems.length);

              return (
                <section
                  key={barber.id}
                  className="bg-[#141418] border border-[#272730] flex flex-col min-h-0 overflow-hidden"
                >
                  {/* Barber Column Header */}
                  <div className="shrink-0 px-4 py-3.5 border-b border-[#272730] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <BarberAvatar barber={barber} />
                      <div className="min-w-0">
                        <h2 className="text-lg xl:text-xl font-semibold text-[#F4F3EF] truncate leading-tight">
                          {barber.name}
                        </h2>
                        <div className="text-xs text-[#9A98A3] truncate mt-0.5">
                          {barber.chairName ? `${barber.chairName} · ` : ''}
                          {barber.completedCount}/{barber.todayCount} citas
                        </div>
                      </div>
                    </div>
                    <span
                      className={`w-3 h-3 rounded-full shrink-0 ${
                        barber.state === 'busy'
                          ? 'bg-[#C8A97E]'
                          : barber.state === 'free'
                            ? 'bg-emerald-400'
                            : 'bg-[#5A5866]'
                      }`}
                      title={
                        barber.state === 'busy'
                          ? 'En corte'
                          : barber.state === 'free'
                            ? 'Libre ahora'
                            : 'Fuera de turno'
                      }
                    />
                  </div>

                  {/* Current Status Card */}
                  <div className="shrink-0 px-4 pt-3 pb-2.5 border-b border-[#272730]">
                    {current ? (
                      <div className="bg-[#C8A97E]/[0.11] border border-[#C8A97E]/45 p-3 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C8A97E]">
                          <span>Ahora mismo</span>
                          <span className="font-mono tabular-nums">
                            {minsLeft > 0 ? `Quedan ${minsLeft} min` : 'Finalizando'}
                          </span>
                        </div>
                        <div className="text-xl xl:text-2xl font-bold text-[#F4F3EF] truncate leading-tight">
                          {current.label}
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs text-[#D7D5DF]">
                          <span className="truncate">{current.serviceName}</span>
                          <span className="font-mono tabular-nums shrink-0 text-[#C8A97E]">
                            {current.startTime}–{current.endTime}
                          </span>
                        </div>
                        <div className="h-1 w-full bg-[#272730] overflow-hidden mt-1.5">
                          <div
                            className="h-full bg-[#C8A97E] transition-all duration-1000"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>
                    ) : barber.state === 'free' ? (
                      <div className="bg-emerald-500/[0.09] border border-emerald-500/40 p-3 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-400">
                            Libre ahora
                          </div>
                          <div className="text-sm text-[#D7D5DF] mt-0.5">
                            {barber.nextAppointment
                              ? `Próxima cita: ${barber.nextAppointment.startTime}`
                              : 'Disponible el resto del turno'}
                          </div>
                        </div>
                        <Clock className="w-5 h-5 text-emerald-400 shrink-0" />
                      </div>
                    ) : barber.state === 'break' ? (
                      <div className="bg-[#1B1B22] border border-[#2F2F3A] p-3 text-sm text-[#9A98A3]">
                        En descanso
                      </div>
                    ) : (
                      <div className="bg-[#1B1B22] border border-[#2F2F3A] p-3 text-sm text-[#9A98A3]">
                        Turno finalizado
                      </div>
                    )}
                  </div>

                  {/* Upcoming Timeline */}
                  <div className="flex-1 min-h-0 px-4 py-3 flex flex-col gap-2 overflow-hidden">
                    {visibleItems.length === 0 ? (
                      <div className="flex-1 flex items-center justify-center text-sm text-[#6F6D78] text-center">
                        Sin más citas ni huecos pendientes hoy
                      </div>
                    ) : (
                      visibleItems.map((item) => (
                        <TimelineRow key={item.id} item={item} nowMinutes={displayNowMinutes} />
                      ))
                    )}
                    {hiddenCount > 0 && (
                      <div className="text-center text-xs text-[#9A98A3] pt-0.5 font-mono">
                        +{hiddenCount} más hoy
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>

      {/* Bottom Slim Strip */}
      <footer className="shrink-0 h-11 px-6 xl:px-8 border-t border-[#272730] bg-[#121216] flex items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-4 min-w-0 truncate">
          {board.summary.nextFreeOverall ? (
            <span className="truncate">
              <span className="text-[#9A98A3]">Próximo hueco libre:</span>{' '}
              <strong className="font-mono text-emerald-400 tabular-nums">
                {board.summary.nextFreeOverall.time} – {board.summary.nextFreeOverall.endTime}
              </strong>{' '}
              <span className="text-[#F4F3EF]">· {board.summary.nextFreeOverall.barberName}</span>{' '}
              <span className="text-[#9A98A3]">
                ({formatDurationHuman(board.summary.nextFreeOverall.durationMinutes)})
              </span>
            </span>
          ) : !board.closedToday ? (
            <span className="text-[#C8A97E]">Agenda completa por hoy</span>
          ) : (
            <span className="text-[#9A98A3]">{board.studio.website}</span>
          )}
          {offBarbers.length > 0 && !board.closedToday && (
            <span className="text-[#6F6D78] hidden lg:inline truncate">
              · Hoy no trabajan: {offBarbers.map((b) => b.name).join(', ')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {offline && (
            <span className="inline-flex items-center gap-1.5 text-amber-400">
              <WifiOff className="w-3.5 h-3.5" />
              <span>Sin conexión · últimos datos</span>
            </span>
          )}
          <span className="text-[#6F6D78] hidden sm:inline">{board.studio.name}</span>
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            className="p-1.5 text-[#9A98A3] hover:text-[#F4F3EF] cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </footer>
    </div>
  );
}
