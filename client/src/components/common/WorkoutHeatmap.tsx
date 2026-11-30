import React, { useMemo } from 'react';
import { useTheme } from '../../context/ThemeContext';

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

const WORKOUT_TYPE_COLORS: Record<string, string> = {
  arms: 'bg-cyan-500/80 border-cyan-400/60',
  back: 'bg-violet-500/80 border-violet-400/60',
  legs: 'bg-emerald-500/80 border-emerald-400/60',
  rest: 'bg-slate-600/60 border-slate-500/40',
};

export const WorkoutHeatmap: React.FC<WorkoutHeatmapProps> = ({
  data,
  weeksToShow = 15,
}) => {
  const { colors } = useTheme();

  // Build a map from date string -> entry
  const dataMap = useMemo(() => {
    const m: Record<string, HeatmapDay> = {};
    data.forEach((d) => { m[d.date] = d; });
    return m;
  }, [data]);

  // Build grid: today going back `weeksToShow` weeks
  const grid = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    // start from Sunday of the week that is `weeksToShow` weeks ago
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - today.getDay() - (weeksToShow - 1) * 7);

    const weeks: { date: Date; dateStr: string }[][] = [];
    let current = new Date(startDate);

    for (let w = 0; w < weeksToShow; w++) {
      const week: { date: Date; dateStr: string }[] = [];
      for (let d = 0; d < 7; d++) {
        const dateStr = current.toISOString().split('T')[0];
        week.push({ date: new Date(current), dateStr });
        current.setDate(current.getDate() + 1);
      }
      weeks.push(week);
    }
    return weeks;
  }, [weeksToShow]);

  // Month labels for the top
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

  const today = new Date().toISOString().split('T')[0];

  const getCellStyle = (dateStr: string): { bg: string; label: string } => {
    const future = dateStr > today;
    if (future) return { bg: 'bg-transparent', label: '' };

    const entry = dataMap[dateStr];
    if (!entry || !entry.has_workout) {
      return {
        bg: 'bg-tracker-surfaceLight/40 border border-tracker-border/40',
        label: '',
      };
    }
    const type = (entry.workout_type || '').toLowerCase();
    const colorClass = WORKOUT_TYPE_COLORS[type] || 'bg-tracker-accent/70 border-tracker-accent/40';
    return { bg: `${colorClass} border`, label: entry.workout_type || '' };
  };

  return (
    <div className="w-full overflow-x-auto">
      {/* Month labels */}
      <div
        className="flex mb-1.5 pl-7"
        style={{ gap: '3px' }}
      >
        {grid.map((week, wi) => {
          const monthLabel = monthLabels.find((m) => m.weekIndex === wi);
          return (
            <div
              key={wi}
              className="text-[9px] font-semibold text-tracker-textDim uppercase tracking-wider flex-shrink-0"
              style={{ width: '14px', textAlign: 'left' }}
            >
              {monthLabel?.label || ''}
            </div>
          );
        })}
      </div>

      <div className="flex gap-1">
        {/* Day labels */}
        <div className="flex flex-col mr-1" style={{ gap: '3px' }}>
          {DAYS.map((day, i) => (
            <div
              key={day}
              className="text-[9px] font-semibold text-tracker-textDim uppercase tracking-wider flex items-center"
              style={{ height: '14px', width: '20px' }}
            >
              {i % 2 === 1 ? day.slice(0, 1) : ''}
            </div>
          ))}
        </div>

        {/* Grid */}
        <div className="flex" style={{ gap: '3px' }}>
          {grid.map((week, wi) => (
            <div key={wi} className="flex flex-col" style={{ gap: '3px' }}>
              {week.map(({ dateStr }) => {
                const { bg, label } = getCellStyle(dateStr);
                const isToday = dateStr === today;
                return (
                  <div
                    key={dateStr}
                    title={label ? `${dateStr} · ${label}` : dateStr}
                    className={`
                      rounded-sm flex-shrink-0 transition-transform duration-100 hover:scale-125 cursor-default
                      ${bg}
                      ${isToday ? 'ring-1 ring-tracker-accent ring-offset-1 ring-offset-tracker-bg' : ''}
                    `}
                    style={{ width: '14px', height: '14px' }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 mt-3 flex-wrap">
        <span className="text-[10px] text-tracker-textDim font-semibold uppercase tracking-wider">Legend</span>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-sm bg-tracker-surfaceLight/40 border border-tracker-border/40" />
          <span className="text-[10px] text-tracker-textDim">Rest / No session</span>
        </div>
        {Object.entries(WORKOUT_TYPE_COLORS)
          .filter(([k]) => k !== 'rest')
          .map(([type, colorClass]) => (
            <div key={type} className="flex items-center gap-1.5">
              <div className={`w-3 h-3 rounded-sm border ${colorClass}`} />
              <span className="text-[10px] text-tracker-textDim capitalize">{type}</span>
            </div>
          ))}
      </div>
    </div>
  );
};
