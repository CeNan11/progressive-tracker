import React, { useEffect, useMemo, useState } from 'react';
import {
  Play,
  ArrowRight,
  ChevronRight,
  Moon,
  Check,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { api } from '../services/api';
import { DashboardSummary, Exercise, WorkoutSession } from '../types';
import { Button } from '../components/common/Button';
import { WorkoutHeatmap } from '../components/common/WorkoutHeatmap';
import { useTheme } from '../context/ThemeContext';
import { formatDaysAgo, getLocalDateString } from '../utils/date';

interface DashboardPageProps {
  onStartWorkout: (templateId?: number, workoutType?: string) => void;
  onNavigateToProgress: (exerciseId?: number) => void;
  onNavigateToHistory: () => void;
  onNavigateToSchedule: () => void;
  onViewSessionDetail: (session: WorkoutSession) => void;
}

const MinimalTooltip = ({ active, payload, label, colors }: any) => {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0]?.payload;
  return (
    <div
      style={{
        backgroundColor: colors.surface,
        border: `1px solid ${colors.border}`,
        borderRadius: '8px',
        padding: '8px 12px',
      }}
    >
      <p style={{ color: colors.textDim, fontSize: '11px', marginBottom: '2px' }}>
        {row?.date || label}
        {row?.workout_type ? ` · ${row.workout_type}` : ''}
      </p>
      <p
        style={{
          color: colors.text,
          fontSize: '14px',
          fontWeight: 600,
          fontFamily: 'JetBrains Mono',
        }}
      >
        {payload[0].value} reps
      </p>
    </div>
  );
};

