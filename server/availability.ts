import type {
  Appointment,
  AvailableSlot,
  Barber,
  Chair,
  Holiday,
  ScheduleDay,
  Service,
  StudioSettings,
} from '../src/types.ts';
import { getAutoBreaks, getEffectiveShifts } from '../src/lib/format.ts';

export const BLOCKING_STATUSES = new Set<Appointment['status']>(['confirmed', 'pending', 'completed']);

export function parseTimeToMinutes(time: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return -1;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return -1;
  return h * 60 + m;
}

export function formatMinutesToTime(minutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, minutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getDayOfWeekFromDate(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  return dt.getUTCDay();
}

export function isDateWithinRange(dateStr: string, start: string, end: string): boolean {
  return dateStr >= start && dateStr <= end;
}

export function intervalsOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function isStudioHoliday(dateStr: string, holidays: Holiday[]): Holiday | undefined {
  return holidays.find(
    (h) => h.scope === 'studio' && isDateWithinRange(dateStr, h.startDate, h.endDate || h.startDate),
  );
}

export function isBarberHoliday(dateStr: string, barberId: string, holidays: Holiday[]): Holiday | undefined {
  return holidays.find(
    (h) =>
      h.scope === 'barber' &&
      h.barberId === barberId &&
      isDateWithinRange(dateStr, h.startDate, h.endDate || h.startDate),
  );
}

export function getBarberScheduleForDate(
  barber: Barber,
  dateStr: string,
  studio: StudioSettings,
): ScheduleDay | null {
  const dow = getDayOfWeekFromDate(dateStr);
  const source = barber.useCustomSchedule && barber.schedule.length > 0 ? barber.schedule : studio.schedule;
  return source.find((d) => d.dayOfWeek === dow) ?? null;
}

export function getAvailableChairForSlot(
  barber: Barber,
  dateStr: string,
  startMinutes: number,
  endMinutes: number,
  chairs: Chair[],
  appointments: Appointment[],
  excludeAppointmentId?: string,
): Chair | null {
  const activeChairs = chairs
    .filter((c) => c.active)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  // Prefer the barber's assigned chair first
  const candidates = barber.chairId
    ? [
        ...activeChairs.filter((c) => c.id === barber.chairId),
        ...activeChairs.filter((c) => c.id !== barber.chairId),
      ]
    : activeChairs;

  for (const chair of candidates) {
    const chairConflict = appointments.some(
      (a) =>
        a.id !== excludeAppointmentId &&
        a.date === dateStr &&
        a.chairId === chair.id &&
        BLOCKING_STATUSES.has(a.status) &&
        intervalsOverlap(startMinutes, endMinutes, a.startMinutes, a.endMinutes),
    );
    if (!chairConflict) {
      return chair;
    }
  }
  return null;
}

export interface ConflictCheckResult {
  ok: boolean;
  reason?: string;
  assignedChair?: Chair;
}

export function validateSlotAvailability(params: {
  date: string;
  startMinutes: number;
  durationMinutes: number;
  barber: Barber;
  service: Service;
  studio: StudioSettings;
  chairs: Chair[];
  holidays: Holiday[];
  appointments: Appointment[];
  excludeAppointmentId?: string;
  ignoreAdvanceWindow?: boolean;
  requestedChairId?: string | null;
}): ConflictCheckResult {
  const {
    date,
    startMinutes,
    durationMinutes,
    barber,
    service,
    studio,
    chairs,
    holidays,
    appointments,
    excludeAppointmentId,
    ignoreAdvanceWindow,
    requestedChairId,
  } = params;

  const endMinutes = startMinutes + durationMinutes;

  if (!barber.active) {
    return { ok: false, reason: 'El peluquero seleccionado no está activo.' };
  }
  if (service.barberIds.length > 0 && !service.barberIds.includes(barber.id)) {
    return { ok: false, reason: `${barber.name} no realiza el servicio "${service.name}".` };
  }

  const studioHol = isStudioHoliday(date, holidays);
  if (studioHol) {
    return { ok: false, reason: `El estudio permanece cerrado ese día (${studioHol.label}).` };
  }

  const barberHol = isBarberHoliday(date, barber.id, holidays);
  if (barberHol) {
    return { ok: false, reason: `${barber.name} no está disponible ese día (${barberHol.label}).` };
  }

  const daySchedule = getBarberScheduleForDate(barber, date, studio);
  if (!daySchedule || !daySchedule.enabled) {
    return { ok: false, reason: `${barber.name} no tiene jornada laboral ese día.` };
  }

  const shifts = getEffectiveShifts(daySchedule);
  if (shifts.length === 0) {
    return { ok: false, reason: `${barber.name} no tiene turnos configurados ese día.` };
  }

  const fitsShift = shifts.some((s) => {
    const sStart = parseTimeToMinutes(s.start);
    const sEnd = parseTimeToMinutes(s.end);
    return sStart >= 0 && sEnd > sStart && startMinutes >= sStart && endMinutes <= sEnd;
  });

  if (!fitsShift) {
    const autoBreaks = getAutoBreaks(shifts);
    const overlappingBreak = autoBreaks.find((b) => {
      const bStart = parseTimeToMinutes(b.start);
      const bEnd = parseTimeToMinutes(b.end);
      return bStart >= 0 && bEnd > bStart && intervalsOverlap(startMinutes, endMinutes, bStart, bEnd);
    });
    if (overlappingBreak) {
      return {
        ok: false,
        reason: `El intervalo coincide con el descanso automático (${overlappingBreak.start}–${overlappingBreak.end}).`,
      };
    }
    const shiftsLabel = shifts.map((s) => `${s.start}–${s.end}`).join(' · ');
    return {
      ok: false,
      reason: `El horario seleccionado está fuera de los turnos disponibles (${shiftsLabel}).`,
    };
  }

  if (!ignoreAdvanceWindow) {
    const now = new Date();
    const todayStr = formatLocalDate(now);
    if (date < todayStr) {
      return { ok: false, reason: 'No es posible reservar en fechas pasadas.' };
    }
    if (date === todayStr) {
      const nowMin = now.getHours() * 60 + now.getMinutes();
      if (startMinutes < nowMin + studio.minAdvanceMinutes) {
        return {
          ok: false,
          reason: `Se requiere al menos ${studio.minAdvanceMinutes} minutos de antelación.`,
        };
      }
    }
  }

  const barberConflict = appointments.some(
    (a) =>
      a.id !== excludeAppointmentId &&
      a.date === date &&
      a.barberId === barber.id &&
      BLOCKING_STATUSES.has(a.status) &&
      intervalsOverlap(startMinutes, endMinutes, a.startMinutes, a.endMinutes),
  );
  if (barberConflict) {
    return { ok: false, reason: `${barber.name} ya tiene una cita en ese intervalo horario.` };
  }

  if (requestedChairId) {
    const chair = chairs.find((c) => c.id === requestedChairId && c.active);
    if (!chair) {
      return { ok: false, reason: 'La silla seleccionada no está disponible.' };
    }
    const chairConflict = appointments.some(
      (a) =>
        a.id !== excludeAppointmentId &&
        a.date === date &&
        a.chairId === chair.id &&
        BLOCKING_STATUSES.has(a.status) &&
        intervalsOverlap(startMinutes, endMinutes, a.startMinutes, a.endMinutes),
    );
    if (chairConflict) {
      return { ok: false, reason: `La silla ${chair.name} ya está ocupada en ese intervalo.` };
    }
    return { ok: true, assignedChair: chair };
  }

  const assignedChair = getAvailableChairForSlot(
    barber,
    date,
    startMinutes,
    endMinutes,
    chairs,
    appointments,
    excludeAppointmentId,
  );
  if (!assignedChair) {
    return { ok: false, reason: 'No hay sillas disponibles para ese intervalo horario.' };
  }

  return { ok: true, assignedChair };
}

export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeAvailableSlots(params: {
  date: string;
  service: Service;
  barberId: string; // 'auto' or specific barber id
  studio: StudioSettings;
  barbers: Barber[];
  chairs: Chair[];
  holidays: Holiday[];
  appointments: Appointment[];
  ignoreAdvanceWindow?: boolean;
  excludeAppointmentId?: string;
}): AvailableSlot[] {
  const {
    date,
    service,
    barberId,
    studio,
    barbers,
    chairs,
    holidays,
    appointments,
    ignoreAdvanceWindow,
    excludeAppointmentId,
  } = params;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
  if (isStudioHoliday(date, holidays)) return [];

  const eligibleBarbers = barbers
    .filter((b) => b.active)
    .filter((b) => service.barberIds.length === 0 || service.barberIds.includes(b.id))
    .filter((b) => barberId === 'auto' || b.id === barberId)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  if (eligibleBarbers.length === 0) return [];

  const step = Math.max(5, studio.slotIntervalMinutes || 15);
  const slotMap = new Map<string, AvailableSlot>();

  for (const barber of eligibleBarbers) {
    const schedule = getBarberScheduleForDate(barber, date, studio);
    if (!schedule || !schedule.enabled) continue;
    const shifts = getEffectiveShifts(schedule);
    if (shifts.length === 0) continue;

    for (const shift of shifts) {
      const shiftStart = parseTimeToMinutes(shift.start);
      const shiftEnd = parseTimeToMinutes(shift.end);
      if (shiftStart < 0 || shiftEnd <= shiftStart) continue;

      for (let t = shiftStart; t + service.durationMinutes <= shiftEnd; t += step) {
        const timeStr = formatMinutesToTime(t);
        if (slotMap.has(timeStr)) continue; // in 'auto' mode keep first balanced available barber
        const check = validateSlotAvailability({
          date,
          startMinutes: t,
          durationMinutes: service.durationMinutes,
          barber,
          service,
          studio,
          chairs,
          holidays,
          appointments,
          excludeAppointmentId,
          ignoreAdvanceWindow,
        });
        if (check.ok && check.assignedChair) {
          slotMap.set(timeStr, {
            time: timeStr,
            endTime: formatMinutesToTime(t + service.durationMinutes),
            barberId: barber.id,
            barberName: barber.name,
            chairId: check.assignedChair.id,
            chairName: check.assignedChair.name,
          });
        }
      }
    }
  }

  return Array.from(slotMap.values()).sort((a, b) => a.time.localeCompare(b.time));
}
