import type { AdminRole, AppointmentStatus, ScheduleDay, Service, TimeShift } from '../types.ts';

export interface AutoBreak {
  start: string;
  end: string;
  minutes: number;
}

export function timeToMinutesSimple(time: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec((time || '').trim());
  if (!match) return -1;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return -1;
  return h * 60 + m;
}

export function minutesToTimeSimple(minutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, minutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function sanitizeShifts(rawShifts: TimeShift[]): TimeShift[] {
  const parsed = rawShifts
    .map((s) => ({
      start: (s.start || '').trim(),
      end: (s.end || '').trim(),
      startMin: timeToMinutesSimple(s.start),
      endMin: timeToMinutesSimple(s.end),
    }))
    .filter((s) => s.startMin >= 0 && s.endMin > s.startMin)
    .sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);

  // Merge overlapping shifts cleanly
  const merged: Array<{ startMin: number; endMin: number }> = [];
  for (const s of parsed) {
    const prev = merged[merged.length - 1];
    if (prev && s.startMin <= prev.endMin) {
      prev.endMin = Math.max(prev.endMin, s.endMin);
    } else {
      merged.push({ startMin: s.startMin, endMin: s.endMin });
    }
  }
  return merged.map((s) => ({
    start: minutesToTimeSimple(s.startMin),
    end: minutesToTimeSimple(s.endMin),
  }));
}

export function getEffectiveShifts(day: ScheduleDay): TimeShift[] {
  if (Array.isArray(day.shifts) && day.shifts.length > 0) {
    return sanitizeShifts(day.shifts);
  }
  const openMin = timeToMinutesSimple(day.openTime);
  const closeMin = timeToMinutesSimple(day.closeTime);
  if (openMin < 0 || closeMin <= openMin) return [];
  const bStart = timeToMinutesSimple(day.breakStart);
  const bEnd = timeToMinutesSimple(day.breakEnd);
  if (bStart > openMin && bEnd > bStart && bEnd < closeMin) {
    return [
      { start: minutesToTimeSimple(openMin), end: minutesToTimeSimple(bStart) },
      { start: minutesToTimeSimple(bEnd), end: minutesToTimeSimple(closeMin) },
    ];
  }
  return [{ start: minutesToTimeSimple(openMin), end: minutesToTimeSimple(closeMin) }];
}

export function getAutoBreaks(shifts: TimeShift[]): AutoBreak[] {
  const clean = sanitizeShifts(shifts);
  const breaks: AutoBreak[] = [];
  for (let i = 0; i < clean.length - 1; i++) {
    const endMin = timeToMinutesSimple(clean[i].end);
    const nextStartMin = timeToMinutesSimple(clean[i + 1].start);
    if (nextStartMin > endMin) {
      breaks.push({
        start: clean[i].end,
        end: clean[i + 1].start,
        minutes: nextStartMin - endMin,
      });
    }
  }
  return breaks;
}

export function getTotalWorkingMinutes(shifts: TimeShift[]): number {
  return sanitizeShifts(shifts).reduce(
    (sum, s) => sum + (timeToMinutesSimple(s.end) - timeToMinutesSimple(s.start)),
    0,
  );
}

export function syncScheduleDayFromShifts(day: ScheduleDay, shifts: TimeShift[]): ScheduleDay {
  const clean = sanitizeShifts(shifts);
  if (clean.length === 0) {
    return {
      ...day,
      shifts: [],
      openTime: day.openTime || '09:30',
      closeTime: day.closeTime || '20:00',
      breakStart: '',
      breakEnd: '',
    };
  }
  const breaks = getAutoBreaks(clean);
  return {
    ...day,
    shifts: clean,
    openTime: clean[0].start,
    closeTime: clean[clean.length - 1].end,
    breakStart: breaks[0]?.start || '',
    breakEnd: breaks[0]?.end || '',
  };
}

export function formatDayShiftsSummary(day: ScheduleDay): string {
  const shifts = getEffectiveShifts(day);
  if (shifts.length === 0) return `${day.openTime}–${day.closeTime}`;
  return shifts.map((s) => `${s.start}–${s.end}`).join(' · ');
}

