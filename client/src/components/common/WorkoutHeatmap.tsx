import React, { useMemo } from 'react';
import { getLocalDateString } from '../../utils/date';

interface HeatmapDay {
  date: string;
  has_workout: boolean;
  workout_type?: string;
  status?: string;
}

interface WorkoutHeatmapProps {
  data: HeatmapDay[];
  weeksToShow?: number;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const WorkoutHeatmap: React.FC<WorkoutHeatmapProps> = ({
  data,
  weeksToShow = 14,
}) => {
  const dataMap = useMemo(() => {
    const m: Record<string, HeatmapDay> = {};
    data.forEach((d) => {
      m[d.date] = d;
    });
    return m;
  }, [data]);

  const grid = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - today.getDay() - (weeksToShow - 1) * 7);

    const weeks: { date: Date; dateStr: string }[][] = [];
    const current = new Date(startDate);

    for (let w = 0; w < weeksToShow; w++) {
      const week: { date: Date; dateStr: string }[] = [];
      for (let d = 0; d < 7; d++) {
        const y = current.getFullYear();
        const m = String(current.getMonth() + 1).padStart(2, '0');
        const day = String(current.getDate()).padStart(2, '0');
        week.push({ date: new Date(current), dateStr: `${y}-${m}-${day}` });
        current.setDate(current.getDate() + 1);
      }
      weeks.push(week);
    }
    return weeks;
  }, [weeksToShow]);

  const monthLabels = useMemo(() => {
    const labels: { label: string; weekIndex: number }[] = [];
    grid.forEach((week, wi) => {
      const firstDay = week[0].date;
      if (firstDay.getDate() <= 7) {
        labels.push({
          label: firstDay.toLocaleString('default', { month: 'short' }),
          weekIndex: wi,
        });
      }
    });
    return labels;
  }, [grid]);

  const today = getLocalDateString();

  const getCellStyle = (dateStr: string): { cls: string; title: string } => {
    if (dateStr > today) return { cls: 'bg-transparent', title: '' };

    const entry = dataMap[dateStr];
    if (!entry || !entry.has_workout) {
      return {
        cls: 'bg-tracker-surfaceLight/80',
        title: `${dateStr} · No session`,
      };
    }
    const isRest = (entry.workout_type || '').toLowerCase() === 'rest' || entry.status === 'rest';
    if (isRest) {
      return {
        cls: 'bg-tracker-textDim/35',
        title: `${dateStr} · Rest`,
      };
    }
    return {
      cls: 'bg-emerald-500/80',
      title: `${dateStr} · ${entry.workout_type || 'Workout'}`,
    };
  };

  return (
    <div className="w-full overflow-x-auto">
      <div className="flex mb-1.5 pl-6" style={{ gap: '3px' }}>
        {grid.map((_, wi) => {
          const monthLabel = monthLabels.find((m) => m.weekIndex === wi);
          return (
            <div
              key={wi}
              className="text-[10px] text-tracker-textDim flex-shrink-0"
              style={{ width: '13px', textAlign: 'left' }}
            >
              {monthLabel?.label || ''}
            </div>
          );
        })}
      </div>

      <div className="flex gap-1">
        <div className="flex flex-col mr-0.5" style={{ gap: '3px' }}>
          {DAYS.map((day, i) => (
            <div
              key={day}
              className="text-[9px] text-tracker-textDim flex items-center"
              style={{ height: '13px', width: '18px' }}
            >
              {i % 2 === 1 ? day.slice(0, 1) : ''}
            </div>
          ))}
        </div>

        <div className="flex" style={{ gap: '3px' }}>
          {grid.map((week, wi) => (
            <div key={wi} className="flex flex-col" style={{ gap: '3px' }}>
              {week.map(({ dateStr }) => {
                const { cls, title } = getCellStyle(dateStr);
                const isToday = dateStr === today;
                return (
                  <div
                    key={dateStr}
                    title={title}
                    className={`rounded-[3px] flex-shrink-0 ${cls} ${
                      isToday ? 'ring-1 ring-tracker-text/70 ring-offset-1 ring-offset-tracker-surface' : ''
                    }`}
                    style={{ width: '13px', height: '13px' }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-4 mt-3 text-[11px] text-tracker-textDim">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[2px] bg-tracker-surfaceLight/80 inline-block" />
          None
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[2px] bg-tracker-textDim/35 inline-block" />
          Rest
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-500/80 inline-block" />
          Trained
        </span>
      </div>
    </div>
  );
};
