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
  Sparkles,
  Flame,
  History
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { api } from '../services/api';
import { DashboardSummary, WorkoutSession } from '../types';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { StatCard } from '../components/common/StatCard';
import { Badge } from '../components/common/Badge';
import { useTheme } from '../context/ThemeContext';
import { formatDaysAgo } from '../utils/date';

interface DashboardPageProps {
  onStartWorkout: (templateId?: number, workoutType?: string) => void;
  onNavigateToProgress: (exerciseId?: number) => void;
  onNavigateToHistory: () => void;
  onNavigateToSchedule: () => void;
  onViewSessionDetail: (session: WorkoutSession) => void;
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

  // Pick the next non-rest training workout in the cycle (even if current step is Rest)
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

  // Build progressive overload rep targets for the next training workout using real history only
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
    return {
      id: tplEx.id,
      name: tplEx.name,
      hasHistory: false as const,
    };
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

  return (
    <div className="space-y-6">
      {/* A. Flexible Welcome & Quick-Launch Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-tracker-surface via-tracker-surfaceLight/50 to-tracker-accent/10 border border-tracker-border p-5 sm:p-7 shadow-lg">
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left: Greeting, Split Status & Primary Actions */}
          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="type-kicker text-tracker-accent">
                  Flexible Rotation
                </span>
                <span className="w-1 h-1 rounded-full bg-tracker-border" />
                <span className="text-xs text-tracker-textMuted">{formattedDate}</span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-bold text-tracker-text tracking-tight leading-tight">
                {getGreeting()}, <span className="text-tracker-accent">{data.user.username}</span>
              </h1>

              <div className="flex flex-wrap items-center gap-2.5 pt-0.5 text-[13px] text-tracker-textMuted">
                <span>Up next in split:</span>
                <span className={`px-2.5 py-1 rounded-lg font-semibold text-xs border ${getWorkoutTypeColor(today_schedule.workout_type)}`}>
                  {today_schedule.workout_type}
                  {today_schedule.is_rest ? ' (Optional Rest)' : ' Routine'}
                </span>
                {today_schedule.is_completed_today && (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-400 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Logged today
                  </span>
                )}
              </div>
            </div>

            {/* Primary CTA + Quick-Start Split Pills */}
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="primary"
                  size="lg"
                  icon={<PlayCircle className="w-4 h-4" />}
                  onClick={() => onStartWorkout(primaryWorkoutTarget.template_id, primaryWorkoutTarget.workout_type)}
                  className="w-full sm:w-auto"
                >
                  {today_schedule.is_rest
                    ? `Train ${primaryWorkoutTarget.workout_type} Anyway`
                    : `Start ${primaryWorkoutTarget.workout_type} Workout`}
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
                <span className="type-kicker text-tracker-textDim mr-1.5">
                  Quick Start:
                </span>
                {templates.map(tpl => (
                  <button
                    key={tpl.id}
                    onClick={() => onStartWorkout(tpl.id, tpl.name)}
                    className="px-2.5 py-1 rounded-lg bg-tracker-bg/80 hover:bg-tracker-surfaceLight border border-tracker-border hover:border-tracker-accent/60 text-xs font-medium text-tracker-text transition-colors"
                  >
                    {tpl.name}
                  </button>
                ))}
                <button
                  onClick={() => onStartWorkout(undefined, 'Custom')}
                  className="px-2.5 py-1 rounded-lg bg-tracker-bg/80 hover:bg-tracker-surfaceLight border border-tracker-border hover:border-tracker-accent/60 text-xs font-medium text-tracker-accent transition-colors"
                >
                  + Custom
                </button>
              </div>
            </div>
          </div>

          {/* Right: Structured Next-Session Overload Targets Panel */}
          {nextWorkoutTargets.length > 0 && (
            <div className="lg:col-span-5 p-4 rounded-xl bg-tracker-bg/75 border border-tracker-border/80 backdrop-blur-sm space-y-3">
              <div className="flex items-start justify-between gap-3 pb-2.5 border-b border-tracker-border/60">
                <div className="space-y-0.5">
                  <p className="type-kicker text-tracker-accent flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5" />
                    Next {primaryWorkoutTarget.workout_type} Target
                  </p>
                  {targetsWithHistory.length === 0 ? (
                    <p className="text-xs text-tracker-textMuted leading-relaxed">
                      Log your first {primaryWorkoutTarget.workout_type} session to establish baseline reps.
                    </p>
                  ) : (
                    <p className="text-xs text-tracker-textMuted">
                      {targetsWithoutHistory.length === 0
                        ? `Beat ${totalPrevWorkoutReps} total reps from last session`
                        : `Across ${targetsWithHistory.length} logged ${targetsWithHistory.length === 1 ? 'exercise' : 'exercises'} (prev ${totalPrevWorkoutReps})`}
                    </p>
                  )}
                </div>
                {targetsWithHistory.length > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-tracker-accent/15 border border-tracker-accent/30 text-xs font-bold font-mono-numbers text-tracker-accent shrink-0">
                    {totalOverloadTargetReps}+ reps
                  </span>
                )}
              </div>

              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                {nextWorkoutTargets.map((item) =>
                  item.hasHistory ? (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigateToProgress(item.id)}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-tracker-surface/90 border border-tracker-border/70 hover:border-tracker-accent/60 hover:bg-tracker-surfaceLight/70 text-xs transition-colors text-left"
                      title={`Last logged: ${item.previousReps} reps @ ${item.weightUsed} kg`}
                    >
                      <span className="font-medium text-tracker-text truncate">{item.name}</span>
                      <span className="flex items-center gap-2 shrink-0 font-mono-numbers">
                        <span className="font-semibold text-tracker-accent">{item.targetReps}+</span>
                        <span className="text-tracker-textDim text-[11px]">prev {item.previousReps}</span>
                      </span>
                    </button>
                  ) : (
                    <div
                      key={item.id}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-tracker-surface/40 border border-tracker-border/40 text-xs text-tracker-textDim"
                    >
                      <span className="font-medium text-tracker-textMuted truncate">{item.name}</span>
                      <span className="shrink-0 text-[11px]">No history</span>
                    </div>
                  )
                )}
              </div>
            </div>
          )}
        </div>

        <div className="absolute -right-16 -top-16 w-64 h-64 bg-tracker-accent/5 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* B. Workout Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        <StatCard
          label="Total Workouts"
          value={stats.total_workouts}
          subtext="All-time sessions"
          icon={<Dumbbell className="w-5 h-5" />}
        />
        <StatCard
          label="This Month"
          value={stats.workouts_this_month}
          subtext="Sessions logged"
          icon={<Calendar className="w-5 h-5" />}
        />
        <StatCard
          label="Last Training"
          value={lastWorkoutText}
          subtext={lastWorkoutSubtext}
          icon={<Clock className="w-5 h-5 text-amber-400" />}
        />
        <StatCard
          label="Total Repetitions"
          value={stats.total_repetitions.toLocaleString()}
          subtext="Volume performed"
          icon={<RotateCcw className="w-5 h-5" />}
        />
        <StatCard
          label="Personal Records"
          value={stats.total_personal_records}
          subtext="Rep PRs unlocked"
          icon={<Trophy className="w-5 h-5 text-amber-400" />}
        />
      </div>

      {/* C. Last Reps & Progressive Overload Reference */}
      <Card
        title="Last Reps & Progressive Overload Targets"
        subtitle="Your most recent sets, weight, and rep target for each exercise — independent of workout dates"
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
              return (
                <div
                  key={ex.id}
                  onClick={() => onNavigateToProgress(ex.id)}
                  className="group p-4 rounded-xl bg-tracker-bg/70 border border-tracker-border/70 hover:-translate-y-0.5 hover:bg-tracker-surfaceLight/40 hover:border-tracker-accent/60 hover:shadow-lg hover:shadow-tracker-accent/10 cursor-pointer transition-all duration-200 ease-out flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <h4 className="font-display text-[15px] font-semibold text-tracker-text leading-snug truncate">
                        {ex.name}
                      </h4>
                      <span className="type-kicker text-tracker-textDim block">{ex.muscle_group}</span>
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

      {/* D. Workout Split Rotation (Click any step to start) */}
      <Card
        title="Workout Split Rotation"
        subtitle="Advances based on your completed workouts — click any split to train it right now"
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
                  <p className="type-kicker text-tracker-textDim mb-1.5">
                    Step {item.cycle_order}
                  </p>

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

      {/* E. Progress Chart & Split Freshness */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Repetitions Over Time Chart */}
        <div className="lg:col-span-2">
          <Card
            title="Total Repetitions Over Recent Sessions"
            subtitle="Session-by-session volume progression (regardless of days between workouts)"
            action={
              <button
                onClick={() => onNavigateToProgress()}
                className="text-xs text-tracker-accent font-semibold hover:underline flex items-center gap-1"
              >
                Detailed Progress <ArrowRight className="w-3.5 h-3.5" />
              </button>
            }
          >
            {recent_rep_trends.length > 0 ? (
              <div className="h-64 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={recent_rep_trends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="repGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={colors.accent} stopOpacity={0.4} />
                        <stop offset="95%" stopColor={colors.accent} stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <XAxis 
                      dataKey="date" 
                      stroke={colors.textDim} 
                      tick={{ fill: colors.textMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      tickFormatter={(_d, idx) => {
                        const row = recent_rep_trends[idx] as any;
                        const dateStr = row?.workout_date || row?.date || '';
                        return dateStr ? dateStr.slice(5) : `#${idx + 1}`;
                      }}
                    />
                    <YAxis 
                      stroke={colors.textDim} 
                      tick={{ fill: colors.textMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }} 
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                        borderRadius: '12px',
                        color: colors.text,
                        boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                      }}
                      labelStyle={{ color: colors.text, fontWeight: 'bold' }}
                      labelFormatter={(_lbl, payload) => {
                        const row = payload?.[0]?.payload;
                        return row ? `${row.workout_date || row.date} • ${row.workout_type}` : '';
                      }}
                      formatter={(value: any, _name: any, item: any) => [
                        `${value} total reps (${item.payload.workout_type})`,
                        'Workout Volume',
                      ]}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="total_reps" 
                      stroke={colors.accent} 
                      strokeWidth={3}
                      fillOpacity={1} 
                      fill="url(#repGradient)" 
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

        {/* Muscle Split Freshness (Replaces rigid 7-day calendar) */}
        <div>
          <Card
            title="Split Freshness"
            subtitle="When you last trained each muscle split"
          >
            <div className="space-y-2.5 mt-2">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-tracker-bg/70 border border-tracker-border/60 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-tracker-surfaceLight/40 hover:border-tracker-accent/50 hover:shadow-md hover:shadow-tracker-accent/10"
                >
                  <div className="space-y-0.5">
                    <p className="font-display font-semibold text-tracker-text text-[15px]">{tpl.name}</p>
                    <p className="text-xs text-tracker-textMuted leading-relaxed font-mono-numbers">
                      {tpl.last_performed_date
                        ? `${formatDaysAgo(tpl.last_performed_date)} · ${tpl.last_total_reps || 0} reps`
                        : 'Not trained yet'}
                    </p>
                  </div>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onStartWorkout(tpl.id, tpl.name)}
                  >
                    Train
                  </Button>
                </div>
              ))}

              {templates.length === 0 && (
                <p className="text-xs text-tracker-textMuted py-4 text-center">No workout templates configured.</p>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* F. Recent Activity Section */}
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
            <p className="text-sm font-medium">No recent workouts recorded yet.</p>
            <p className="text-xs text-tracker-textDim mt-1">
              Click any split above to start logging your reps and progressive overload.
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
