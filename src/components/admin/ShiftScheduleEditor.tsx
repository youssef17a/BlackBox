import { Copy, Plus, Trash2 } from 'lucide-react';
import type { ScheduleDay, TimeShift } from '../../types.ts';
import {
  DAY_NAMES_ES,
  DAY_ORDER,
  formatDuration,
  getAutoBreaks,
  getEffectiveShifts,
  getTotalWorkingMinutes,
  minutesToTimeSimple,
  syncScheduleDayFromShifts,
  timeToMinutesSimple,
} from '../../lib/format.ts';

interface ShiftScheduleEditorProps {
  schedule: ScheduleDay[];
  onChange: (next: ScheduleDay[]) => void;
  compact?: boolean;
}

export function ShiftScheduleEditor({
  schedule,
  onChange,
  compact = false,
}: ShiftScheduleEditorProps) {
  function getDay(dow: number): ScheduleDay {
    return (
      schedule.find((d) => d.dayOfWeek === dow) || {
        dayOfWeek: dow,
        enabled: false,
        openTime: '09:30',
        closeTime: '20:00',
        breakStart: '',
        breakEnd: '',
        shifts: [{ start: '09:30', end: '20:00' }],
      }
    );
  }

  function commitDay(dow: number, updater: (day: ScheduleDay) => ScheduleDay) {
    const exists = schedule.some((d) => d.dayOfWeek === dow);
    if (!exists) {
      onChange([...schedule, updater(getDay(dow))]);
      return;
    }
    onChange(schedule.map((d) => (d.dayOfWeek === dow ? updater(d) : d)));
  }

  function handleShiftChange(dow: number, idx: number, field: 'start' | 'end', value: string) {
    commitDay(dow, (day) => {
      const current = day.shifts && day.shifts.length > 0 ? [...day.shifts] : [...getEffectiveShifts(day)];
      const updated: TimeShift[] = current.map((s, i) =>
        i === idx ? { ...s, [field]: value } : s,
      );
      return { ...day, shifts: updated };
    });
  }

  function handleCommitNormalize(dow: number) {
    commitDay(dow, (day) => {
      const current = day.shifts && day.shifts.length > 0 ? day.shifts : getEffectiveShifts(day);
      return syncScheduleDayFromShifts(day, current);
    });
  }

  function handleAddShift(dow: number) {
    commitDay(dow, (day) => {
      const current = day.shifts && day.shifts.length > 0 ? [...day.shifts] : [...getEffectiveShifts(day)];
      if (current.length >= 6) return day;
      const lastEnd = current.length > 0 ? timeToMinutesSimple(current[current.length - 1].end) : 570;
      const nextStartMin = lastEnd > 0 && lastEnd + 60 < 23 * 60 ? lastEnd + 60 : 16 * 60;
      const nextEndMin = Math.min(23 * 60 + 45, nextStartMin + 240);
      const nextShifts =
        nextStartMin < nextEndMin
          ? [
              ...current,
              {
                start: minutesToTimeSimple(nextStartMin),
                end: minutesToTimeSimple(nextEndMin),
              },
            ]
          : [...current, { start: '16:00', end: '20:30' }];
      return syncScheduleDayFromShifts({ ...day, enabled: true }, nextShifts);
    });
  }

  function handleRemoveShift(dow: number, idx: number) {
    commitDay(dow, (day) => {
      const current = day.shifts && day.shifts.length > 0 ? [...day.shifts] : [...getEffectiveShifts(day)];
      if (current.length <= 1) return day;
      current.splice(idx, 1);
      return syncScheduleDayFromShifts(day, current);
    });
  }

  function handleCopyToWeekdays(sourceDow: number) {
    const source = getDay(sourceDow);
    const sourceShifts = source.shifts && source.shifts.length > 0 ? source.shifts : getEffectiveShifts(source);
    const normalized = syncScheduleDayFromShifts(source, sourceShifts);
    onChange(
      DAY_ORDER.map((dow) => {
        const existing = getDay(dow);
        if (dow >= 1 && dow <= 5) {
          return syncScheduleDayFromShifts(
            { ...existing, dayOfWeek: dow, enabled: normalized.enabled },
            (normalized.shifts || []).map((s) => ({ ...s })),
          );
        }
        return existing;
      }),
    );
  }

  return (
    <div className="divide-y divide-[#272730]">
      {DAY_ORDER.map((dow) => {
        const day = getDay(dow);
        const shifts: TimeShift[] =
          day.shifts && day.shifts.length > 0 ? day.shifts : getEffectiveShifts(day);
        const autoBreaks = day.enabled ? getAutoBreaks(shifts) : [];
        const totalMinutes = day.enabled ? getTotalWorkingMinutes(shifts) : 0;

        return (
          <div key={dow} className={`${compact ? 'py-3' : 'py-4'} space-y-2.5 text-xs`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-[#F4F3EF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={day.enabled}
                  onChange={(e) =>
                    commitDay(dow, (d) =>
                      syncScheduleDayFromShifts(
                        { ...d, enabled: e.target.checked },
                        d.shifts && d.shifts.length > 0 ? d.shifts : getEffectiveShifts(d),
                      ),
                    )
                  }
                  className="accent-[#C8A97E]"
                />
                <span className="font-medium text-sm">{DAY_NAMES_ES[dow]}</span>
                {!day.enabled && (
                  <span className="text-[11px] text-[#7D7B88] font-normal">Cerrado</span>
                )}
              </label>

              <div className="flex flex-wrap items-center gap-2">
                {day.enabled && totalMinutes > 0 && (
                  <span className="font-mono text-[11px] text-[#9A98A3] tabular-nums">
                    Total: {formatDuration(totalMinutes)}
                  </span>
                )}
                {dow === 1 && (
                  <button
                    type="button"
                    onClick={() => handleCopyToWeekdays(dow)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] border border-[#2F2F3A] text-[#C8A97E] hover:border-[#C8A97E]/60 cursor-pointer"
                    title="Copiar turnos del lunes de lunes a viernes"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copiar a L–V</span>
                  </button>
                )}
                {day.enabled && shifts.length < 6 && (
                  <button
                    type="button"
                    onClick={() => handleAddShift(dow)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] border border-[#2F2F3A] text-[#D0CED7] hover:text-[#F4F3EF] hover:border-[#C8A97E]/60 cursor-pointer"
                  >
                    <Plus className="w-3 h-3 text-[#C8A97E]" />
                    <span>Añadir turno</span>
                  </button>
                )}
              </div>
            </div>

            {day.enabled && (
              <div className="pl-6 space-y-2">
                {shifts.map((shift, idx) => (
                  <div key={idx} className="flex flex-wrap items-center gap-2">
                    <span className="w-14 text-[11px] text-[#9A98A3] font-mono">
                      Turno {idx + 1}
                    </span>
                    <input
                      type="time"
                      value={shift.start}
                      onChange={(e) => handleShiftChange(dow, idx, 'start', e.target.value)}
                      onBlur={() => handleCommitNormalize(dow)}
                      className="bg-[#0E0E10] border border-[#2F2F3A] px-2 py-1.5 text-[#F4F3EF] font-mono [color-scheme:dark]"
                    />
                    <span className="text-[#7D7B88]">a</span>
                    <input
                      type="time"
                      value={shift.end}
                      onChange={(e) => handleShiftChange(dow, idx, 'end', e.target.value)}
                      onBlur={() => handleCommitNormalize(dow)}
                      className="bg-[#0E0E10] border border-[#2F2F3A] px-2 py-1.5 text-[#F4F3EF] font-mono [color-scheme:dark]"
                    />
                    {shifts.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveShift(dow, idx)}
                        className="p-1.5 text-[#7D7B88] hover:text-[#F09A9A] cursor-pointer"
                        title="Eliminar turno"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}

                {autoBreaks.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-[#C8A97E]">
                    <span>Descanso automático:</span>
                    {autoBreaks.map((b, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 border border-[#C8A97E]/30 bg-[#C8A97E]/8 font-mono tabular-nums"
                      >
                        {b.start}–{b.end} ({formatDuration(b.minutes)})
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-[#7D7B88]">
                    Horario continuo sin descanso. Añade otro turno para calcular el descanso automáticamente.
                  </p>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
