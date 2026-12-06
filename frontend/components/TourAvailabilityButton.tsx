'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { TourAvailabilitySlot, getInitialMonth, getMonthLabel, getMonthMatrix, getTodayDateKey, normalizeAvailability } from '@/lib/tour-availability';

interface TourAvailabilityButtonProps {
  availability?: TourAvailabilitySlot[];
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function TourAvailabilityButton({ availability }: TourAvailabilityButtonProps) {
  const slots = useMemo(() => normalizeAvailability(availability), [availability]);
  const todayDateKey = useMemo(() => getTodayDateKey(), []);
  const [open, setOpen] = useState(false);
  const [monthState, setMonthState] = useState(() => getInitialMonth(slots));
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMonthState(getInitialMonth(slots));
  }, [slots]);

  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const slotMap = useMemo(() => new Map(slots.map((slot) => [slot.date, slot])), [slots]);
  const monthCells = useMemo(() => getMonthMatrix(monthState.year, monthState.month), [monthState]);

  const moveMonth = (direction: -1 | 1) => {
    setMonthState((current) => {
      const nextMonth = current.month + direction;
      if (nextMonth < 0) return { year: current.year - 1, month: 11 };
      if (nextMonth > 11) return { year: current.year + 1, month: 0 };
      return { year: current.year, month: nextMonth };
    });
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#0d9488]/35 bg-[#f0fdfa] px-5 py-2.5 text-sm font-semibold text-[#0f766e] transition-colors hover:border-[#0d9488] hover:bg-[#0d9488] hover:text-white"
      >
        <CalendarDays size={16} aria-hidden="true" />
        <span>Check Availability</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Tour availability calendar"
          className="scale-in absolute left-0 top-[calc(100%+0.9rem)] z-[130] w-[min(92vw,44rem)] rounded-[1.5rem] border border-[#e2eceb] bg-white p-5 shadow-[0_30px_80px_-34px_rgba(15,23,42,0.34)] md:p-7 lg:left-auto lg:right-0"
        >
          <div
            className="absolute -top-2 left-10 h-4 w-4 rotate-45 border-l border-t border-[#e2eceb] bg-white lg:left-auto lg:right-10"
            aria-hidden="true"
          />
          <div className="relative">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#0d9488]">Availability</div>
                <h3 className="font-display mt-1.5 text-2xl font-bold text-slate-950">Open Dates</h3>
                <p className="mt-1.5 text-sm leading-6 text-slate-600">
                  Open dates are highlighted in teal. Past or unavailable dates stay muted.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close availability calendar"
                className="rounded-full border border-[#e2eceb] p-2 text-slate-500 transition-colors hover:border-slate-400 hover:text-slate-950"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 rounded-[1.25rem] border border-[#e2eceb] bg-[#f2f8f7] p-4 md:p-5">
              <div className="mb-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => moveMonth(-1)}
                  aria-label="Previous month"
                  className="rounded-full border border-[#e2eceb] bg-white p-2 text-slate-600 transition-colors hover:border-[#0d9488] hover:text-slate-950"
                >
                  <ChevronLeft size={18} aria-hidden="true" />
                </button>
                <div className="font-display text-lg font-bold text-slate-950">
                  {getMonthLabel(monthState.year, monthState.month)}
                </div>
                <button
                  type="button"
                  onClick={() => moveMonth(1)}
                  aria-label="Next month"
                  className="rounded-full border border-[#e2eceb] bg-white p-2 text-slate-600 transition-colors hover:border-[#0d9488] hover:text-slate-950"
                >
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                {WEEKDAYS.map((weekday) => (
                  <div key={weekday} className="py-1.5">{weekday}</div>
                ))}
              </div>

              <div className="mt-2 grid grid-cols-7 gap-2">
                {monthCells.map((cell) => {
                  const slot = slotMap.get(cell.dateKey);
                  const isPast = cell.dateKey < todayDateKey;
                  const isOpen = !isPast && Boolean(slot?.is_open);
                  const title = isOpen ? `${cell.dateKey}: open` : `${cell.dateKey}: unavailable`;

                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      title={title}
                      aria-disabled={!isOpen}
                      className={[
                        'min-h-14 rounded-xl border text-sm transition',
                        cell.inMonth ? '' : 'opacity-35',
                        isOpen
                          ? 'border-[#0d9488]/40 bg-[#ccfbf1]/70 text-slate-950 hover:bg-[#99f6e4]/75'
                          : 'cursor-default border-[#e2eceb] bg-white text-slate-400',
                      ].join(' ')}
                    >
                      <div className="font-medium">{cell.day}</div>
                      {isOpen && <div className="mt-0.5 text-[11px] font-semibold text-[#0f766e]">Open</div>}
                    </button>
                  );
                })}
              </div>
            </div>

            {slots.length === 0 && <p className="mt-4 text-sm text-slate-500">No open dates configured yet.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
