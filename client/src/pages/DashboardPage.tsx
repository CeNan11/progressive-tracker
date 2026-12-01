import React, { useEffect, useState } from 'react';
import {
  PlayCircle,
  Trophy,
  RotateCcw,
  Calendar,
  CheckCircle2,
  Clock,
  Dumbbell,
  ArrowRight,
  TrendingUp,
  Moon,
  Flame,
  History,
  Activity,
  Target,
  ArrowUpRight,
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
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { StatCard } from '../components/common/StatCard';
import { Badge } from '../components/common/Badge';
import { WorkoutHeatmap } from '../components/common/WorkoutHeatmap';
import { MuscleRadar } from '../components/common/MuscleRadar';
import { PRGrid } from '../components/common/PRGrid';
import { WorkoutSelector } from '../components/common/WorkoutSelector';
import { WeekStrip } from '../components/common/WeekStrip';
import { useTheme } from '../context/ThemeContext';
import { formatDaysAgo } from '../utils/date';

interface DashboardPageProps {
  onStartWorkout: (templateId?: number, workoutType?: string) => void;
  onNavigateToProgress: (exerciseId?: number) => void;
  onNavigateToHistory: () => void;
  onNavigateToSchedule: () => void;
  onViewSessionDetail: (session: WorkoutSession) => void;
}

// Custom Recharts tooltip with dark theme
const DarkTooltip = ({ active, payload, label, colors }: any) => {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0]?.payload;
  return (
    <div
      style={{
        backgroundColor: colors.surface,
        border: `1px solid ${colors.border}`,
        borderRadius: '12px',
        padding: '10px 14px',
        boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
      }}
    >
      <p style={{ color: colors.textMuted, fontSize: '11px', marginBottom: '4px', fontWeight: 600 }}>
        {row?.date || label} {row?.workout_type ? `· ${row.workout_type}` : ''}
      </p>
      <p style={{ color: colors.accent, fontSize: '16px', fontWeight: 700, fontFamily: 'JetBrains Mono' }}>
        {payload[0].value} reps
      </p>
    </div>
  );
};

/**
 * Computes a LiftShift-inspired semantic progression status pill for an exercise snapshot.
 */