export function buildTelHref(phone: string | undefined): string {
  const cleaned = (phone || '').trim().replace(/[^\d+]/g, '');
  if (!cleaned || cleaned.replace(/\D/g, '').length < 6) return '';
  return `tel:${cleaned}`;
}

export function buildWhatsAppHref(whatsapp: string | undefined, fallbackPhone?: string): string {
  const raw = (whatsapp || '').trim();
  if (/^https?:\/\/(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)\//i.test(raw)) {
    return raw;
  }
  const source = raw || (fallbackPhone || '').trim();
  const digits = source.replace(/\D/g, '');
  if (digits.length < 6) return '';
  return `https://wa.me/${digits}`;
}

export function buildInstagramHref(instagram: string | undefined): string {
  const raw = (instagram || '').trim();
  if (!raw) return '';
  if (/^https?:\/\/(www\.)?instagram\.com\//i.test(raw)) {
    return raw;
  }
  const handle = raw.replace(/^@+/, '').replace(/[^a-zA-Z0-9._]/g, '');
  if (!handle) return '';
  return `https://instagram.com/${handle}`;
}

export const DAY_NAMES_ES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

export const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function formatCurrency(cents: number, symbol = '€'): string {
  const value = (cents / 100).toFixed(2).replace('.', ',');
  return `${value} ${symbol}`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export function getPrimaryServiceImage(service: Service): string {
  if (!service.images || service.images.length === 0) return '';
  const primary = service.images.find((i) => i.isPrimary) || service.images[0];
  return primary?.url || '';
}

export function formatTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  dt.setUTCDate(dt.getUTCDate() + days);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function formatDateLongES(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatDateShortES(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const STATUS_META: Record<
  AppointmentStatus,
  { label: string; text: string; surface: string; border: string; dot: string }
> = {
  confirmed: {
    label: 'Confirmada',
    text: 'text-[#E3C99F]',
    surface: 'bg-[#C8A97E]/12',
    border: 'border-[#C8A97E]/45',
    dot: 'bg-[#C8A97E]',
  },
  pending: {
    label: 'Pendiente',
    text: 'text-[#E6C57B]',
    surface: 'bg-[#D97706]/12',
    border: 'border-[#D97706]/40',
    dot: 'bg-[#D97706]',
  },
  completed: {
    label: 'Finalizada',
    text: 'text-[#7DD3A2]',
    surface: 'bg-[#16A34A]/12',
    border: 'border-[#16A34A]/40',
    dot: 'bg-[#16A34A]',
  },
  cancelled: {
    label: 'Cancelada',
    text: 'text-[#F09A9A]',
    surface: 'bg-[#DC2626]/10',
    border: 'border-[#DC2626]/35',
    dot: 'bg-[#DC2626]',
  },
  no_show: {
    label: 'No presentado',
    text: 'text-[#B5B2BF]',
    surface: 'bg-[#52525B]/20',
    border: 'border-[#52525B]/50',
    dot: 'bg-[#71717A]',
  },
};

export const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: 'Super Admin',
  manager: 'Encargado',
  barber: 'Peluquero',
};

export function getStartOfWeekISO(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  const dow = dt.getUTCDay();
  const diff = dow === 0 ? -6 : 1 - dow;
  dt.setUTCDate(dt.getUTCDate() + diff);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function getMonthGridDates(year: number, monthIndex0: number): string[] {
  const first = new Date(Date.UTC(year, monthIndex0, 1, 12, 0, 0));
  const firstDow = first.getUTCDay();
  const lead = firstDow === 0 ? 6 : firstDow - 1;
  const start = new Date(first);
  start.setUTCDate(first.getUTCDate() - lead);
  const cells: string[] = [];
  for (let i = 0; i < 42; i++) {
    const dt = new Date(start);
    dt.setUTCDate(start.getUTCDate() + i);
    cells.push(
      `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`,
    );
  }
  return cells;
}