const MiniSparkline: React.FC<{ sets?: { set_number: number; repetitions: number }[]; stroke: string }> = ({
  sets,
  stroke,
}) => {
  if (!sets || sets.length < 2) return null;
  const values = sets.map((s) => s.repetitions);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(1, max - min);
  const w = 48;
  const h = 16;
  const pad = 2;

  const points = values
    .map((v, i) => {
      const x = pad + (i / (values.length - 1)) * (w - pad * 2);
      const y = h - pad - ((v - min) / range) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0 opacity-75">
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
};

const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onStartWorkout,
  onNavigateToProgress,
  onNavigateToHistory,
  onNavigateToSchedule,
  onViewSessionDetail,
}) => {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSplitTab, setSelectedSplitTab] = useState<string>('Up Next');
  const [trendWindow, setTrendWindow] = useState<'7' | '15' | 'all'>('15');
  const { colors } = useTheme();

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      setError(null);
      const summary = await api.getDashboard();
      setData(summary);
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const formattedDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  }).format(new Date());

  const mergedConsistency = useMemo(() => {
    if (!data) return [];
    const map = new Map<
      string,
      { day: string; date: string; has_workout: boolean; workout_type?: string; status?: string }
    >();
    (data.weekly_consistency || []).forEach((d) => map.set(d.date, { ...d }));
    (data.recent_sessions || []).forEach((s) => {
      if (!map.has(s.workout_date) || !map.get(s.workout_date)?.has_workout) {
        map.set(s.workout_date, {
          day: '',
          date: s.workout_date,
          has_workout: true,
          workout_type: s.workout_type,
          status: s.status,
        });
      }
    });
    return Array.from(map.values());
  }, [data]);

  const last7Days = useMemo(() => {
    const todayStr = getLocalDateString();
    const map = new Map(mergedConsistency.map((d) => [d.date, d]));
    const now = new Date();
    const out: {
      date: string;
      letter: string;
      isToday: boolean;
      trained: boolean;
      isRest: boolean;
      label?: string;
    }[] = [];

    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(now);
      d.setDate(now.getDate() - offset);
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const entry = map.get(dateStr);
      const isRest =
        (entry?.workout_type || '').toLowerCase() === 'rest' || entry?.status === 'rest';
      out.push({
        date: dateStr,
        letter: DAY_LETTERS[d.getDay()],
        isToday: dateStr === todayStr,
        trained: Boolean(entry?.has_workout && !isRest),
        isRest: Boolean(entry?.has_workout && isRest),
        label: entry?.workout_type,
      });
    }
    return out;
  }, [mergedConsistency]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[55vh] text-xs text-tracker-textMuted">
        Loading…
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="py-12 max-w-md mx-auto text-center space-y-3">
        <p className="text-sm text-red-400">{error || 'Unable to load dashboard'}</p>
        <Button onClick={fetchDashboard} variant="secondary" size="sm">
          Retry
        </Button>
      </div>
    );
  }

  const {
    today_schedule,
    schedule_cycle,
    stats,
    recent_sessions,
    recent_rep_trends,
    templates = [],
    exercise_snapshots = [],
  } = data;

  // Next non-rest training target
  const currentCycleIdx = schedule_cycle.findIndex(
    (item) => item.cycle_order === today_schedule.cycle_order
  );
  const orderedFromCurrent =
    currentCycleIdx >= 0
      ? [...schedule_cycle.slice(currentCycleIdx + 1), ...schedule_cycle.slice(0, currentCycleIdx)]
      : schedule_cycle;
  const nextCycleTraining = orderedFromCurrent.find(
    (item) => item.workout_type.toLowerCase() !== 'rest'
  );
  const primaryTarget = today_schedule.is_rest
    ? {
        template_id: nextCycleTraining?.template_id || templates[0]?.id,
        workout_type: nextCycleTraining?.workout_type || templates[0]?.name || 'Arms',
      }
    : {
        template_id: today_schedule.template_id || undefined,
        workout_type: today_schedule.workout_type,
      };

  const targetTemplate = templates.find(
    (t) =>
      t.id === primaryTarget.template_id ||
      t.name.toLowerCase() === primaryTarget.workout_type.toLowerCase()
  );

  // Exercises list filtered by understated tab bar
  const splitTabs = ['Up Next', ...templates.map((t) => t.name), 'All'];
  const visibleExercises: Exercise[] = (() => {
    if (selectedSplitTab === 'All') return exercise_snapshots;
    const tpl =
      selectedSplitTab === 'Up Next'
        ? targetTemplate
        : templates.find((t) => t.name === selectedSplitTab);
    if (!tpl?.exercises?.length) return exercise_snapshots;
    const orderMap = new Map(tpl.exercises.map((e, i) => [e.id, i]));
    return exercise_snapshots
      .filter((ex) => orderMap.has(ex.id))
      .sort((a, b) => (orderMap.get(a.id) ?? 99) - (orderMap.get(b.id) ?? 99));
  })();

  const visibleTrends =
    trendWindow === '7'
      ? recent_rep_trends.slice(-7)
      : trendWindow === '15'
        ? recent_rep_trends.slice(-15)
        : recent_rep_trends;

  const trainedThisWeek = last7Days.filter((d) => d.trained).length;

  // Top PRs (clean flat list)
  const topPRs = [...exercise_snapshots]
    .filter((ex) => (ex.personal_record_reps || 0) > 0)
    .sort((a, b) => (b.personal_record_reps || 0) - (a.personal_record_reps || 0))
    .slice(0, 6);

  // Muscle breakdown (clean thin horizontal bars)
  const muscleTotals = new Map<string, number>();
  exercise_snapshots.forEach((ex) => {
    const count = ex.times_performed || 0;
    if (count > 0) {
      muscleTotals.set(ex.muscle_group, (muscleTotals.get(ex.muscle_group) || 0) + count);
    }
  });
  const totalMuscleLogs = Array.from(muscleTotals.values()).reduce((a, b) => a + b, 0);
  const muscleBreakdown = Array.from(muscleTotals.entries())
    .map(([group, count]) => ({
      group,
      count,
      pct: totalMuscleLogs > 0 ? Math.round((count / totalMuscleLogs) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return (
    <div className="space-y-8">
      {/* ─── 1. Quiet Editorial Header (No glow blobs, no box-in-box) ─── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-tracker-border">
        <div className="space-y-1.5">
          <p className="text-xs text-tracker-textDim">{formattedDate}</p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-tracker-text leading-none">
              {today_schedule.is_rest ? 'Rest Day' : `${today_schedule.workout_type} Day`}
            </h1>
            {today_schedule.is_completed_today && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                <Check className="w-3.5 h-3.5" /> Logged today
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-tracker-textMuted">
            <span>Quick launch:</span>
            {templates.map((tpl) => (
              <button
                key={tpl.id}
                onClick={() => onStartWorkout(tpl.id, tpl.name)}
                className="text-tracker-textMuted hover:text-tracker-text underline-offset-4 hover:underline transition-colors"
              >
                {tpl.name}
              </button>
            ))}
            <button
              onClick={() => onStartWorkout(undefined, 'Custom')}
              className="text-tracker-textDim hover:text-tracker-text underline-offset-4 hover:underline transition-colors"
            >
              + Custom
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {today_schedule.is_rest && (
            <Button
              variant="secondary"
              size="md"
              icon={<Moon className="w-3.5 h-3.5" />}
              onClick={() => onStartWorkout(undefined, 'Rest')}
            >
              Log Rest
            </Button>
          )}
          <Button
            variant="primary"
            size="md"
            icon={<Play className="w-3.5 h-3.5 fill-current" />}
            onClick={() => onStartWorkout(primaryTarget.template_id, primaryTarget.workout_type)}
          >
            {today_schedule.is_rest
              ? `Train ${primaryTarget.workout_type}`
              : `Start ${primaryTarget.workout_type}`}
          </Button>
        </div>
      </div>

      {/* ─── 2. Flat Typographic Metric Strip (No icon boxes, no bouncing tiles) ─── */}
      <div className="grid grid-cols-2 sm:grid-cols-5 border border-tracker-border rounded-xl bg-tracker-surface divide-y sm:divide-y-0 sm:divide-x divide-tracker-border">
        <div className="px-4 py-3.5">
          <p className="text-xs text-tracker-textDim">Workouts</p>
          <p className="text-xl font-semibold text-tracker-text font-mono-numbers mt-1">
            {stats.total_workouts}
          </p>
        </div>
        <div className="px-4 py-3.5">
          <p className="text-xs text-tracker-textDim">This month</p>
          <p className="text-xl font-semibold text-tracker-text font-mono-numbers mt-1">
            {stats.workouts_this_month}
          </p>
        </div>
        <div className="px-4 py-3.5">
          <p className="text-xs text-tracker-textDim">Total reps</p>
          <p className="text-xl font-semibold text-tracker-text font-mono-numbers mt-1">
            {stats.total_repetitions.toLocaleString()}
          </p>
        </div>
        <div className="px-4 py-3.5">
          <p className="text-xs text-tracker-textDim">Rep PRs</p>
          <p className="text-xl font-semibold text-tracker-text font-mono-numbers mt-1">
            {stats.total_personal_records}
          </p>
        </div>
        <div className="px-4 py-3.5 col-span-2 sm:col-span-1">
          <p className="text-xs text-tracker-textDim">Last trained</p>
          <p className="text-base font-medium text-tracker-text mt-1.5 truncate">
            {stats.last_workout ? formatDaysAgo(stats.last_workout.workout_date) : '—'}
            {stats.last_workout && (
              <span className="text-xs text-tracker-textDim font-normal ml-1.5">
                {stats.last_workout.workout_type}
              </span>
            )}
          </p>
        </div>
      </div>

      {/* ─── 3. Clean 2-Column Editorial Layout ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT PRIMARY COLUMN */}
        <div className="lg:col-span-8 space-y-8">
          {/* A. Next Targets / Exercise Reference Table */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[15px] font-semibold text-tracker-text">
                Targets to beat
              </h2>

              <div className="flex items-center gap-4 text-xs border-b border-transparent">
                {splitTabs.map((tab) => {
                  const active = selectedSplitTab === tab;
                  return (
                    <button
                      key={tab}
                      onClick={() => setSelectedSplitTab(tab)}
                      className={`pb-1 transition-colors border-b-2 ${
                        active
                          ? 'text-tracker-text font-medium border-tracker-accent'
                          : 'text-tracker-textDim hover:text-tracker-textMuted border-transparent'
                      }`}
                    >
                      {tab === 'Up Next' ? `${primaryTarget.workout_type} (Next)` : tab}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border border-tracker-border rounded-xl bg-tracker-surface overflow-hidden">
              {visibleExercises.length > 0 ? (
                <div className="divide-y divide-tracker-border/80">
                  {/* Table Header */}
                  <div className="hidden sm:grid grid-cols-12 gap-3 px-4 py-2.5 text-[11px] font-medium text-tracker-textDim bg-tracker-bg/40">
                    <div className="col-span-5">Exercise</div>
                    <div className="col-span-2 text-right">Weight</div>
                    <div className="col-span-3 text-right">Last sets</div>
                    <div className="col-span-2 text-right">Next goal</div>
                  </div>

                  {visibleExercises.map((ex) => {
                    const last = ex.last_performance;
                    const atPR =
                      Boolean(last && ex.personal_record_reps && last.total_reps >= ex.personal_record_reps);

                    return (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => onNavigateToProgress(ex.id)}
                        className="w-full text-left px-4 py-3 hover:bg-tracker-surfaceLight/50 transition-colors grid grid-cols-12 gap-2 sm:gap-3 items-center"
                      >
                        <div className="col-span-7 sm:col-span-5 min-w-0">
                          <p className="text-[13px] font-medium text-tracker-text truncate">
                            {ex.name}
                          </p>
                          <p className="text-[11px] text-tracker-textDim">
                            {ex.muscle_group}
                            {last ? ` · ${formatDaysAgo(last.workout_date)}` : ''}
                          </p>
                        </div>

                        <div className="col-span-5 sm:col-span-2 text-right font-mono-numbers text-xs text-tracker-textMuted">
                          {last ? last.weight_used : ex.default_weight} kg
                        </div>

                        <div className="col-span-7 sm:col-span-3 sm:text-right font-mono-numbers text-xs text-tracker-textMuted">
                          {last ? (
                            <span>
                              {last.sets.map((s) => s.repetitions).join(' · ')}
                              <span className="text-tracker-textDim ml-1.5">({last.total_reps})</span>
                            </span>
                          ) : (
                            <span className="text-tracker-textDim">No logs yet</span>
                          )}
                        </div>

                        <div className="col-span-5 sm:col-span-2 text-right font-mono-numbers text-xs">
                          {last ? (
                            <span className={atPR ? 'text-emerald-400 font-semibold' : 'text-tracker-text font-medium'}>
                              {last.total_reps + 1}+ reps
                            </span>
                          ) : (
                            <span className="text-tracker-textDim">
                              {ex.target_min_reps}–{ex.target_max_reps}r
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-tracker-textMuted py-8 text-center">
                  No exercises in this filter.
                </p>
              )}
            </div>
          </section>

          {/* B. Volume Trend Chart */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-tracker-text">Rep volume</h2>
                <p className="text-xs text-tracker-textDim">Total repetitions per session</p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                {([
                  { key: '7', label: '7S' },
                  { key: '15', label: '15S' },
                  { key: 'all', label: 'All' },
                ] as const).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setTrendWindow(opt.key)}
                    className={`transition-colors ${
                      trendWindow === opt.key
                        ? 'text-tracker-text font-semibold'
                        : 'text-tracker-textDim hover:text-tracker-textMuted'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                <span className="text-tracker-border">|</span>
                <button
                  onClick={() => onNavigateToProgress()}
                  className="text-tracker-textMuted hover:text-tracker-text inline-flex items-center gap-1"
                >
                  Analytics <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="border border-tracker-border rounded-xl bg-tracker-surface p-4 sm:p-5">
              {visibleTrends.length > 0 ? (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={visibleTrends}
                      margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="quietRepGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={colors.accent} stopOpacity={0.18} />
                          <stop offset="100%" stopColor={colors.accent} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="2 4"
                        stroke={colors.chartGrid || colors.border}
                        vertical={false}
                      />
                      <XAxis
                        dataKey="date"
                        stroke={colors.textDim}
                        tick={{ fill: colors.textDim, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                        tickFormatter={(_d, idx) => {
                          const row = visibleTrends[idx] as any;
                          const dateStr = row?.workout_date || row?.date || '';
                          return dateStr ? dateStr.slice(5) : `#${idx + 1}`;
                        }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        stroke={colors.textDim}
                        tick={{ fill: colors.textDim, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip content={<MinimalTooltip colors={colors} />} />
                      <Area
                        type="monotone"
                        dataKey="total_reps"
                        stroke={colors.accent}
                        strokeWidth={2}
                        fillOpacity={1}
                        fill="url(#quietRepGrad)"
                        dot={false}
                        activeDot={{ r: 4, fill: colors.accent, strokeWidth: 2, stroke: colors.surface }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-40 flex items-center justify-center text-xs text-tracker-textDim">
                  Log your first workout to plot your rep volume curve.
                </div>
              )}
            </div>
          </section>

          {/* C. Recent Sessions (Clean hairline list) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-tracker-text">Recent sessions</h2>
              <button
                onClick={onNavigateToHistory}
                className="text-xs text-tracker-textMuted hover:text-tracker-text inline-flex items-center gap-1"
              >
                All history <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="border border-tracker-border rounded-xl bg-tracker-surface divide-y divide-tracker-border/80">
              {recent_sessions.length > 0 ? (
                recent_sessions.slice(0, 6).map((session) => {
                  const isRest = session.workout_type.toLowerCase() === 'rest';
                  return (
                    <button
                      key={session.id}
                      type="button"
                      onClick={() => onViewSessionDetail(session)}
                      className="w-full text-left px-4 py-3 hover:bg-tracker-surfaceLight/50 transition-colors flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-tracker-text">
                          {session.workout_type}
                          {!isRest && session.duration_minutes ? (
                            <span className="text-xs text-tracker-textDim font-normal font-mono-numbers ml-2">
                              {session.duration_minutes}m
                            </span>
                          ) : null}
                        </p>
                        <p className="text-[11px] text-tracker-textDim font-mono-numbers">
                          {session.workout_date} · {formatDaysAgo(session.workout_date)}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {isRest ? (
                          <span className="text-xs text-tracker-textDim">Rest</span>
                        ) : (
                          <div className="text-right font-mono-numbers">
                            <p className="text-[13px] font-semibold text-tracker-text">
                              {session.total_reps || 0} reps
                            </p>
                            <p className="text-[11px] text-tracker-textDim">
                              {session.total_exercises || 0} ex · {session.total_sets || 0} sets
                            </p>
                          </div>
                        )}
                        <ChevronRight className="w-4 h-4 text-tracker-textDim" />
                      </div>
                    </button>
                  );
                })
              ) : (
                <p className="text-xs text-tracker-textDim py-8 text-center">
                  No completed sessions yet.
                </p>
              )}
            </div>
          </section>
        </div>

        {/* RIGHT SECONDARY RAIL */}
        <div className="lg:col-span-4 space-y-8">
          {/* 1. Unified Consistency (7-day dots + 14-week monochrome heatmap) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-tracker-text">Consistency</h2>
              <span className="text-xs text-tracker-textMuted font-mono-numbers">
                {trainedThisWeek}/7d · {stats.current_streak}d streak
              </span>
            </div>

            <div className="border border-tracker-border rounded-xl bg-tracker-surface p-4 space-y-4">
              {/* Quiet 7-day dot strip */}
              <div className="grid grid-cols-7 gap-1 text-center pb-3.5 border-b border-tracker-border/80">
                {last7Days.map((d) => (
                  <div key={d.date} className="flex flex-col items-center gap-1.5" title={d.label ? `${d.date} · ${d.label}` : d.date}>
                    <span className={`text-[11px] ${d.isToday ? 'text-tracker-text font-semibold' : 'text-tracker-textDim'}`}>
                      {d.letter}
                    </span>
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        d.trained
                          ? 'bg-emerald-500'
                          : d.isRest
                            ? 'bg-tracker-textDim/50'
                            : d.isToday
                              ? 'border border-tracker-text'
                              : 'bg-tracker-surfaceLight'
                      }`}
                    />
                  </div>
                ))}
              </div>

              {/* Compact 12-week heatmap */}
              <WorkoutHeatmap data={mergedConsistency} weeksToShow={12} />
            </div>
          </section>

          {/* 2. Rotation (Compact quiet list, replaces 6 bouncy cards) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-tracker-text">Split rotation</h2>
              <button
                onClick={onNavigateToSchedule}
                className="text-xs text-tracker-textMuted hover:text-tracker-text"
              >
                Edit
              </button>
            </div>

            <div className="border border-tracker-border rounded-xl bg-tracker-surface divide-y divide-tracker-border/70">
              {schedule_cycle.map((item) => {
                const isNext = item.is_current_day;
                const isRest = item.workout_type.toLowerCase() === 'rest';
                return (
                  <button
                    key={item.cycle_order}
                    type="button"
                    onClick={() => onStartWorkout(item.template_id || undefined, item.workout_type)}
                    className={`w-full px-3.5 py-2.5 flex items-center justify-between text-left transition-colors hover:bg-tracker-surfaceLight/50 ${
                      isNext ? 'bg-tracker-surfaceLight/40' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-[11px] font-mono-numbers text-tracker-textDim w-4">
                        {item.cycle_order}
                      </span>
                      <span className={`text-[13px] ${isNext ? 'font-semibold text-tracker-text' : 'text-tracker-textMuted'}`}>
                        {item.workout_type}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      {isNext ? (
                        <span className="text-[11px] font-medium text-emerald-400">Up next</span>
                      ) : (
                        <span className="text-[11px] text-tracker-textDim">
                          {isRest ? 'Log' : 'Start'}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Personal Records (Flat ranked rows, zero glassmorphic cards) */}
          {topPRs.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-tracker-text">Personal records</h2>
                <button
                  onClick={() => onNavigateToProgress()}
                  className="text-xs text-tracker-textMuted hover:text-tracker-text"
                >
                  All
                </button>
              </div>

              <div className="border border-tracker-border rounded-xl bg-tracker-surface divide-y divide-tracker-border/70">
                {topPRs.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => onNavigateToProgress(ex.id)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-tracker-surfaceLight/50 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-tracker-text truncate">
                        {ex.name}
                      </p>
                      <p className="text-[11px] text-tracker-textDim font-mono-numbers">
                        {ex.last_performance?.weight_used ?? ex.default_weight} kg
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <MiniSparkline
                        sets={ex.last_performance?.sets}
                        stroke={colors.textMuted}
                      />
                      <span className="text-[13px] font-semibold text-tracker-text font-mono-numbers w-14 text-right">
                        {ex.personal_record_reps} r
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* 4. Muscle Split Balance (Quiet thin bars) */}
          {muscleBreakdown.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-[15px] font-semibold text-tracker-text">Muscle distribution</h2>
              <div className="border border-tracker-border rounded-xl bg-tracker-surface p-4 space-y-3">
                {muscleBreakdown.map((item) => (
                  <div key={item.group} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-tracker-textMuted">{item.group}</span>
                      <span className="font-mono-numbers text-tracker-textDim">
                        {item.pct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-tracker-surfaceLight overflow-hidden">
                      <div
                        className="h-full rounded-full bg-tracker-accent/80"
                        style={{ width: `${Math.max(6, item.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