function getExerciseMomentumBadge(ex: Exercise): {
  label: string;
  className: string;
} {
  const last = ex.last_performance;
  if (!last || last.total_reps <= 0) {
    return {
      label: 'Baseline',
      className: 'bg-tracker-surfaceLight/80 text-tracker-textDim border-tracker-border/60',
    };
  }
  const allSetsHitMax =
    last.sets.length > 0 && last.sets.every((s) => s.repetitions >= ex.target_max_reps);
  if (allSetsHitMax) {
    return {
      label: 'Target Hit',
      className: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
    };
  }
  if (ex.personal_record_reps && last.total_reps >= ex.personal_record_reps) {
    return {
      label: 'Gaining · PR',
      className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    };
  }
  return {
    label: 'Building',
    className: 'bg-amber-500/12 text-amber-300 border-amber-500/30',
  };
}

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
  const [selectedExerciseFilter, setSelectedExerciseFilter] = useState<string>('All');
  const [trendWindow, setTrendWindow] = useState<'7' | '15' | 'all'>('all');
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

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const formattedDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="animate-spin w-8 h-8 border-3 border-tracker-accent border-t-transparent rounded-full" />
        <p className="text-sm text-tracker-textMuted">Loading progressive dashboard...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8 max-w-xl mx-auto text-center">
        <Card className="border-red-900/50 bg-red-950/20">
          <p className="text-red-300 font-semibold mb-3">{error || 'Something went wrong'}</p>
          <Button onClick={fetchDashboard} variant="secondary" size="sm">
            Retry
          </Button>
        </Card>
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

  const getWorkoutTypeColor = (type: string) => {
    switch (type.toLowerCase()) {
      case 'arms': return 'text-cyan-300 bg-cyan-950/50 border-cyan-700/40';
      case 'back': return 'text-violet-300 bg-violet-950/50 border-violet-700/40';
      case 'legs': return 'text-emerald-300 bg-emerald-950/50 border-emerald-700/40';
      case 'rest': return 'text-slate-300 bg-slate-800/50 border-slate-700/40';
      default: return 'text-tracker-textMuted bg-tracker-surfaceLight border-tracker-border';
    }
  };

  // Pick the next non-rest training workout in the cycle
  const currentCycleIdx = schedule_cycle.findIndex(item => item.cycle_order === today_schedule.cycle_order);
  const orderedFromCurrent = currentCycleIdx >= 0
    ? [...schedule_cycle.slice(currentCycleIdx + 1), ...schedule_cycle.slice(0, currentCycleIdx)]
    : schedule_cycle;
  const nextCycleTraining = orderedFromCurrent.find(
    item => item.workout_type.toLowerCase() !== 'rest'
  );
  const firstTrainingTemplate = templates[0];

  const primaryWorkoutTarget = today_schedule.is_rest
    ? {
        template_id: nextCycleTraining?.template_id || firstTrainingTemplate?.id,
        workout_type: nextCycleTraining?.workout_type || firstTrainingTemplate?.name || 'Arms',
      }
    : {
        template_id: today_schedule.template_id || undefined,
        workout_type: today_schedule.workout_type,
      };

  // Build progressive overload rep targets
  const targetTemplate = templates.find(
    t => t.id === primaryWorkoutTarget.template_id ||
      t.name.toLowerCase() === primaryWorkoutTarget.workout_type.toLowerCase()
  );
  const snapshotById = new Map(exercise_snapshots.map(ex => [ex.id, ex]));
  const nextWorkoutTargets = (targetTemplate?.exercises || []).map((tplEx) => {
    const snapshot = snapshotById.get(tplEx.id);
    const lastPerf = snapshot?.last_performance;
    if (lastPerf && lastPerf.total_reps > 0) {
      return {
        id: tplEx.id,
        name: tplEx.name,
        hasHistory: true as const,
        previousReps: lastPerf.total_reps,
        targetReps: lastPerf.total_reps + 1,
        weightUsed: lastPerf.weight_used,
      };
    }
    return { id: tplEx.id, name: tplEx.name, hasHistory: false as const };
  });
  const targetsWithHistory = nextWorkoutTargets.filter(
    (item): item is Extract<typeof item, { hasHistory: true }> => item.hasHistory
  );
  const targetsWithoutHistory = nextWorkoutTargets.filter(item => !item.hasHistory);
  const totalPrevWorkoutReps = targetsWithHistory.reduce((sum, item) => sum + item.previousReps, 0);
  const totalOverloadTargetReps = targetsWithHistory.reduce((sum, item) => sum + item.targetReps, 0);

  const filterTabs = ['All', ...templates.map(t => t.name)];
  const activeTemplateFilter = templates.find(t => t.name === selectedExerciseFilter);
  const filteredExercises = selectedExerciseFilter === 'All'
    ? exercise_snapshots
    : exercise_snapshots.filter(ex =>
        activeTemplateFilter?.exercises?.some(te => te.id === ex.id)
      );

  const lastWorkoutText = stats.last_workout
    ? formatDaysAgo(stats.last_workout.workout_date)
    : 'No logs yet';

  const lastWorkoutSubtext = stats.last_workout
    ? `${stats.last_workout.workout_type} • ${stats.last_workout.workout_date}`
    : 'Start your first session';

  // Filter rep trends based on segmented pills (inspired by lyftr)
  const visibleTrends =
    trendWindow === '7'
      ? recent_rep_trends.slice(-7)
      : trendWindow === '15'
        ? recent_rep_trends.slice(-15)
        : recent_rep_trends;

  // Build heatmap & week-strip data from weekly_consistency + recent_sessions fallback
  const consistencyMap = new Map<string, { day: string; date: string; has_workout: boolean; workout_type?: string; status?: string }>();
  (data.weekly_consistency || []).forEach((d) => {
    consistencyMap.set(d.date, {
      day: d.day,
      date: d.date,
      has_workout: d.has_workout,
      workout_type: d.workout_type,
      status: d.status,
    });
  });
  recent_sessions.forEach((s) => {
    if (!consistencyMap.has(s.workout_date) || !consistencyMap.get(s.workout_date)?.has_workout) {
      consistencyMap.set(s.workout_date, {
        day: '',
        date: s.workout_date,
        has_workout: true,
        workout_type: s.workout_type,
        status: s.status,
      });
    }
  });
  const mergedConsistency = Array.from(consistencyMap.values());

  return (
    <div className="space-y-6">
      {/* ─── 0. 7-Day Activity Strip + Streak & Weekly Pace (openGym & lifttrace inspired) ─── */}
      <WeekStrip
        weeklyConsistency={mergedConsistency}
        currentStreak={stats.current_streak}
        weeklyGoal={4}
      />

      {/* ─── A. Welcome & Quick-Launch Hero Banner ─── */}
      <div className="relative overflow-hidden rounded-2xl bg-tracker-surface border border-tracker-border/80 p-5 sm:p-7">
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left: Greeting, Status & Primary Actions */}
          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-tracker-accent/15 border border-tracker-accent/35 type-kicker text-tracker-accent">
                  <span className="w-1.5 h-1.5 rounded-full bg-tracker-accent animate-pulse" />
                  Up Next
                </span>
                <span className="text-xs text-tracker-textMuted">{formattedDate}</span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-tracker-text tracking-tight leading-tight">
                {getGreeting()},{' '}
                <span className="text-tracker-accent">{data.user.username}</span>
              </h1>

              <div className="flex flex-wrap items-center gap-2.5 pt-0.5 text-[13px] text-tracker-textMuted">
                <span>Scheduled today:</span>
                <span className={`px-2.5 py-1 rounded-lg font-semibold text-xs border ${getWorkoutTypeColor(today_schedule.workout_type)}`}>
                  {today_schedule.workout_type}
                  {today_schedule.is_rest ? ' (Recovery)' : ''}
                </span>
                {today_schedule.is_completed_today && (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-400 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Logged today
                  </span>
                )}
              </div>
            </div>

            {/* Primary CTA + Quick-Start */}
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="primary"
                  size="lg"
                  icon={<PlayCircle className="w-4 h-4" />}
                  onClick={() => onStartWorkout(primaryWorkoutTarget.template_id, primaryWorkoutTarget.workout_type)}
                  className="w-full sm:w-auto shadow-lg shadow-tracker-accent/20"
                >
                  {today_schedule.is_rest
                    ? `Train ${primaryWorkoutTarget.workout_type} Anyway`
                    : `Start ${primaryWorkoutTarget.workout_type}`}
                </Button>

                {today_schedule.is_rest && (
                  <Button
                    variant="secondary"
                    size="lg"
                    icon={<Moon className="w-4 h-4 text-purple-300" />}
                    onClick={() => onStartWorkout(undefined, 'Rest')}
                    className="w-full sm:w-auto"
                  >
                    Log Rest
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="type-kicker text-tracker-textDim mr-1.5">Quick Start:</span>
                {templates.map(tpl => (
                  <button
                    key={tpl.id}
                    onClick={() => onStartWorkout(tpl.id, tpl.name)}
                    className="px-2.5 py-1 rounded-lg bg-tracker-bg/80 hover:bg-tracker-surfaceLight border border-tracker-border/80 hover:border-tracker-accent/50 text-xs font-medium text-tracker-text transition-colors"
                  >
                    {tpl.name}
                  </button>
                ))}
                <button
                  onClick={() => onStartWorkout(undefined, 'Custom')}
                  className="px-2.5 py-1 rounded-lg bg-tracker-bg/80 hover:bg-tracker-surfaceLight border border-tracker-border/80 hover:border-tracker-accent/50 text-xs font-medium text-tracker-accent transition-colors"
                >
                  + Custom
                </button>
              </div>
            </div>
          </div>

          {/* Right: Next-Session Overload Targets Prescription Panel */}
          {nextWorkoutTargets.length > 0 && (
            <div className="lg:col-span-5 p-4 rounded-xl bg-tracker-bg/80 border border-tracker-border/70 space-y-3">
              <div className="flex items-start justify-between gap-3 pb-2.5 border-b border-tracker-border/45">
                <div className="space-y-0.5">
                  <p className="type-kicker text-tracker-accent flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5" />
                    NEXT · {primaryWorkoutTarget.workout_type} Targets
                  </p>
                  {targetsWithHistory.length === 0 ? (
                    <p className="text-xs text-tracker-textMuted leading-relaxed">
                      Log your first {primaryWorkoutTarget.workout_type} session to set your baseline.
                    </p>
                  ) : (
                    <p className="text-xs text-tracker-textMuted">
                      {targetsWithoutHistory.length === 0
                        ? `Beat ${totalPrevWorkoutReps} total reps (+1 rep/lift)`
                        : `Across ${targetsWithHistory.length} logged ${targetsWithHistory.length === 1 ? 'lift' : 'lifts'} (prev ${totalPrevWorkoutReps})`}
                    </p>
                  )}
                </div>
                {targetsWithHistory.length > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-xs font-semibold font-mono-numbers text-emerald-300 shrink-0 inline-flex items-center gap-0.5">
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    {totalOverloadTargetReps}+
                  </span>
                )}
              </div>

              <div className="divide-y divide-tracker-border/40 max-h-48 overflow-y-auto pr-0.5">
                {nextWorkoutTargets.map((item) =>
                  item.hasHistory ? (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigateToProgress(item.id)}
                      className="w-full flex items-center justify-between gap-3 px-2.5 py-2.5 first:pt-1 last:pb-1 hover:bg-tracker-surfaceLight/50 rounded-lg text-xs transition-colors text-left"
                    >
                      <span className="font-medium text-tracker-text truncate">{item.name}</span>
                      <span className="flex items-center gap-2 shrink-0 font-mono-numbers">
                        <span className="font-semibold text-emerald-400">↑ {item.targetReps}+</span>
                        <span className="text-tracker-textDim text-[11px]">prev {item.previousReps}</span>
                      </span>
                    </button>
                  ) : (
                    <div
                      key={item.id}
                      className="w-full flex items-center justify-between gap-3 px-2.5 py-2.5 first:pt-1 last:pb-1 text-xs text-tracker-textDim"
                    >
                      <span className="font-medium text-tracker-textMuted truncate">{item.name}</span>
                      <span className="shrink-0 text-[11px]">Baseline pending</span>
                    </div>
                  )
                )}
              </div>
            </div>
          )}
        </div>

        <div className="absolute -right-16 -top-16 w-64 h-64 bg-tracker-accent/5 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* ─── B. Animated Stat Cards ─── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        <StatCard
          label="Total Workouts"
          value={stats.total_workouts}
          subtext="All-time sessions"
          icon={<Dumbbell className="w-5 h-5" />}
          animate
        />
        <StatCard
          label="This Month"
          value={stats.workouts_this_month}
          subtext="Sessions logged"
          icon={<Calendar className="w-5 h-5" />}
          animate
        />
        <StatCard
          label="Last Training"
          value={lastWorkoutText}
          subtext={lastWorkoutSubtext}
          icon={<Clock className="w-5 h-5 text-amber-400" />}
          animate={false}
        />
        <StatCard
          label="Total Reps"
          value={stats.total_repetitions}
          subtext="Volume performed"
          icon={<RotateCcw className="w-5 h-5" />}
          animate
        />
        <StatCard
          label="Personal Records"
          value={stats.total_personal_records}
          subtext="Rep PRs unlocked"
          icon={<Trophy className="w-5 h-5 text-amber-400" />}
          animate
        />
      </div>

      {/* ─── C. Rep Volume Trend Chart + Muscle Balance ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Volume Trend Area Chart */}
        <div className="lg:col-span-2">
          <Card
            title={<><TrendingUp className="w-4 h-4 inline mr-1.5 opacity-70" />Rep Volume Trend</>}
            subtitle="Total reps logged per session over time."
            action={
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center bg-tracker-bg p-0.5 rounded-lg border border-tracker-border/70">
                  {([
                    { key: '7', label: '7S' },
                    { key: '15', label: '15S' },
                    { key: 'all', label: 'All' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setTrendWindow(opt.key)}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-all ${
                        trendWindow === opt.key
                          ? 'bg-tracker-accent text-tracker-accentText font-bold'
                          : 'text-tracker-textMuted hover:text-tracker-text'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => onNavigateToProgress()}
                  className="text-xs text-tracker-accent font-semibold hover:underline hidden sm:flex items-center gap-1"
                >
                  Details <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            }
          >
            {visibleTrends.length > 0 ? (
              <div className="h-64 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={visibleTrends}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="repGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={colors.accent} stopOpacity={0.4} />
                        <stop offset="95%" stopColor={colors.accent} stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={colors.chartGrid || colors.border}
                      strokeOpacity={0.5}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="date"
                      stroke={colors.textDim}
                      tick={{ fill: colors.textMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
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
                      tick={{ fill: colors.textMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<DarkTooltip colors={colors} />} />
                    <Area
                      type="monotone"
                      dataKey="total_reps"
                      stroke={colors.accent}
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#repGradient)"
                      dot={{ fill: colors.accent, r: 4, strokeWidth: 0 }}
                      activeDot={{ r: 6, fill: colors.accent, strokeWidth: 2, stroke: colors.surface }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-48 flex flex-col items-center justify-center text-center text-tracker-textMuted">
                <TrendingUp className="w-8 h-8 text-tracker-accent/40 mb-2" />
                <p className="text-sm">No workout sessions logged yet.</p>
                <p className="text-xs text-tracker-textDim">Complete your first workout to see your rep trend line!</p>
              </div>
            )}
          </Card>
        </div>

        {/* Muscle Balance Bars + Radar */}
        <div>
          <Card
            title={<><Activity className="w-4 h-4 inline mr-1.5 opacity-70" />Muscle Balance</>}
            subtitle="Distribution across muscle groups"
          >
            <MuscleRadar exerciseSnapshots={exercise_snapshots} />
          </Card>
        </div>
      </div>

      {/* ─── D. Workout Consistency Heatmap ─── */}
      {mergedConsistency.length > 0 && (
        <Card
          title={<><Calendar className="w-4 h-4 inline mr-1.5 opacity-70" />Workout Consistency</>}
          subtitle="Your training cadence over the last 15 weeks — hover any cell for details."
          action={
            <button
              onClick={onNavigateToHistory}
              className="text-xs font-semibold text-tracker-accent hover:underline flex items-center gap-1"
            >
              Full History <ArrowRight className="w-3.5 h-3.5" />
            </button>
          }
        >
          <WorkoutHeatmap data={mergedConsistency} weeksToShow={15} />
        </Card>
      )}

      {/* ─── E. Personal Records Trophy Wall (wingfit sparklines inspired) ─── */}
      <Card
        title={<><Trophy className="w-4 h-4 inline mr-1.5 text-amber-400" />Personal Records</>}
        subtitle="Your all-time best rep totals and recent set momentum per lift."
        action={
          <button
            onClick={() => onNavigateToProgress()}
            className="text-xs font-semibold text-tracker-accent hover:underline flex items-center gap-1"
          >
            All Progress <ArrowRight className="w-3.5 h-3.5" />
          </button>
        }
      >
        <PRGrid
          exercises={exercise_snapshots}
          onExerciseClick={onNavigateToProgress}
          maxShow={6}
        />
      </Card>

      {/* ─── F. Choose Your Workout (Session Launcher) ─── */}
      <Card
        title={<><Target className="w-4 h-4 inline mr-1.5 opacity-70" />Choose Your Workout</>}
        subtitle="Select a split to launch — today's scheduled session is highlighted."
      >
        <WorkoutSelector
          templates={templates}
          todayWorkoutType={today_schedule.is_rest ? undefined : today_schedule.workout_type}
          onStart={(templateId, workoutType) => onStartWorkout(templateId, workoutType)}
        />
      </Card>

      {/* ─── G. Recent Sets & Next Targets (with LiftShift status pills) ─── */}
      <Card
        title="Recent Sets & Next Targets"
        subtitle="Last logged sets, momentum status, and the rep count to beat next session."
        action={
          <div className="flex flex-wrap items-center gap-1 bg-tracker-bg p-1 rounded-xl border border-tracker-border/60">
            {filterTabs.map(tab => (
              <button
                key={tab}
                onClick={() => setSelectedExerciseFilter(tab)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                  selectedExerciseFilter === tab
                    ? 'bg-tracker-accent text-tracker-accentText font-bold shadow-sm'
                    : 'text-tracker-textMuted hover:text-tracker-text'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        }
      >
        {filteredExercises.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredExercises.map((ex) => {
              const last = ex.last_performance;
              const momentum = getExerciseMomentumBadge(ex);
              return (
                <div
                  key={ex.id}
                  onClick={() => onNavigateToProgress(ex.id)}
                  className="group p-4 rounded-xl bg-tracker-bg/70 border border-tracker-border/70 hover:-translate-y-0.5 hover:bg-tracker-surfaceLight/40 hover:border-tracker-accent/60 hover:shadow-lg hover:shadow-tracker-accent/10 cursor-pointer transition-all duration-200 ease-out flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <h4 className="font-display text-[15px] font-semibold text-tracker-text leading-snug truncate">
                        {ex.name}
                      </h4>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="type-kicker text-tracker-textDim">{ex.muscle_group}</span>
                        <span className={`px-1.5 py-0.5 rounded-md border text-[10px] font-bold ${momentum.className}`}>
                          {momentum.label}
                        </span>
                      </div>
                    </div>
                    <Badge variant={last ? 'gold' : 'default'} size="sm" className="shrink-0 font-mono-numbers">
                      {last ? `${last.weight_used} kg` : `${ex.default_weight} kg`}
                    </Badge>
                  </div>

                  {last ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {last.sets.map((s) => (
                            <span
                              key={s.set_number}
                              className="px-2 py-0.5 rounded-md bg-tracker-surface border border-tracker-border/60 text-xs font-semibold font-mono-numbers text-tracker-text"
                            >
                              {s.repetitions}
                            </span>
                          ))}
                        </div>
                        <span className="text-xs text-tracker-textMuted font-mono-numbers whitespace-nowrap shrink-0">
                          <strong className="text-tracker-accent text-sm font-bold">{last.total_reps}</strong> total
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs text-tracker-textMuted pt-2 border-t border-tracker-border/40">
                        <span className="flex items-center gap-1.5 whitespace-nowrap">
                          <History className="w-3.5 h-3.5 text-tracker-textDim shrink-0" />
                          {formatDaysAgo(last.workout_date)}
                        </span>
                        <span className="text-amber-300 font-medium flex items-center gap-1 font-mono-numbers whitespace-nowrap">
                          <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          Beat {last.total_reps}
                          {last.last_set_reps !== null ? ` · last ${last.last_set_reps}` : ''}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-tracker-textDim pt-2 border-t border-tracker-border/40 flex items-center justify-between gap-2">
                      <span>No reps logged yet</span>
                      <span className="text-tracker-accent font-medium font-mono-numbers whitespace-nowrap">
                        Target {ex.target_min_reps}–{ex.target_max_reps}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-tracker-textMuted py-4 text-center">No exercises found.</p>
        )}
      </Card>

      {/* ─── H. Split Rotation ─── */}
      <Card
        title="Split Rotation"
        subtitle="Advances automatically as you log sessions — tap any day to start."
        action={
          <button
            onClick={onNavigateToSchedule}
            className="text-xs font-semibold text-tracker-accent hover:underline flex items-center gap-1"
          >
            Edit Rotation <ArrowRight className="w-3.5 h-3.5" />
          </button>
        }
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {schedule_cycle.map((item) => {
            const isUpNext = item.is_current_day;
            const isRest = item.workout_type.toLowerCase() === 'rest';

            return (
              <div
                key={item.cycle_order}
                className={`
                  relative rounded-xl p-4 border transition-all duration-200 ease-out text-center flex flex-col justify-between gap-2 hover:-translate-y-1 hover:shadow-lg hover:shadow-tracker-accent/10
                  ${isUpNext
                    ? 'bg-tracker-accent/15 border-tracker-accent shadow-sm ring-1 ring-tracker-accent/30'
                    : 'bg-tracker-bg/60 border-tracker-border/70 hover:border-tracker-accent/50 hover:bg-tracker-surfaceLight/40'
                  }
                `}
              >
                {isUpNext && (
                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-tracker-accent text-tracker-accentText text-[10px] font-bold uppercase tracking-wider shadow-sm whitespace-nowrap">
                    Up Next
                  </span>
                )}

                <div className="pt-1">
                  <p className="type-kicker text-tracker-textDim mb-1.5">Step {item.cycle_order}</p>
                  <div className="flex items-center justify-center gap-1.5 my-1">
                    {isRest ? (
                      <Moon className="w-4 h-4 text-purple-300" />
                    ) : (
                      <Dumbbell className="w-4 h-4 text-tracker-accent" />
                    )}
                    <span className="font-display text-[15px] font-semibold text-tracker-text">
                      {item.workout_type}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => onStartWorkout(item.template_id || undefined, item.workout_type)}
                  className={`mt-1 text-xs font-bold hover:underline block w-full ${
                    isUpNext ? 'text-tracker-accent' : 'text-tracker-textMuted hover:text-tracker-text'
                  }`}
                >
                  {isRest ? 'Log Rest →' : 'Start →'}
                </button>
              </div>
            );
          })}
        </div>
      </Card>

      {/* ─── I. Recent Activity ─── */}
      <Card
        title="Recent Activity"
        subtitle="Latest completed workout sessions"
        action={
          <button
            onClick={onNavigateToHistory}
            className="text-xs font-semibold text-tracker-accent hover:underline flex items-center gap-1"
          >
            All Workouts <ArrowRight className="w-3.5 h-3.5" />
          </button>
        }
      >
        {recent_sessions.length > 0 ? (
          <div className="divide-y divide-tracker-border/60">
            {recent_sessions.map((session) => (
              <div
                key={session.id}
                onClick={() => onViewSessionDetail(session)}
                className="group py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-tracker-surfaceLight/50 hover:translate-x-1 px-3 rounded-xl cursor-pointer transition-all duration-200 ease-out"
              >
                <div className="flex items-start sm:items-center gap-3.5">
                  <div className="p-2.5 rounded-xl bg-tracker-surfaceLight border border-tracker-border text-tracker-accent shrink-0">
                    {session.workout_type.toLowerCase() === 'rest' ? (
                      <Moon className="w-4 h-4 text-purple-300" />
                    ) : (
                      <Dumbbell className="w-4 h-4" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-display text-[15px] font-semibold text-tracker-text">
                        {session.workout_type} Workout
                      </h4>
                      <Badge variant={session.status === 'completed' ? 'gold' : 'default'} size="sm">
                        {session.status}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-tracker-textMuted font-mono-numbers">
                      <span>{session.workout_date} ({formatDaysAgo(session.workout_date)})</span>
                      {session.duration_minutes ? (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-tracker-textDim" />
                          {session.duration_minutes} min
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-6 text-right">
                  {session.workout_type.toLowerCase() !== 'rest' ? (
                    <div className="space-y-0.5">
                      <p className="font-display text-base font-bold text-tracker-text font-mono-numbers">
                        {session.total_reps || 0} reps
                      </p>
                      <p className="text-xs text-tracker-textMuted font-mono-numbers">
                        {session.total_exercises || 0} exercises · {session.total_sets || 0} sets
                      </p>
                    </div>
                  ) : (
                    <span className="text-xs text-tracker-textMuted italic">Rest logged</span>
                  )}
                  <ChevronRightIcon className="w-4 h-4 text-tracker-textMuted" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-8 text-center text-tracker-textMuted">
            <p className="text-sm font-medium">No sessions logged yet.</p>
            <p className="text-xs text-tracker-textDim mt-1">
              Pick a split above to log your first session and set your baseline.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
};

const ChevronRightIcon = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m9 18 6-6-6-6"/>
  </svg>
);
