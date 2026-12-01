import React, { useEffect, useState } from 'react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  CartesianGrid,
  Area,
  AreaChart,
  ReferenceLine
} from 'recharts';
import { 
  TrendingUp, 
  Trophy, 
  Calendar, 
  Dumbbell, 
  RotateCcw, 
  ChevronRight, 
  Sparkles,
  Minus,
  TrendingDown,
  ArrowUpRight
} from 'lucide-react';
import { api } from '../services/api';
import { Exercise, ExerciseStats } from '../types';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { PageHeader } from '../components/common/PageHeader';
import { useTheme } from '../context/ThemeContext';
import { formatDaysAgo } from '../utils/date';

interface ProgressPageProps {
  initialExerciseId?: number;
}

export const ProgressPage: React.FC<ProgressPageProps> = ({ initialExerciseId }) => {
  const { colors } = useTheme();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [selectedExerciseId, setSelectedExerciseId] = useState<number | null>(initialExerciseId || null);
  const [stats, setStats] = useState<ExerciseStats | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [timeRange, setTimeRange] = useState<number | null>(null); // null = all time, 7, 30, 90

  // Load all exercises list
  useEffect(() => {
    const fetchList = async () => {
      try {
        const list = await api.getExercises();
        setExercises(list);
        if (!selectedExerciseId && list.length > 0) {
          setSelectedExerciseId(list[0].id);
        }
      } catch (err) {
        console.error('Failed to load exercises:', err);
      }
    };
    fetchList();
  }, []);

  // Update selected if initialExerciseId prop changes
  useEffect(() => {
    if (initialExerciseId) {
      setSelectedExerciseId(initialExerciseId);
    }
  }, [initialExerciseId]);

  // Load exercise progress stats whenever selectedExerciseId or timeRange changes
  useEffect(() => {
    if (!selectedExerciseId) return;

    const fetchStats = async () => {
      try {
        setLoading(true);
        const data = await api.getExercise(selectedExerciseId, timeRange || undefined);
        setStats(data);
      } catch (err) {
        console.error('Failed to load exercise stats:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, [selectedExerciseId, timeRange]);

  const ranges = [
    { label: '7 Days', value: 7 },
    { label: '30 Days', value: 30 },
    { label: '3 Months', value: 90 },
    { label: 'All Time', value: null },
  ];

  const latest = stats?.latest_performance;
  const previous = stats?.previous_performance;
  const repDelta = latest && previous ? latest.total_reps - previous.total_reps : null;
  const repPctDelta =
    repDelta !== null && previous && previous.total_reps > 0
      ? Math.round((repDelta / previous.total_reps) * 100)
      : null;
  const lastSetReps = latest && latest.sets.length > 0 ? latest.sets[latest.sets.length - 1].repetitions : null;

  // LiftShift-inspired semantic progression verdict
  const progressionVerdict = (() => {
    if (!latest || !previous || repDelta === null) {
      return {
        label: 'Baseline',
        className: 'bg-tracker-surfaceLight text-tracker-textMuted border-tracker-border',
      };
    }
    if (repDelta > 0) {
      return {
        label: `Gaining (+${repDelta} reps${repPctDelta !== null ? ` · +${repPctDelta}%` : ''})`,
        className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
      };
    }
    if (repDelta === 0) {
      return {
        label: 'Plateauing (Matched last)',
        className: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
      };
    }
    return {
      label: `Dropping (${repDelta} reps)`,
      className: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
    };
  })();

  return (
    <div className="space-y-6">
      {/* Top Header & Exercise Selector */}
      <PageHeader
        kicker="Analytics & PRs"
        title="Exercise Progress History"
        description="Track rep gains, volume curves, and personal records per lift."
        icon={<TrendingUp className="w-6 h-6" />}
        action={
          <div className="w-full sm:w-72">
            <label className="type-kicker text-tracker-textDim block mb-1.5">
              Select Exercise
            </label>
            <select
              value={selectedExerciseId || ''}
              onChange={(e) => setSelectedExerciseId(parseInt(e.target.value, 10))}
              className="w-full bg-tracker-surface border border-tracker-border rounded-xl px-3.5 py-2.5 text-sm font-medium text-tracker-text focus:outline-none focus:border-tracker-accent"
            >
              {exercises.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name} ({ex.muscle_group})
                </option>
              ))}
            </select>
          </div>
        }
      />

      {loading ? (
        <div className="flex flex-col items-center justify-center min-h-[40vh] gap-3">
          <div className="animate-spin w-8 h-8 border-3 border-tracker-accent border-t-transparent rounded-full" />
          <p className="text-sm text-tracker-textMuted">Loading progressive history chart...</p>
        </div>
      ) : stats ? (
        <div className="space-y-6">
          {/* Key Metrics Overview Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {/* PR Card */}
            <div className="bg-tracker-surface border border-tracker-border rounded-2xl p-4 sm:p-5 shadow-sm space-y-1.5">
              <span className="type-kicker text-tracker-textDim block">
                All-Time PR
              </span>
              <p className="font-display text-2xl font-bold text-amber-300 font-mono-numbers flex items-center gap-1.5 leading-none">
                <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
                {stats.personal_record_total_reps} reps
              </p>
              <span className="text-xs text-tracker-textMuted block">
                Highest session volume
              </span>
            </div>

            {/* Current Weight Card */}
            <div className="bg-tracker-surface border border-tracker-border rounded-2xl p-4 sm:p-5 shadow-sm space-y-1.5">
              <span className="type-kicker text-tracker-textDim block">
                Fixed Weight
              </span>
              <p className="font-display text-2xl font-bold text-tracker-accent font-mono-numbers leading-none">
                {stats.exercise.default_weight} kg
              </p>
              <span className="text-xs text-tracker-textMuted block font-mono-numbers">
                Target: {stats.exercise.target_min_reps}–{stats.exercise.target_max_reps} reps/set
              </span>
            </div>

            {/* Total Times Performed */}
            <div className="bg-tracker-surface border border-tracker-border rounded-2xl p-4 sm:p-5 shadow-sm space-y-1.5">
              <span className="type-kicker text-tracker-textDim block">
                Times Logged
              </span>
              <p className="font-display text-2xl font-bold text-tracker-text font-mono-numbers leading-none">
                {stats.total_sessions_performed}
              </p>
              <span className="text-xs text-tracker-textMuted block">
                Completed workout logs
              </span>
            </div>

            {/* Latest Overload Delta */}
            <div className="bg-tracker-surface border border-tracker-border rounded-2xl p-4 sm:p-5 shadow-sm space-y-1.5">
              <span className="type-kicker text-tracker-textDim block">
                Latest vs Previous
              </span>
              {repDelta !== null ? (
                <>
                  <p className={`font-display text-2xl font-bold font-mono-numbers flex items-center gap-1 leading-none ${
                    repDelta > 0 ? 'text-emerald-400' : repDelta === 0 ? 'text-tracker-textMuted' : 'text-stone-300'
                  }`}>
                    {repDelta > 0 ? `+${repDelta}` : repDelta} reps
                  </p>
                  <span className="text-xs text-tracker-textMuted block font-mono-numbers">
                    {latest?.total_reps} vs {previous?.total_reps} reps
                  </span>
                </>
              ) : (
                <>
                  <p className="font-display text-base font-semibold text-tracker-textDim pt-0.5">Baseline session</p>
                  <span className="text-xs text-tracker-textMuted block">Need 2+ sessions for delta</span>
                </>
              )}
            </div>
          </div>

          {/* Last Session & Next Overload Target Banner */}
          <Card
            title={
              <span className="flex flex-wrap items-center gap-2">
                <span>Last Recorded Reps &amp; Next Overload Goal</span>
                <span className={`px-2.5 py-0.5 rounded-full border text-xs font-bold ${progressionVerdict.className}`}>
                  {progressionVerdict.label}
                </span>
              </span>
            }
            subtitle={latest ? `Last performed ${formatDaysAgo(latest.date)} (${latest.date}) at ${latest.weight} kg` : 'No completed sessions for this exercise yet'}
          >
            {latest ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  {latest.sets.map((s) => (
                    <div
                      key={s.set_number}
                      className="px-3.5 py-2.5 rounded-xl bg-tracker-bg border border-tracker-border text-center min-w-[68px]"
                    >
                      <span className="type-kicker text-tracker-textDim block">
                        Set {s.set_number}
                      </span>
                      <span className="font-display text-lg font-bold text-tracker-text font-mono-numbers">
                        {s.repetitions}
                      </span>
                      <span className="text-xs text-tracker-textMuted ml-0.5">r</span>
                    </div>
                  ))}
                  <div className="px-4 py-2.5 rounded-xl bg-tracker-accent/15 border border-tracker-accent/40 text-center">
                    <span className="type-kicker text-tracker-accent block">Total</span>
                    <span className="font-display text-lg font-bold text-tracker-accent font-mono-numbers">
                      {latest.total_reps}
                    </span>
                    <span className="text-xs text-tracker-textMuted ml-1">reps</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-tracker-bg/80 border border-tracker-border/60 text-sm space-y-1 leading-relaxed">
                  <p className="font-bold text-amber-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    Next Session Target: Beat {latest.total_reps} total reps
                  </p>
                  {lastSetReps !== null && (
                    <p className="text-xs text-tracker-textMuted">
                      Last set was <strong className="text-tracker-text">{lastSetReps} reps</strong> — aim for{' '}
                      <strong className="text-emerald-400">{lastSetReps + 1}+ reps</strong> or add +1 rep on any set.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm text-tracker-textMuted leading-relaxed">
                Log your first workout with {stats.exercise.name} to track your last reps and overload targets.
              </p>
            )}
          </Card>

          {/* Range Selector & Historical Chart */}
          <Card
            title={`${stats.exercise.name} Repetition Progression`}
            subtitle="Historical total reps achieved over time with fixed weight dumbbells"
            action={
              <div className="flex items-center gap-1 bg-tracker-bg p-1 rounded-xl border border-tracker-border/60">
                {ranges.map((r) => (
                  <button
                    key={r.label}
                    onClick={() => setTimeRange(r.value)}
                    className={`
                      px-3 py-1.5 rounded-lg text-xs font-semibold transition-all
                      ${timeRange === r.value 
                        ? 'bg-tracker-accent text-tracker-accentText font-bold shadow-sm' 
                        : 'text-tracker-textMuted hover:text-tracker-text'
                      }
                    `}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            }
          >
            {stats.history && stats.history.length > 0 ? (
              <div className="h-72 w-full pt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stats.history} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="progressGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={colors.accent} stopOpacity={0.4} />
                        <stop offset="95%" stopColor={colors.accent} stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={colors.chartGrid || colors.border} strokeOpacity={0.5} vertical={false} />
                    {stats.personal_record_total_reps > 0 && (
                      <ReferenceLine
                        y={stats.personal_record_total_reps}
                        stroke="#F59E0B"
                        strokeDasharray="4 4"
                        strokeOpacity={0.65}
                        label={{
                          value: `PR ${stats.personal_record_total_reps}`,
                          position: 'insideTopRight',
                          fill: '#FBBF24',
                          fontSize: 11,
                          fontWeight: 700,
                        }}
                      />
                    )}
                    <XAxis
                      dataKey="date"
                      stroke={colors.textDim}
                      tick={{ fill: colors.textMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      stroke={colors.textDim}
                      tick={{ fill: colors.textMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={({ active, payload, label }: any) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0]?.payload;
                        return (
                          <div style={{
                            backgroundColor: colors.surface,
                            border: `1px solid ${colors.border}`,
                            borderRadius: '12px',
                            padding: '10px 14px',
                            boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
                          }}>
                            <p style={{ color: colors.textMuted, fontSize: '11px', marginBottom: '4px', fontWeight: 600 }}>
                              {label}
                            </p>
                            <p style={{ color: colors.accent, fontSize: '16px', fontWeight: 700, fontFamily: 'JetBrains Mono', margin: 0 }}>
                              {payload[0].value} reps
                            </p>
                            {row?.weight_used && (
                              <p style={{ color: colors.textDim, fontSize: '11px', marginTop: '2px' }}>
                                @ {row.weight_used} kg
                              </p>
                            )}
                          </div>
                        );
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="total_reps"
                      stroke={colors.accent}
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#progressGrad)"
                      dot={{ fill: colors.accent, r: 4, strokeWidth: 0 }}
                      activeDot={{ r: 6, fill: colors.accent, strokeWidth: 2, stroke: colors.surface }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-48 flex flex-col items-center justify-center text-center text-tracker-textMuted">
                <Dumbbell className="w-8 h-8 text-tracker-accent/40 mb-2" />
                <p className="text-sm">No workout records found for this exercise in this timeframe.</p>
              </div>
            )}
          </Card>

          {/* Historical Workout Table */}
          <Card
            title="Workout Log History"
            subtitle="Complete breakdown of every date, weight used, and individual set repetitions"
          >
            {stats.history && stats.history.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-tracker-border/70 text-xs text-tracker-textDim uppercase tracking-wider font-semibold">
                      <th className="py-3 px-3.5">Date</th>
                      <th className="py-3 px-3.5">Weight</th>
                      <th className="py-3 px-3.5">Sets &amp; Repetitions</th>
                      <th className="py-3 px-3.5 text-right">Total Reps</th>
                      <th className="py-3 px-3.5 text-right">PR Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-tracker-border/40">
                    {[...stats.history].reverse().map((entry) => {
                      const isPr = entry.total_reps === stats.personal_record_total_reps && entry.total_reps > 0;

                      return (
                        <tr key={entry.session_id} className="hover:bg-tracker-surfaceLight/30 transition-colors">
                          <td className="py-3.5 px-3.5 font-semibold text-tracker-text">
                            {entry.date}
                          </td>
                          <td className="py-3.5 px-3.5 text-tracker-accent font-mono-numbers font-bold">
                            {entry.weight_used} kg
                          </td>
                          <td className="py-3.5 px-3.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {entry.sets.map((s) => (
                                <span
                                  key={s.set_number}
                                  className="px-2.5 py-0.5 rounded-md bg-tracker-bg border border-tracker-border/60 text-xs font-mono-numbers"
                                >
                                  {s.repetitions}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="py-3.5 px-3.5 text-right font-extrabold text-tracker-text font-mono-numbers text-base">
                            {entry.total_reps}
                          </td>
                          <td className="py-3.5 px-3.5 text-right">
                            {isPr ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-bold">
                                <Trophy className="w-3.5 h-3.5 text-amber-400" /> PR
                              </span>
                            ) : (
                              <span className="text-tracker-textDim">--</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-tracker-textMuted py-4 text-center">
                No logs recorded for this exercise yet.
              </p>
            )}
          </Card>
        </div>
      ) : null}
    </div>
  );
};
