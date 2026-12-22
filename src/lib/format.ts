import type { AdminRole, AppointmentStatus, Service } from '../types.ts';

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
